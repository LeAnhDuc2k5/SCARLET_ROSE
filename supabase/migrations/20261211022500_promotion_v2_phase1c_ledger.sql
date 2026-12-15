-- Phase 1C. Local-only migration; manual filename uses the owner-approved CLI fallback.
-- No publish-gate removal, public ledger RPC, production pricing formula, TTL or legacy backfill.
begin;
create table store_private.order_request_claims(
 user_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null, order_id uuid not null unique references public.orders(id) on delete restrict,
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 provenance text not null check(provenance in ('new_request','verified_historical_retry')),
 created_at timestamptz not null default now(),primary key(user_id,request_id)
);
create table store_private.coupon_redemptions(
 id uuid primary key default gen_random_uuid(),
 coupon_code text not null references public.coupons(code) on delete restrict on update restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 order_id uuid not null unique references public.orders(id) on delete restrict,
 request_id uuid not null, unique(user_id,request_id),
 request_fingerprint text not null check(request_fingerprint ~ '^[a-f0-9]{64}$'),
 rules_version smallint not null check(rules_version=2),
 rules_revision text not null check(rules_revision ~ '^[a-f0-9]{64}$'),
 state text not null check(state in ('RESERVED','CONFIRMED','RELEASED')),
 discount_amount bigint not null check(discount_amount>=0),
 eligible_subtotal bigint not null check(eligible_subtotal>=0 and discount_amount<=eligible_subtotal),
 currency text not null check(currency='VND'),
 rule_snapshot jsonb not null check(jsonb_typeof(rule_snapshot)='object' and
  rule_snapshot ?& array['coupon_code','rules_version','rules_revision','discount_amount','eligible_subtotal','currency','eligible_lines','line_allocation','evaluated_at']),
 created_at timestamptz not null default now(),reserved_at timestamptz not null default now(),
 confirmed_at timestamptz,released_at timestamptz,release_reason text,
 constraint redemption_timestamps check(created_at<=reserved_at and
  (confirmed_at is null or confirmed_at>=reserved_at) and
  ((state='RESERVED' and confirmed_at is null and released_at is null and release_reason is null) or
   (state='CONFIRMED' and confirmed_at is not null and released_at is null and release_reason is null) or
   (state='RELEASED' and released_at is not null and release_reason is not null and released_at>=reserved_at and (confirmed_at is null or confirmed_at<=released_at)
    and release_reason='cancelled_before_shipping')))
);
-- UNIQUE(order_id) is stronger than UNIQUE(order_id,coupon_code): one goods voucher per order.
create index redemptions_active_usage on store_private.coupon_redemptions(coupon_code,user_id)
 include(discount_amount) where state in ('RESERVED','CONFIRMED');
alter table store_private.order_request_claims enable row level security;
alter table store_private.coupon_redemptions enable row level security;
revoke all on store_private.order_request_claims,store_private.coupon_redemptions from public,anon,authenticated,service_role;

create function store_private.ledger_assert_isolation() returns void
 language plpgsql security invoker set search_path='' as $$
begin
 if current_setting('transaction_isolation')<>'read committed' then
  raise exception 'LEDGER_REQUIRES_READ_COMMITTED' using errcode='25000';
 end if;
end $$;
create function store_private.ledger_lock_customer(p_user uuid) returns void
 language plpgsql security invoker set search_path='' as $$
begin
 perform store_private.ledger_assert_isolation();
 if p_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('scarlet-order-customer-v1:'||p_user::text,0));
end $$;
create function store_private.ledger_lock_coupon(p_code text) returns void
 language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.coupons where code=upper(btrim(coalesce(p_code,''))) for update;
end $$;
create function store_private.ledger_lock_order_inventory(p_order uuid) returns void
 language plpgsql security invoker set search_path='' as $$
begin
 perform pv.id from public.product_variants pv join public.products p on p.id=pv.product_id
 where pv.product_id in(select v.product_id from public.order_items i join public.product_variants v on v.id=i.variant_id where i.order_id=p_order)
 order by p.id,pv.id for update of p,pv;
end $$;
create function store_private.ledger_hash(value jsonb) returns text
 language sql immutable security invoker set search_path='' as $$
 select encode(sha256(convert_to(value::text,'UTF8')),'hex')
$$;
create function store_private.ledger_request_hash(p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb,p_coupon text,p_total bigint)
 returns text language plpgsql immutable security invoker set search_path='' as $$
declare canonical jsonb;
begin
 if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Giỏ hàng không hợp lệ'; end if;
 if jsonb_array_length(p_lines) not between 1 and 50 then raise exception 'Giỏ hàng không hợp lệ'; end if;
 if exists(select 1 from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer)
  group by x.id,x.size,x.color having min(x.qty)<1 or count(x.qty)<>count(*) or sum(x.qty) not between 1 and 100 or x.id is null or x.size is null or x.color is null) then
  raise exception 'Số lượng không hợp lệ';
 end if;
 select jsonb_agg(jsonb_build_object('id',id,'size',size,'color',color,'qty',qty) order by id,size,color) into canonical
 from(select x.id,x.size,x.color,sum(x.qty)::bigint qty from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer) group by x.id,x.size,x.color) a;
 return store_private.ledger_hash(jsonb_build_object('recipient',btrim(p_recipient),'phone',p_phone,
  'address',btrim(p_address),'note',coalesce(p_note,''),'lines',canonical,
  'coupon',upper(btrim(coalesce(p_coupon,''))),'expected_total',p_total));
end $$;
create function store_private.ledger_order_hash(p_order uuid) returns text
 language plpgsql stable security invoker set search_path='' as $$
declare o public.orders%rowtype; lines jsonb;
begin
 select * into strict o from public.orders where id=p_order;
 select jsonb_agg(jsonb_build_object('id',v.product_id,'size',i.size,'color',i.color,'qty',i.quantity) order by v.product_id,i.size,i.color)
 into lines from public.order_items i join public.product_variants v on v.id=i.variant_id where i.order_id=p_order;
 return store_private.ledger_request_hash(o.recipient,o.phone,o.address,o.note,lines,o.coupon_code,o.total);
end $$;

create function store_private.ledger_claim_immutable() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 raise exception 'ORDER_CLAIM_IMMUTABLE' using errcode='23514';
end $$;
create trigger order_claim_immutable before update or delete on store_private.order_request_claims
 for each row execute function store_private.ledger_claim_immutable();

create function store_private.ledger_redemption_guard() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype;
begin
 if tg_op='DELETE' then raise exception 'LEDGER_APPEND_ONLY' using errcode='23514'; end if;
 if tg_op='INSERT' then
  select * into strict o from public.orders where id=new.order_id;
  if new.user_id is distinct from o.user_id or new.request_id is distinct from o.request_id
   or new.coupon_code is distinct from o.coupon_code or new.discount_amount is distinct from o.discount
   or new.eligible_subtotal>o.subtotal or o.status<>'pending' or new.state<>'RESERVED' then
   raise exception 'REDEMPTION_ORDER_MISMATCH' using errcode='23514';
  end if;
 elsif (to_jsonb(new)-array['state','confirmed_at','released_at','release_reason'])
  is distinct from (to_jsonb(old)-array['state','confirmed_at','released_at','release_reason']) then
  raise exception 'PROMOTION_SNAPSHOT_IMMUTABLE' using errcode='23514';
 elsif not ((old.state='RESERVED' and new.state='CONFIRMED' and old.confirmed_at is null
   and new.confirmed_at is not null and new.released_at is null and new.release_reason is null)
  or (old.state in ('RESERVED','CONFIRMED') and new.state='RELEASED'
   and new.confirmed_at is not distinct from old.confirmed_at and new.released_at is not null
   and new.release_reason='cancelled_before_shipping')) then
  raise exception 'INVALID_REDEMPTION_TRANSITION' using errcode='23514';
 end if;
 if tg_op='UPDATE' then
  select * into strict o from public.orders where id=new.order_id;
  if (new.state='CONFIRMED' and o.status<>'confirmed') or (new.state='RELEASED' and o.status<>'cancelled') then
   raise exception 'REDEMPTION_ORDER_STATE_MISMATCH' using errcode='23514'; end if;
 end if;
 return new;
end $$;
create trigger redemption_guard before insert or update or delete on store_private.coupon_redemptions
 for each row execute function store_private.ledger_redemption_guard();

-- Only trusted backend paths may supply the final amount. No auth role can EXECUTE this function.
-- Phase 1D must calculate that amount; this primitive checks it against the order/eligible DB data.
create function store_private.ledger_reserve(p_order uuid,p_code text,p_discount bigint,p_eligible_subtotal bigint)
 returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; c public.coupons%rowtype; r store_private.coupon_redemptions%rowtype;
 lines jsonb; evaluation jsonb; eligible_lines jsonb; usage bigint; customer_usage bigint; spent numeric;
 rule jsonb; revision text; fingerprint text; claim_hash text; new_id uuid; evaluated_at timestamptz;
begin
 select * into o from public.orders where id=p_order;
 if not found or o.user_id is distinct from (select auth.uid()) then raise exception 'NOT_ELIGIBLE' using errcode='42501'; end if;
 perform store_private.ledger_lock_customer(o.user_id);
 -- Resolve ownership before any state/quota response. Private/unknown code share one generic error.
 select * into c from public.coupons where code=upper(btrim(p_code));
 if not found or not store_private.voucher_owner_allowed(c) then raise exception 'INVALID_CODE'; end if;
 perform store_private.ledger_lock_coupon(c.code);
 select * into strict c from public.coupons target where target.code=c.code;
 if not store_private.voucher_owner_allowed(c) then raise exception 'INVALID_CODE'; end if;
 perform store_private.ledger_lock_order_inventory(p_order);
 select * into strict o from public.orders where id=p_order for update;
 fingerprint:=store_private.ledger_hash(jsonb_build_object('order',store_private.ledger_order_hash(o.id),
  'discount_amount',p_discount,'eligible_subtotal',p_eligible_subtotal));
 select * into r from store_private.coupon_redemptions where order_id=o.id for update;
 if found then
  if r.coupon_code is distinct from c.code or r.request_fingerprint is distinct from fingerprint then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH'; end if;
  return r.id;
 end if;
 evaluated_at:=clock_timestamp();
 if o.status<>'pending' or o.coupon_code is distinct from c.code or c.rules_version<>2
  or not c.active or c.lifecycle<>'published' or c.kind='free_shipping' or c.allow_shipping_voucher
  or (c.starts_at is not null and c.starts_at>evaluated_at) or (c.ends_at is not null and c.ends_at<=evaluated_at) then raise exception 'PROMOTION_NOT_AVAILABLE'; end if;
 if not exists(select 1 from auth.users where id=o.user_id and email_confirmed_at is not null)
  or exists(select 1 from public.user_roles where user_id=o.user_id and role='admin') then raise exception 'NOT_ELIGIBLE'; end if;
 if c.first_order_only and exists(select 1 from public.orders where user_id=o.user_id and id<>o.id and status<>'cancelled') then raise exception 'FIRST_ORDER_ONLY'; end if;
 select jsonb_agg(jsonb_build_object('id',v.product_id,'size',i.size,'color',i.color,'qty',i.quantity) order by v.product_id,i.size,i.color)
 into lines from public.order_items i join public.product_variants v on v.id=i.variant_id where i.order_id=o.id;
 evaluation:=store_private.validate_voucher_rules(c.code,lines);
 if evaluation->>'code'<>'ELIGIBLE' then raise exception 'NOT_ELIGIBLE'; end if;
 if p_discount is null or p_eligible_subtotal is null or p_discount<0 or p_discount>p_eligible_subtotal
  or p_discount is distinct from o.discount or p_eligible_subtotal is distinct from (evaluation->>'eligible_subtotal')::bigint
  or (c.max_discount is not null and p_discount>c.max_discount) then raise exception 'TRUSTED_PRICING_MISMATCH'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('variant_id',i.variant_id::text,'quantity',i.quantity,'unit_price',i.unit_price,
  'line_subtotal',i.unit_price::bigint*i.quantity) order by i.variant_id),'[]') into eligible_lines
 from public.order_items i where i.order_id=o.id and exists(select 1 from jsonb_array_elements_text(evaluation->'eligible_variant_ids') x where x::bigint=i.variant_id);
 if (select coalesce(sum((x->>'line_subtotal')::bigint),0) from jsonb_array_elements(eligible_lines) x)<>p_eligible_subtotal then raise exception 'TRUSTED_PRICING_MISMATCH'; end if;
 select count(*),count(*) filter(where user_id=o.user_id),coalesce(sum(discount_amount),0)
 into usage,customer_usage,spent from store_private.coupon_redemptions where coupon_code=c.code and state in ('RESERVED','CONFIRMED');
 if (c.total_usage_limit is not null and usage>=c.total_usage_limit)
  or (c.per_customer_usage_limit is not null and customer_usage>=c.per_customer_usage_limit) then raise exception 'QUOTA_NOT_AVAILABLE'; end if;
 if c.budget_limit is not null and spent+p_discount>c.budget_limit then raise exception 'BUDGET_NOT_AVAILABLE'; end if;
 rule:=jsonb_build_object('coupon_code',c.code,'rules_version',c.rules_version,'kind',c.kind,'amount',c.amount,
  'max_discount',c.max_discount,'allow_shipping_voucher',c.allow_shipping_voucher,
  'active',c.active,'lifecycle',c.lifecycle,'scope',c.scope,'allow_sale_items',c.allow_sale_items,'min_subtotal',c.min_subtotal,'min_quantity',c.min_quantity,
  'currency',c.currency,'total_usage_limit',c.total_usage_limit,'per_customer_usage_limit',c.per_customer_usage_limit,
  'budget_limit',c.budget_limit,'first_order_only',c.first_order_only,'visibility',c.visibility,
  'starts_at',c.starts_at,'ends_at',c.ends_at,
  'category_targets',(select coalesce(jsonb_agg(category_slug order by category_slug),'[]') from public.coupon_categories where coupon_code=c.code),
  'product_targets',(select coalesce(jsonb_agg(product_id order by product_id),'[]') from public.coupon_products where coupon_code=c.code),
  'variant_targets',(select coalesce(jsonb_agg(variant_id::text order by variant_id),'[]') from public.coupon_variants where coupon_code=c.code));
 revision:=store_private.ledger_hash(rule);
 select claim.fingerprint into claim_hash from store_private.order_request_claims claim where claim.user_id=o.user_id and claim.request_id=o.request_id;
 if found and claim_hash is distinct from store_private.ledger_order_hash(o.id) then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH'; end if;
 insert into store_private.order_request_claims(user_id,request_id,order_id,fingerprint,provenance)
 values(o.user_id,o.request_id,o.id,store_private.ledger_order_hash(o.id),'new_request') on conflict(user_id,request_id) do nothing;
 insert into store_private.coupon_redemptions(coupon_code,user_id,order_id,request_id,request_fingerprint,rules_version,rules_revision,
  state,discount_amount,eligible_subtotal,currency,rule_snapshot,created_at,reserved_at)
 values(c.code,o.user_id,o.id,o.request_id,fingerprint,2,revision,'RESERVED',p_discount,p_eligible_subtotal,'VND',
  rule||jsonb_build_object('rules_revision',revision,'discount_amount',p_discount,'eligible_subtotal',p_eligible_subtotal,
   'evaluated_at',evaluated_at,'eligible_lines',eligible_lines,'line_allocation',jsonb_build_object('status','DEFERRED_PHASE_1D')),evaluated_at,evaluated_at)
 returning id into new_id;
 return new_id;
end $$;

create function store_private.ledger_transition(p_order uuid,p_action text) returns uuid
 language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; r store_private.coupon_redemptions%rowtype;
begin
 select * into o from public.orders where id=p_order;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 perform store_private.ledger_lock_customer(o.user_id);
 perform store_private.ledger_lock_coupon(o.coupon_code);
 perform store_private.ledger_lock_order_inventory(o.id);
 select * into strict o from public.orders where id=p_order for update;
 select * into r from store_private.coupon_redemptions where order_id=p_order for update;
 if not found then return null; end if;
 if p_action='CONFIRM' then
  if r.state='CONFIRMED' then return r.id; end if;
  if r.state<>'RESERVED' or o.status<>'confirmed' or o.payment_method<>'cod' then raise exception 'CONFIRM_NOT_ALLOWED'; end if;
  update store_private.coupon_redemptions set state='CONFIRMED',confirmed_at=clock_timestamp() where id=r.id;
 elsif p_action='RELEASE' then
  if r.state='RELEASED' then return r.id; end if;
  if o.status<>'cancelled' then raise exception 'RELEASE_NOT_ALLOWED'; end if;
  update store_private.coupon_redemptions set state='RELEASED',released_at=clock_timestamp(),release_reason='cancelled_before_shipping' where id=r.id;
 else raise exception 'INVALID_REDEMPTION_TRANSITION'; end if;
 return r.id;
end $$;
create function store_private.ledger_order_status_guard() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from store_private.coupon_redemptions where order_id=old.id) then return new; end if;
 if (to_jsonb(new)-array['status','tracking_code','payment_status']) is distinct from (to_jsonb(old)-array['status','tracking_code','payment_status']) then
  raise exception 'REDEMPTION_ORDER_IMMUTABLE'; end if;
 if new.status=old.status then return new; end if;
 if not ((old.status='pending' and new.status in ('confirmed','cancelled')) or
  (old.status='confirmed' and new.status in ('packing','cancelled')) or
  (old.status='packing' and new.status in ('shipping','cancelled')) or (old.status='shipping' and new.status='completed')) then
  raise exception 'INVALID_ORDER_TRANSITION'; end if;
 return new;
end $$;
create function store_private.ledger_order_status_sync() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from store_private.coupon_redemptions where order_id=new.id) then return new; end if;
 if new.status='confirmed' and old.status='pending' then perform store_private.ledger_transition(new.id,'CONFIRM');
 elsif new.status='cancelled' and old.status in ('pending','confirmed','packing') then perform store_private.ledger_transition(new.id,'RELEASE'); end if;
 return new;
end $$;
create trigger ledger_order_guard before update on public.orders for each row execute function store_private.ledger_order_status_guard();
create trigger ledger_order_sync after update of status on public.orders for each row execute function store_private.ledger_order_status_sync();

-- A row UPDATE already holds the coupon lock. Never acquire a customer lock from these triggers.
create function store_private.ledger_coupon_limits_guard() returns trigger
 language plpgsql security definer set search_path='' as $$
declare usage bigint; maximum_customer bigint; spent numeric;
begin
 if old.rules_version<>2 then return new; end if;
 perform store_private.ledger_assert_isolation();
 select count(*),coalesce(sum(discount_amount),0) into usage,spent from store_private.coupon_redemptions
  where coupon_code=old.code and state in ('RESERVED','CONFIRMED');
 select coalesce(max(n),0) into maximum_customer from(select count(*) n from store_private.coupon_redemptions
  where coupon_code=old.code and state in ('RESERVED','CONFIRMED') group by user_id) a;
 if (new.total_usage_limit is not null and new.total_usage_limit<usage)
  or (new.per_customer_usage_limit is not null and new.per_customer_usage_limit<maximum_customer)
  or (new.budget_limit is not null and new.budget_limit<spent) then raise exception 'LIMIT_BELOW_COMMITTED_USAGE'; end if;
 return new;
end $$;
create trigger ledger_coupon_limits before update on public.coupons for each row execute function store_private.ledger_coupon_limits_guard();
create function store_private.ledger_scope_lock() returns trigger
 language plpgsql security definer set search_path='' as $$
declare target text;
begin
 if not (session_user=pg_get_userbyid((select proowner from pg_proc where oid='store_private.ledger_scope_lock()'::regprocedure))
  and current_setting('role',true) in ('none',session_user)) and not store_private.is_password_admin() then
  raise exception 'new row violates row-level security policy for table "%"',tg_table_name using errcode='42501'; end if;
 perform store_private.ledger_assert_isolation();
 for target in select distinct code from unnest(array[case when tg_op<>'INSERT' then old.coupon_code end,
  case when tg_op<>'DELETE' then new.coupon_code end]) code where code is not null order by code loop
  perform store_private.ledger_lock_coupon(target);
 end loop;
 if tg_op='DELETE' then return old; end if;return new;
end $$;
create trigger ledger_scope_lock before insert or update or delete on public.coupon_categories for each row execute function store_private.ledger_scope_lock();
create trigger ledger_scope_lock before insert or update or delete on public.coupon_products for each row execute function store_private.ledger_scope_lock();
create trigger ledger_scope_lock before insert or update or delete on public.coupon_variants for each row execute function store_private.ledger_scope_lock();

create function store_private.ledger_claim_insert_guard() returns trigger
 language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype;
begin
 select * into strict o from public.orders where id=new.order_id;
 if new.user_id is distinct from o.user_id or new.request_id is distinct from o.request_id
  or new.fingerprint is distinct from store_private.ledger_order_hash(o.id) then
  raise exception 'ORDER_CLAIM_MISMATCH' using errcode='23514'; end if;
 return new;
end $$;
create trigger order_claim_insert_guard before insert on store_private.order_request_claims
 for each row execute function store_private.ledger_claim_insert_guard();
create function store_private.ledger_reject_truncate() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin raise exception 'LEDGER_APPEND_ONLY' using errcode='23514'; end $$;
create trigger redemption_no_truncate before truncate on store_private.coupon_redemptions
 for each statement execute function store_private.ledger_reject_truncate();
create trigger order_claim_no_truncate before truncate on store_private.order_request_claims
 for each statement execute function store_private.ledger_reject_truncate();

-- Existing authenticated RPCs retain their signatures, pricing bodies and password Admin gates.
create or replace function store_private.place_order_v09(p_request uuid,p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb,p_coupon text,p_expected_total bigint)
 returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); oid uuid; l record; v record; a jsonb; incoming text; claimed text;
begin
 if exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Tài khoản quản trị không dùng để mua hàng.' using errcode='42501'; end if;
 if u is null then raise exception 'Vui lòng đăng nhập'; end if;
 if p_request is null or coalesce(length(trim(p_recipient)),0) not between 1 and 120 or coalesce(length(trim(p_address)),0) not between 5 and 500
  or coalesce(p_phone,'') !~ '^[0-9+ ]{9,15}$' or coalesce(length(p_note),0)>500 then raise exception 'Thông tin giao hàng không hợp lệ'; end if;
 perform store_private.ledger_lock_customer(u);
 perform pg_advisory_xact_lock(hashtextextended(u::text||p_request::text,0));
 incoming:=store_private.ledger_request_hash(p_recipient,p_phone,p_address,p_note,p_lines,p_coupon,p_expected_total);
 select id into oid from public.orders where user_id=u and request_id=p_request;
 if found then
  select c.fingerprint into claimed from store_private.order_request_claims c where c.user_id=u and c.request_id=p_request;
  if not found then
   -- No automatic backfill. Only bind a historical retry whose economic payload matches stored header/items.
   if store_private.ledger_order_hash(oid) is distinct from incoming then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH'; end if;
   insert into store_private.order_request_claims(user_id,request_id,order_id,fingerprint,provenance)
    values(u,p_request,oid,incoming,'verified_historical_retry');
  elsif claimed is distinct from incoming then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH'; end if;
  return oid;
 end if;
 perform store_private.ledger_lock_coupon(p_coupon);
 perform pv.id from public.product_variants pv join public.products p on p.id=pv.product_id
  where pv.product_id in(select x.id from jsonb_to_recordset(p_lines) x(id integer))
  order by p.id,pv.id for update of p,pv;
 a:=store_private.checkout_amounts(p_lines,p_coupon);
 if p_expected_total is distinct from (a->>'total')::bigint then raise exception 'Tổng tiền thay đổi, vui lòng tính lại'; end if;
 insert into public.orders(user_id,request_id,recipient,phone,address,note,subtotal,discount,shipping_fee,total,coupon_code)
 values(u,p_request,trim(p_recipient),p_phone,trim(p_address),coalesce(p_note,''),(a->>'subtotal')::bigint,
  (a->>'discount')::bigint,(a->>'shipping_fee')::bigint,(a->>'total')::bigint,nullif(upper(trim(coalesce(p_coupon,''))),''))
 returning id into oid;
 for l in select x.id,x.size,x.color,sum(x.qty)::integer qty from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer)
  group by x.id,x.size,x.color order by x.id,x.size,x.color loop
  select pv.id,p.name,store_private.variant_effective_price(p,pv) price into v
   from public.product_variants pv join public.products p on p.id=pv.product_id where pv.product_id=l.id and pv.size=l.size and pv.color=l.color;
  update public.product_variants set stock=stock-l.qty where id=v.id;
  insert into public.order_items(order_id,variant_id,product_name,size,color,quantity,unit_price)
   values(oid,v.id,v.name,l.size,l.color,l.qty,v.price);
 end loop;
 insert into store_private.order_request_claims(user_id,request_id,order_id,fingerprint,provenance)
  values(u,p_request,oid,incoming,'new_request');
 return oid;
end $$;
create or replace function store_private.set_order_status(p_order uuid,p_status text) returns void
 language plpgsql security definer set search_path='' as $$
declare old_status text; l record; owner_id uuid; code text;
begin
 if not store_private.is_password_admin() then raise exception 'Tài khoản quản trị cần đăng nhập bằng mật khẩu được cấp.' using errcode='42501'; end if;
 if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Không có quyền'; end if;
 select user_id,coupon_code into owner_id,code from public.orders where id=p_order;
 if not found then raise exception 'Không tìm thấy đơn'; end if;
 perform store_private.ledger_lock_customer(owner_id);
 perform store_private.ledger_lock_coupon(code);
 perform store_private.ledger_lock_order_inventory(p_order);
 select status into old_status from public.orders where id=p_order for update;
 if not coalesce((old_status='pending' and p_status in ('confirmed','cancelled')) or
  (old_status='confirmed' and p_status in ('packing','cancelled')) or
  (old_status='packing' and p_status in ('shipping','cancelled')) or
  (old_status='shipping' and p_status='completed'),false) then raise exception 'Trạng thái không hợp lệ'; end if;
 if p_status='cancelled' then
  for l in select variant_id,sum(quantity)::integer qty from public.order_items where order_id=p_order group by variant_id order by variant_id loop
   update public.product_variants set stock=stock+l.qty where id=l.variant_id;
  end loop;
 end if;
 update public.orders set status=p_status where id=p_order;
end $$;
create or replace function store_private.update_cod_order(p_order uuid,p_tracking text,p_paid boolean) returns void
 language plpgsql security definer set search_path='' as $$
declare st text; owner_id uuid; code text;
begin
 if not store_private.is_password_admin() then raise exception 'Tài khoản quản trị cần đăng nhập bằng mật khẩu được cấp.' using errcode='42501'; end if;
 if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Không có quyền'; end if;
 select user_id,coupon_code into owner_id,code from public.orders where id=p_order;
 if not found then raise exception 'Đơn hàng hoặc dữ liệu không hợp lệ'; end if;
 perform store_private.ledger_lock_customer(owner_id);
 perform store_private.ledger_lock_coupon(code);
 perform store_private.ledger_lock_order_inventory(p_order);
 select status into st from public.orders where id=p_order for update;
 if st='cancelled' or length(coalesce(p_tracking,''))>120 or p_paid is null then raise exception 'Đơn hàng hoặc dữ liệu không hợp lệ'; end if;
 if p_paid and st<>'completed' then raise exception 'Chỉ xác nhận đã thu COD khi đơn hoàn thành'; end if;
 update public.orders set tracking_code=trim(coalesce(p_tracking,'')),payment_status=case when p_paid then 'paid' else 'unpaid' end where id=p_order;
end $$;
-- Existing RPC ACLs stay intact; no new internal primitive is callable by a Data API role.
do $acl$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='store_private' and p.proname like 'ledger_%' loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 end loop;
end $acl$;
notify pgrst,'reload schema';
commit;

-- Phase 1B: local-only additive foundation. Manual filename authorized via the Phase 1A fallback.
-- CLI execution remains BLOCKED by Windows Application Control. Do not replay history on production.
begin;
alter table public.coupons
 add column rules_version smallint not null default 1,
 add column lifecycle text not null default 'published',
 add column currency text not null default 'VND',
 add column min_quantity integer not null default 1,
 add column total_usage_limit integer,
 add column per_customer_usage_limit integer,
 add column budget_limit bigint,
 add column scope text not null default 'ALL_PRODUCTS',
 add column allow_sale_items boolean not null default true,
 add column visibility text not null default 'public',
 add column owner_user_id uuid references auth.users(id) on delete set null,
 add column first_order_only boolean not null default false,
 add column allow_shipping_voucher boolean not null default false;
-- Classification only. No ownership transfer, code change, consent change or new usage limits.
update public.coupons c set visibility='private'
 where exists(select 1 from public.community_subscribers s where s.coupon_code=c.code);
alter table public.coupons
 alter column rules_version set default 2,
 alter column lifecycle set default 'draft',
 alter column allow_sale_items set default false;
alter table public.coupons drop constraint coupons_kind_check,drop constraint coupons_amount_check;
alter table public.coupons
 add constraint coupon_discount_kind check(kind in ('percent','fixed','free_shipping')),
 add constraint coupon_discount_value check(
  (kind in ('percent','fixed') and amount>0) or
  (kind='free_shipping' and amount=0 and max_discount is null and rules_version=2)),
 add constraint coupon_rules_version check(rules_version in (1,2)),
 add constraint coupon_currency check(currency='VND'),
 add constraint coupon_lifecycle check(lifecycle in ('draft','published','archived')),
 add constraint coupon_min_quantity check(min_quantity between 1 and 5000),
 add constraint coupon_limits check(
  (total_usage_limit is null or total_usage_limit>0) and
  (per_customer_usage_limit is null or per_customer_usage_limit>0) and
  (budget_limit is null or budget_limit between 1 and 9007199254740991)),
 add constraint coupon_scope check(scope in ('ALL_PRODUCTS','CATEGORY','PRODUCT','VARIANT')),
 add constraint coupon_visibility check(visibility in ('public','private')),
 add constraint coupon_owner check(owner_user_id is null or (rules_version=2 and visibility='private')),
 add constraint coupon_legacy_rules check(rules_version<>1 or (
  lifecycle='published' and kind in ('percent','fixed') and currency='VND' and min_quantity=1
  and scope='ALL_PRODUCTS' and allow_sale_items and total_usage_limit is null
  and per_customer_usage_limit is null and budget_limit is null and owner_user_id is null
  and not first_order_only and not allow_shipping_voucher)),
 -- Phase 1C must replace this gate only after atomic enforcement/pricing integration is verified.
 add constraint coupon_v2_activation_pending check(rules_version=1 or lifecycle<>'published');
create index coupons_owner_idx on public.coupons(owner_user_id) where owner_user_id is not null;

create table public.coupon_categories(
 coupon_code text not null references public.coupons(code) on update cascade on delete cascade,
 category_slug text not null references public.women_categories(slug),
 primary key(coupon_code,category_slug)
);
create table public.coupon_products(
 coupon_code text not null references public.coupons(code) on update cascade on delete cascade,
 product_id integer not null references public.products(id),
 primary key(coupon_code,product_id)
);
create table public.coupon_variants(
 coupon_code text not null references public.coupons(code) on update cascade on delete cascade,
 variant_id bigint not null references public.product_variants(id),
 primary key(coupon_code,variant_id)
);
create index coupon_categories_target_idx on public.coupon_categories(category_slug);
create index coupon_products_target_idx on public.coupon_products(product_id);
create index coupon_variants_target_idx on public.coupon_variants(variant_id);
alter table public.coupon_categories enable row level security;
alter table public.coupon_products enable row level security;
alter table public.coupon_variants enable row level security;
revoke all on public.coupon_categories,public.coupon_products,public.coupon_variants from public,anon,authenticated;
grant select,insert,update,delete on public.coupon_categories,public.coupon_products,public.coupon_variants to authenticated;
create policy coupon_scope_admin on public.coupon_categories for all to authenticated
 using((select store_private.is_password_admin())) with check((select store_private.is_password_admin()) and
 exists(select 1 from public.coupons c where c.code=coupon_categories.coupon_code and c.rules_version=2 and c.scope='CATEGORY'));
create policy coupon_scope_admin on public.coupon_products for all to authenticated
 using((select store_private.is_password_admin())) with check((select store_private.is_password_admin()) and
 exists(select 1 from public.coupons c where c.code=coupon_products.coupon_code and c.rules_version=2 and c.scope='PRODUCT'));
create policy coupon_scope_admin on public.coupon_variants for all to authenticated
 using((select store_private.is_password_admin())) with check((select store_private.is_password_admin()) and
 exists(select 1 from public.coupons c where c.code=coupon_variants.coupon_code and c.rules_version=2 and c.scope='VARIANT'));

-- Prevent the old checkout engine being used to bypass new rules by marking a new row "legacy".
create function store_private.protect_coupon_rules() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.rules_version=1 and current_user <> pg_catalog.pg_get_userbyid(
   (select proowner from pg_catalog.pg_proc where oid='community_private.subscribe(text,boolean)'::regprocedure)) then
   raise exception 'LEGACY_RULES_RESERVED' using errcode='42501';
  end if;
 elsif new.rules_version is distinct from old.rules_version then
  raise exception 'RULE_VERSION_IMMUTABLE' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function store_private.protect_coupon_rules() from public,anon,authenticated;
create trigger protect_coupon_rules before insert or update on public.coupons
 for each row execute function store_private.protect_coupon_rules();

-- The trusted existing welcome issuer explicitly keeps the legacy 5% contract for future signups.
do $welcome$
declare f text; needle text:='insert into public.coupons(code,kind,amount,min_subtotal,max_discount,active)';
begin
 f:=pg_get_functiondef('community_private.subscribe(text,boolean)'::regprocedure);
 if position(needle in f)=0 or position('verification_required' in f)=0 then
  raise exception 'Unexpected Phase 1A welcome baseline';
 end if;
 f:=replace(f,needle,'insert into public.coupons(code,kind,amount,min_subtotal,max_discount,active,rules_version,lifecycle,allow_sale_items,visibility)');
 f:=replace(f,'values(welcome_code,''percent'',5,0,null,true);',
  'values(welcome_code,''percent'',5,0,null,true,1,''published'',true,''private'');');
 if position('true,1,''published'',true,''private'')' in f)=0 then raise exception 'Welcome compatibility patch failed'; end if;
 execute f;
end $welcome$;

-- Invoker-only internal predicate: never accept a coupon row from a public/client RPC.
create function store_private.voucher_owner_allowed(c public.coupons) returns boolean
 language plpgsql stable security invoker set search_path='' as $$
declare member_email text; account_email text; verified boolean;
begin
 select lower(btrim(u.email)),u.email_confirmed_at is not null into account_email,verified
  from auth.users u where u.id=(select auth.uid());
 if c.rules_version=1 then
  select s.email into member_email from public.community_subscribers s where s.coupon_code=c.code;
  if found then return coalesce(verified and account_email=member_email,false); end if;
 end if;
 if c.visibility='private' then
  return coalesce(c.rules_version=2 and c.owner_user_id=(select auth.uid()) and verified,false);
 end if;
 return true;
end $$;
revoke all on function store_private.voucher_owner_allowed(public.coupons) from public,anon,authenticated;

create function store_private.guard_checkout_voucher(p_code text) returns void
 language plpgsql security definer set search_path='' as $$
declare c public.coupons%rowtype;
begin
 if btrim(coalesce(p_code,''))='' then return; end if;
 select * into c from public.coupons where code=upper(btrim(p_code)) for share;
 if not found or not store_private.voucher_owner_allowed(c) or c.rules_version<>1 then
  raise exception 'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu';
 end if;
end $$;
revoke all on function store_private.guard_checkout_voucher(text) from public,anon,authenticated;
grant execute on function store_private.guard_checkout_voucher(text) to authenticated;

-- One authoritative legacy pricing implementation is retained. This only adds the activation/owner gate.
do $checkout$
declare f text;
begin
 f:=pg_get_functiondef('store_private.checkout_amounts(jsonb,text)'::regprocedure);
 if position('store_private.variant_effective_price(p,pv)' in f)=0
  or position('Tài khoản quản trị không dùng để mua hàng.' in f)=0
  or position(E'\nbegin\n' in f)=0 then raise exception 'Unexpected checkout baseline'; end if;
 execute replace(f,E'\nbegin\n',E'\nbegin\n  perform store_private.guard_checkout_voucher(p_coupon);\n');
end $checkout$;
create or replace function public.quote_checkout(p_lines jsonb,p_coupon text default '')
 returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform store_private.guard_checkout_voucher(p_coupon);
 perform community_private.validate_coupon(p_coupon);
 return store_private.checkout_amounts(p_lines,p_coupon);
end $$;

-- Eligibility preview only; no discount calculation, reservation, counters or order writes.
create function store_private.validate_voucher_rules(p_code text,p_lines jsonb) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare
 c public.coupons%rowtype; l record; v record; verified boolean;
 t bigint:=0; q integer:=0; ids jsonb:='[]'; matched boolean:=false; had_sale boolean:=false;
 line_scope boolean; on_sale boolean; result jsonb;
begin
 result:=jsonb_build_object('code','INVALID_CODE','can_apply',false,'eligible_subtotal',0,
  'eligible_quantity',0,'eligible_variant_ids','[]'::jsonb,'currency','VND',
  'quota_status','NOT_EVALUATED','budget_status','NOT_EVALUATED','activation_code',null);
 if coalesce(nullif(current_setting('request.method',true),''),'POST')<>'POST' then return result; end if;
 if (select auth.uid()) is null then return result; end if;
 if exists(select 1 from public.user_roles where user_id=(select auth.uid()) and role='admin') then
  return result||jsonb_build_object('code','NOT_ELIGIBLE');
 end if;
 select * into c from public.coupons where code=upper(btrim(p_code));
 if not found or not store_private.voucher_owner_allowed(c) then return result; end if;
 result:=result||jsonb_build_object(
  'quota_status',case when c.total_usage_limit is not null or c.per_customer_usage_limit is not null then 'UNVERIFIED' else 'NOT_CONFIGURED' end,
  'budget_status',case when c.budget_limit is not null then 'UNVERIFIED' else 'NOT_CONFIGURED' end,
  'activation_code',case when c.rules_version=1 then null
   when c.total_usage_limit is not null or c.per_customer_usage_limit is not null then 'QUOTA_NOT_AVAILABLE'
   when c.budget_limit is not null then 'BUDGET_NOT_AVAILABLE'
   when c.kind='free_shipping' then 'FREE_SHIPPING_NOT_READY'
   when c.allow_shipping_voucher then 'STACKING_NOT_READY'
   else upper(c.lifecycle) end);
 if not c.active then return result||jsonb_build_object('code','DISABLED'); end if;
 if c.lifecycle='archived' then return result||jsonb_build_object('code','ARCHIVED'); end if;
 if c.starts_at is not null and c.starts_at>now() then return result||jsonb_build_object('code','NOT_STARTED'); end if;
 if c.ends_at is not null and c.ends_at<=now() then return result||jsonb_build_object('code','EXPIRED'); end if;
 if exists(select 1 from public.community_subscribers s where s.coupon_code=c.code and s.redeemed_order_id is not null) then
  return result||jsonb_build_object('code','NOT_ELIGIBLE');
 end if;
 select u.email_confirmed_at is not null into verified from auth.users u where u.id=(select auth.uid());
 if (c.first_order_only or c.per_customer_usage_limit is not null or c.visibility='private') and not coalesce(verified,false) then
  return result||jsonb_build_object('code','NOT_ELIGIBLE');
 end if;
 if c.first_order_only and exists(select 1 from public.orders o where o.user_id=(select auth.uid()) and o.status='completed') then
  return result||jsonb_build_object('code','FIRST_ORDER_ONLY');
 end if;
 -- A restricted empty scope or extraneous target type never falls back to all products.
 if c.rules_version=2 and ((c.scope<>'CATEGORY' and exists(select 1 from public.coupon_categories where coupon_code=c.code))
  or (c.scope<>'PRODUCT' and exists(select 1 from public.coupon_products where coupon_code=c.code))
  or (c.scope<>'VARIANT' and exists(select 1 from public.coupon_variants where coupon_code=c.code))
  or (c.scope='CATEGORY' and not exists(select 1 from public.coupon_categories where coupon_code=c.code))
  or (c.scope='PRODUCT' and not exists(select 1 from public.coupon_products where coupon_code=c.code))
  or (c.scope='VARIANT' and not exists(select 1 from public.coupon_variants where coupon_code=c.code))) then
  return result||jsonb_build_object('code','PRODUCT_NOT_ELIGIBLE');
 end if;
 if p_lines is null or jsonb_typeof(p_lines)<>'array' then
  return result||jsonb_build_object('code','INVALID_CART');
 end if;
 if jsonb_array_length(p_lines) not between 1 and 50 then return result||jsonb_build_object('code','INVALID_CART'); end if;
 for l in select x.id,x.size,x.color,sum(x.qty)::bigint qty,min(x.qty) mn,count(x.qty) n,count(*) cnt
  from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer)
  group by x.id,x.size,x.color order by x.id,x.size,x.color loop
  if l.qty is null or l.qty not between 1 and 100 or l.mn<1 or l.n<>l.cnt then
   return result||jsonb_build_object('code','INVALID_CART');
  end if;
  select pv.id,pv.stock,pv.price variant_price,p.price base_price,p.subcategory_slug,
   store_private.variant_effective_price(p,pv) price into v
   from public.product_variants pv join public.products p on p.id=pv.product_id
   where pv.product_id=l.id and pv.size=l.size and pv.color=l.color and p.active and p.category='Nữ';
  if not found or v.stock<l.qty then return result||jsonb_build_object('code','OUT_OF_STOCK'); end if;
  line_scope:=case c.scope
   when 'ALL_PRODUCTS' then true
   when 'CATEGORY' then exists(select 1 from public.coupon_categories target join public.women_categories cat on cat.slug=target.category_slug
    where target.coupon_code=c.code and cat.active and cat.slug=v.subcategory_slug)
   when 'PRODUCT' then exists(select 1 from public.coupon_products where coupon_code=c.code and product_id=l.id)
   when 'VARIANT' then exists(select 1 from public.coupon_variants where coupon_code=c.code and variant_id=v.id)
   else false end;
  if not line_scope then continue; end if;
  matched:=true;
  -- The current effective-price function is the sole price/schedule source, including inheritance.
  on_sale:=v.price<coalesce(v.variant_price,v.base_price);
  if on_sale and not c.allow_sale_items then had_sale:=true; continue; end if;
  t:=t+v.price::bigint*l.qty; q:=q+l.qty::integer; ids:=ids||jsonb_build_array(v.id::text);
 end loop;
 result:=result||jsonb_build_object('eligible_subtotal',t,'eligible_quantity',q,'eligible_variant_ids',ids);
 if q=0 then return result||jsonb_build_object('code',case when matched and had_sale then 'SALE_NOT_ELIGIBLE' else 'PRODUCT_NOT_ELIGIBLE' end); end if;
 if t<c.min_subtotal then return result||jsonb_build_object('code','MIN_SPEND_NOT_MET'); end if;
 if q<c.min_quantity then return result||jsonb_build_object('code','MIN_QUANTITY_NOT_MET'); end if;
 return result||jsonb_build_object('code','ELIGIBLE','can_apply',c.rules_version=1);
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then
 return result||jsonb_build_object('code','INVALID_CART','can_apply',false);
end $$;
revoke all on function store_private.validate_voucher_rules(text,jsonb) from public,anon,authenticated;
grant execute on function store_private.validate_voucher_rules(text,jsonb) to authenticated;
create function public.validate_voucher_rules(p_code text,p_lines jsonb) returns jsonb
 language plpgsql stable security invoker set search_path='' as $$
begin
 if (select auth.uid()) is null or coalesce(nullif(current_setting('request.method',true),''),'POST')<>'POST' then
  return jsonb_build_object('code','INVALID_CODE','can_apply',false,'eligible_subtotal',0,'eligible_quantity',0,
   'eligible_variant_ids','[]'::jsonb,'currency','VND','quota_status','NOT_EVALUATED','budget_status','NOT_EVALUATED','activation_code',null);
 end if;
 return store_private.validate_voucher_rules(p_code,p_lines);
end $$;
revoke all on function public.validate_voucher_rules(text,jsonb) from public,anon,authenticated;
grant execute on function public.validate_voucher_rules(text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;

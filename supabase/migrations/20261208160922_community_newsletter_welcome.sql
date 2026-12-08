-- Newsletter opt-in and a personal 5% welcome coupon. Existing shipping/pricing logic stays intact.
create schema if not exists community_private;
revoke all on schema community_private from public;
grant usage on schema community_private to anon, authenticated;

create table public.community_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and length(email) between 3 and 254),
  coupon_code text not null unique references public.coupons(code),
  created_at timestamptz not null default now(),
  consented_at timestamptz not null default now(),
  consent_version text not null default 'community-v1',
  subscribed boolean not null default true,
  redeemed_order_id uuid unique references public.orders(id)
);
create index community_subscribers_created_at_idx on public.community_subscribers(created_at desc);
alter table public.community_subscribers enable row level security;
revoke all on public.community_subscribers from public, anon, authenticated;
grant select on public.community_subscribers to authenticated;
grant update(subscribed) on public.community_subscribers to authenticated;
create policy community_admin_read on public.community_subscribers for select to authenticated
  using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create policy community_admin_update on public.community_subscribers for update to authenticated
  using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
  with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

-- Guest opt-in is intentional. This narrowly scoped function can only issue the fixed welcome offer.
-- No anonymous access to subscriber lists, auth.users or arbitrary coupon writes is granted.
create function community_private.subscribe(p_email text, p_consent boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  normalized text := lower(btrim(p_email));
  member public.community_subscribers%rowtype;
  welcome_code text;
begin
  if p_consent is distinct from true then raise exception 'Vui lòng đồng ý nhận tin để tham gia cộng đồng.'; end if;
  if normalized is null or length(normalized) not between 3 and 254
    or normalized !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Email không hợp lệ. Vui lòng kiểm tra lại.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('scarlet-rose-community-issuance-v1',0));
  select * into member from public.community_subscribers where email=normalized for update;
  if found then
    if not member.subscribed then
      update public.community_subscribers set subscribed=true,consented_at=now(),consent_version='community-v1' where id=member.id;
    end if;
    return jsonb_build_object('code',member.coupon_code,'discount_percent',5,'used',member.redeemed_order_id is not null);
  end if;
  -- Bound anonymous issuance without collecting IP addresses or expanding the existing private schema grants.
  if (select count(*) from public.community_subscribers where created_at>now()-interval '1 minute')>=30 then
    raise exception 'Đang có nhiều đăng ký. Vui lòng thử lại sau ít phút.';
  end if;
  welcome_code := 'SR5-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,20));
  insert into public.coupons(code,kind,amount,min_subtotal,max_discount,active)
    values(welcome_code,'percent',5,0,null,true);
  insert into public.community_subscribers(email,coupon_code) values(normalized,welcome_code);
  return jsonb_build_object('code',welcome_code,'discount_percent',5,'used',false);
end;
$$;
revoke all on function community_private.subscribe(text,boolean) from public, anon, authenticated;
grant execute on function community_private.subscribe(text,boolean) to anon, authenticated;
create function public.subscribe_community(p_email text, p_consent boolean default false)
returns jsonb language sql security invoker set search_path = '' as $$
  select community_private.subscribe(p_email,p_consent)
$$;
revoke all on function public.subscribe_community(text,boolean) from public, anon, authenticated;
grant execute on function public.subscribe_community(text,boolean) to anon, authenticated;

create function community_private.validate_coupon(p_coupon text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  member public.community_subscribers%rowtype;
  account_email text;
  confirmed_at timestamptz;
begin
  select * into member from public.community_subscribers where coupon_code=upper(btrim(coalesce(p_coupon,'')));
  if not found then return; end if;
  select lower(btrim(email)),email_confirmed_at into account_email,confirmed_at from auth.users where id=auth.uid();
  if auth.uid() is null or account_email is distinct from member.email or confirmed_at is null then
    raise exception 'Vui lòng đăng nhập bằng tài khoản đã xác thực đúng email nhận mã ưu đãi.';
  end if;
  if member.redeemed_order_id is not null then raise exception 'Mã ưu đãi cộng đồng này đã được sử dụng.'; end if;
end;
$$;
revoke all on function community_private.validate_coupon(text) from public, anon, authenticated;
grant execute on function community_private.validate_coupon(text) to authenticated;

-- Quote keeps the current stock, sale, ordinary coupons and shipping calculations unchanged.
create or replace function public.quote_checkout(p_lines jsonb,p_coupon text default '')
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  perform community_private.validate_coupon(p_coupon);
  return store_private.checkout_amounts(p_lines,p_coupon);
end;
$$;

-- An AFTER INSERT trigger runs in the existing place_order transaction. The locked subscriber row
-- makes redemption atomic even when two distinct requests race. Any failure rolls back the order.
create function community_private.redeem_coupon()
returns trigger language plpgsql security definer set search_path = '' as $$
declare member public.community_subscribers%rowtype;
begin
  select * into member from public.community_subscribers where coupon_code=new.coupon_code for update;
  if not found then return new; end if;
  if new.user_id is distinct from auth.uid() then raise exception 'Tài khoản sử dụng ưu đãi không hợp lệ.'; end if;
  perform community_private.validate_coupon(new.coupon_code);
  update public.community_subscribers set redeemed_order_id=new.id where id=member.id;
  return new;
end;
$$;
revoke all on function community_private.redeem_coupon() from public, anon, authenticated;
create trigger community_coupon_redemption after insert on public.orders
  for each row when (new.coupon_code is not null) execute function community_private.redeem_coupon();
notify pgrst, 'reload schema';

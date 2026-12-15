-- Recovered application DDL from deployed migration 20261202022014 (shipping_promotions_v09).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
alter table public.store_settings add column shipping_fee integer not null default 0 check(shipping_fee>=0), add column free_shipping_min integer not null default 0 check(free_shipping_min>=0);

alter table public.products add column sale_price integer check(sale_price>=0 and sale_price<price), add column sale_starts_at timestamptz, add column sale_ends_at timestamptz, add constraint sale_window_valid check(sale_ends_at is null or sale_starts_at is null or sale_ends_at>sale_starts_at);

create table public.coupons(code text primary key check(code ~ '^[A-Z0-9_-]{3,32}$'),kind text not null check(kind in ('percent','fixed')),amount integer not null check(amount>0),min_subtotal integer not null default 0 check(min_subtotal>=0),max_discount integer check(max_discount>0),active boolean not null default false,starts_at timestamptz,ends_at timestamptz,check(kind<>'percent' or amount<=100),check(ends_at is null or starts_at is null or ends_at>starts_at));

alter table public.coupons enable row level security;

revoke all on public.coupons from public,anon,authenticated;

grant select,insert,update on public.coupons to authenticated;

create policy admin_coupon_read on public.coupons for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

create policy admin_coupon_insert on public.coupons for insert to authenticated with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

create policy admin_coupon_update on public.coupons for update to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin')) with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

alter table public.orders add column subtotal bigint not null default 0 check(subtotal>=0),add column discount bigint not null default 0 check(discount>=0),add column shipping_fee bigint not null default 0 check(shipping_fee>=0),add column coupon_code text,add column payment_method text not null default 'cod' check(payment_method='cod'),add column payment_status text not null default 'unpaid' check(payment_status in ('unpaid','paid')),add column tracking_code text not null default '';

alter table public.orders add constraint orders_amounts_valid check(discount<=subtotal and total=subtotal-discount+shipping_fee) not valid;
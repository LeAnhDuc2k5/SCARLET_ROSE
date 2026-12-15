-- Recovered application DDL from deployed migration 20261201154131 (customer_accounts_v06).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create table public.profiles(user_id uuid primary key references auth.users(id) on delete cascade, full_name text not null default '', phone text not null default '');

create table public.addresses(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,recipient text not null,phone text not null,address text not null);

create table public.customer_state(user_id uuid primary key references auth.users(id) on delete cascade,cart jsonb not null default '[]' check(jsonb_typeof(cart)='array'),wishlist jsonb not null default '[]' check(jsonb_typeof(wishlist)='array'));

create table public.user_roles(user_id uuid primary key references auth.users(id) on delete cascade,role text not null check(role in ('customer','admin')));

alter table public.profiles enable row level security;
 revoke all on public.profiles from anon,authenticated;
 grant select,insert,update,delete on public.profiles to authenticated;
 create policy owner_access on public.profiles for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

alter table public.addresses enable row level security;
 revoke all on public.addresses from anon,authenticated;
 grant select,insert,update,delete on public.addresses to authenticated;
 create policy owner_access on public.addresses for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

alter table public.customer_state enable row level security;
 revoke all on public.customer_state from anon,authenticated;
 grant select,insert,update,delete on public.customer_state to authenticated;
 create policy owner_access on public.customer_state for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

alter table public.user_roles enable row level security;
 revoke all on public.user_roles from anon,authenticated;
 grant select on public.user_roles to authenticated;
 create policy own_role on public.user_roles for select to authenticated using ((select auth.uid())=user_id);

create index addresses_user_idx on public.addresses(user_id);
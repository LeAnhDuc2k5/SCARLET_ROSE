-- Recovered application DDL from deployed migration 20261202021255 (catalog_cms_v081).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create table public.women_categories(slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),name text not null check(length(name) between 1 and 100),active boolean not null default true);

alter table public.products add column subcategory_slug text references public.women_categories(slug),add column sku text unique,add column description text not null default '';

create index products_subcategory_idx on public.products(subcategory_slug);

create table public.store_content(id bigint generated always as identity primary key,kind text not null check(kind in ('banner','collection','article')),slug text not null check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),title text not null check(length(title) between 1 and 200),body text not null default '',image_url text not null check(image_url ~ '^https://'),position integer not null default 0,active boolean not null default false,unique(kind,slug));

create table public.store_settings(id integer primary key check(id=1),brand text not null default 'SCARLET ROSE',logo_url text not null default '',hotline text not null default '',about text not null default '');

alter table public.women_categories enable row level security;
 revoke all on public.women_categories from public,anon,authenticated;
 grant select on public.women_categories to anon,authenticated;
 grant insert,update on public.women_categories to authenticated;
 create policy admin_read on public.women_categories for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_insert on public.women_categories for insert to authenticated with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_update on public.women_categories for update to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin')) with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy public_read on public.women_categories for select to anon,authenticated using (active);

alter table public.store_content enable row level security;
 revoke all on public.store_content from public,anon,authenticated;
 grant select on public.store_content to anon,authenticated;
 grant insert,update on public.store_content to authenticated;
 create policy admin_read on public.store_content for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_insert on public.store_content for insert to authenticated with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_update on public.store_content for update to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin')) with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy public_read on public.store_content for select to anon,authenticated using (active);

alter table public.store_settings enable row level security;
 revoke all on public.store_settings from public,anon,authenticated;
 grant select on public.store_settings to anon,authenticated;
 grant insert,update on public.store_settings to authenticated;
 create policy admin_read on public.store_settings for select to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_insert on public.store_settings for insert to authenticated with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy admin_update on public.store_settings for update to authenticated using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin')) with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
 create policy public_read on public.store_settings for select to anon,authenticated using (true);

grant usage,select on sequence public.store_content_id_seq to authenticated;

create policy scarlet_admin_media_insert on storage.objects for insert to authenticated with check(bucket_id='store-media' and exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
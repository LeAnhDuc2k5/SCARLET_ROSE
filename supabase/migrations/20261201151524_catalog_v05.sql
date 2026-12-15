-- Recovered application DDL from deployed migration 20261201151524 (catalog_v05).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create table public.categories (name text primary key, slug text unique not null);

create table public.products (id integer primary key, name text not null, price integer not null check(price>=0), category text not null references public.categories(name), images text[] not null check(cardinality(images)>=2), colors text[] not null check(cardinality(colors)>0), active boolean not null default true);

create table public.product_variants (id bigint generated always as identity primary key, product_id integer not null references public.products(id) on delete cascade, size text not null check(size in ('S','M','L','XL','XXL')), color text not null, stock integer not null default 0 check(stock>=0), unique(product_id,size,color));

create index products_category_idx on public.products(category);

alter table public.categories enable row level security;

alter table public.products enable row level security;

alter table public.product_variants enable row level security;

revoke all on public.categories,public.products,public.product_variants from anon,authenticated;

grant select on public.categories,public.products,public.product_variants to anon,authenticated;

create policy catalog_categories_read on public.categories for select to anon,authenticated using(true);

create policy catalog_products_read on public.products for select to anon,authenticated using(active);

create policy catalog_variants_read on public.product_variants for select to anon,authenticated using(exists(select 1 from public.products p where p.id=product_id and p.active));
-- Recovered application DDL from deployed migration 20261202014602 (stock_history_v08).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create table public.stock_history(id bigint generated always as identity primary key,variant_id bigint not null references public.product_variants(id),previous_stock integer not null,new_stock integer not null,actor_id uuid,created_at timestamptz not null default now());

create index stock_history_variant_idx on public.stock_history(variant_id);

alter table public.stock_history enable row level security;

revoke all on public.stock_history from public,anon,authenticated;

grant select on public.stock_history to authenticated;

create policy admin_stock_history_read on public.stock_history for select to authenticated using(exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

create function store_private.log_stock_change() returns trigger language plpgsql security definer set search_path='' as $$begin
if old.stock is distinct from new.stock then insert into public.stock_history(variant_id,previous_stock,new_stock,actor_id) values(new.id,old.stock,new.stock,auth.uid()); end if; return new; end $$;

revoke all on function store_private.log_stock_change() from public,anon,authenticated;

create trigger stock_history_after_update after update of stock on public.product_variants for each row execute function store_private.log_stock_change();
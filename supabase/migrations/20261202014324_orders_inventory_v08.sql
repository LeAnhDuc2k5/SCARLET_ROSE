-- Recovered application DDL from deployed migration 20261202014324 (orders_inventory_v08).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create schema if not exists store_private;

revoke all on schema store_private from public;

grant usage on schema store_private to authenticated;

create table public.orders(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id),request_id uuid not null,recipient text not null,phone text not null,address text not null,note text not null default '',total bigint not null default 0 check(total>=0),status text not null default 'pending' check(status in ('pending','confirmed','packing','shipping','completed','cancelled')),created_at timestamptz not null default now(),unique(user_id,request_id));

create table public.order_items(id bigint generated always as identity primary key,order_id uuid not null references public.orders(id),variant_id bigint not null references public.product_variants(id),product_name text not null,size text not null,color text not null,quantity integer not null check(quantity>0),unit_price integer not null check(unit_price>=0));

create index orders_user_idx on public.orders(user_id);

create index order_items_order_idx on public.order_items(order_id);

create index order_items_variant_idx on public.order_items(variant_id);

alter table public.orders enable row level security;

alter table public.order_items enable row level security;

revoke all on public.orders,public.order_items from anon,authenticated;

grant select on public.orders,public.order_items to authenticated;

create policy order_read on public.orders for select to authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

create policy order_item_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id));

create function store_private.place_order(p_request uuid,p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); oid uuid; l record; v record; t bigint:=0;
begin
if u is null then raise exception 'Vui lòng đăng nhập'; end if;
if p_request is null or coalesce(length(trim(p_recipient)),0) not between 1 and 120 or coalesce(length(trim(p_address)),0) not between 5 and 500 or coalesce(p_phone,'') !~ '^[0-9+ ]{9,15}$' or coalesce(length(p_note),0)>500 then raise exception 'Thông tin giao hàng không hợp lệ'; end if;
if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Giỏ hàng không hợp lệ'; end if;
if jsonb_array_length(p_lines) not between 1 and 50 then raise exception 'Giỏ hàng không hợp lệ'; end if;
perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text||p_request::text,0));
select id into oid from public.orders where user_id=u and request_id=p_request;
if found then return oid; end if;
insert into public.orders(user_id,request_id,recipient,phone,address,note) values(u,p_request,trim(p_recipient),p_phone,trim(p_address),coalesce(p_note,'')) returning id into oid;
for l in select x.id,x.size,x.color,sum(x.qty)::bigint qty from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer) group by x.id,x.size,x.color order by x.id,x.size,x.color loop
if l.qty is null or l.qty not between 1 and 100 then raise exception 'Số lượng không hợp lệ'; end if;
select pv.id,pv.stock,p.name,p.price into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.product_id=l.id and pv.size=l.size and pv.color=l.color and p.active and p.category='Nữ' for update of pv,p;
if not found or v.stock<l.qty then raise exception 'Sản phẩm hết hàng hoặc không đủ tồn kho'; end if;
update public.product_variants set stock=stock-l.qty::integer where id=v.id;
insert into public.order_items(order_id,variant_id,product_name,size,color,quantity,unit_price) values(oid,v.id,v.name,l.size,l.color,l.qty::integer,v.price);
t:=t+v.price::bigint*l.qty;
end loop;
update public.orders set total=t where id=oid;
return oid;
end $$;

create function public.place_order(p_request uuid,p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb) returns uuid language sql security invoker set search_path='' as $$select store_private.place_order(p_request,p_recipient,p_phone,p_address,p_note,p_lines)$$;

create function store_private.set_order_status(p_order uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare old_status text; l record;
begin
if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Không có quyền'; end if;
select status into old_status from public.orders where id=p_order for update;
if not found then raise exception 'Không tìm thấy đơn'; end if;
if not coalesce((old_status='pending' and p_status in ('confirmed','cancelled')) or (old_status='confirmed' and p_status in ('packing','cancelled')) or (old_status='packing' and p_status in ('shipping','cancelled')) or (old_status='shipping' and p_status='completed'),false) then raise exception 'Trạng thái không hợp lệ'; end if;
if p_status='cancelled' then
for l in select variant_id,sum(quantity)::integer qty from public.order_items where order_id=p_order group by variant_id order by variant_id loop
update public.product_variants set stock=stock+l.qty where id=l.variant_id;
end loop;
end if;
update public.orders set status=p_status where id=p_order;
end $$;

create function public.set_order_status(p_order uuid,p_status text) returns void language sql security invoker set search_path='' as $$select store_private.set_order_status(p_order,p_status)$$;

revoke all on function store_private.place_order(uuid,text,text,text,text,jsonb),public.place_order(uuid,text,text,text,text,jsonb),store_private.set_order_status(uuid,text),public.set_order_status(uuid,text) from public,anon,authenticated;

grant execute on function store_private.place_order(uuid,text,text,text,text,jsonb),public.place_order(uuid,text,text,text,text,jsonb),store_private.set_order_status(uuid,text),public.set_order_status(uuid,text) to authenticated;
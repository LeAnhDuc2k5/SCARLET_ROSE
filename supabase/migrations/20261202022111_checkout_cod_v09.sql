-- Recovered application DDL from deployed migration 20261202022111 (checkout_cod_v09).
-- Production/import DML intentionally excluded. Do not replay applied history on production.
create function store_private.checkout_amounts(p_lines jsonb,p_coupon text) returns jsonb language plpgsql security definer set search_path='' as $$
declare l record; v record; c record; s record; t bigint:=0; d bigint:=0; f bigint:=0; code text:=upper(trim(coalesce(p_coupon,'')));
begin
if auth.uid() is null then raise exception 'Vui lòng đăng nhập'; end if;
if p_lines is null or jsonb_typeof(p_lines)<>'array' then raise exception 'Giỏ hàng không hợp lệ'; end if;
if jsonb_array_length(p_lines) not between 1 and 50 then raise exception 'Giỏ hàng không hợp lệ'; end if;
for l in select x.id,x.size,x.color,sum(x.qty)::bigint qty,min(x.qty) mn,count(x.qty) n,count(*) cnt from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer) group by x.id,x.size,x.color order by x.id,x.size,x.color loop
if l.qty is null or l.qty not between 1 and 100 or l.mn<1 or l.n<>l.cnt then raise exception 'Số lượng không hợp lệ'; end if;
select pv.stock,case when p.sale_price is not null and (p.sale_starts_at is null or p.sale_starts_at<=now()) and (p.sale_ends_at is null or p.sale_ends_at>now()) then p.sale_price else p.price end price into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.product_id=l.id and pv.size=l.size and pv.color=l.color and p.active and p.category='Nữ' for share of pv,p;
if not found or v.stock<l.qty then raise exception 'Không đủ tồn kho'; end if;
t:=t+v.price::bigint*l.qty;
end loop;
if code<>'' then
select * into c from public.coupons where coupons.code=checkout_amounts.code and active and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) for share;
if not found or t<c.min_subtotal then raise exception 'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu'; end if;
d:=case when c.kind='percent' then floor(t::numeric*c.amount/100)::bigint else c.amount end;
d:=least(t,d,coalesce(c.max_discount::bigint,t));
end if;
select shipping_fee,free_shipping_min into s from public.store_settings where id=1 for share;
if not found then raise exception 'Thiếu cấu hình vận chuyển'; end if;
f:=case when s.free_shipping_min>0 and t>=s.free_shipping_min then 0 else s.shipping_fee end;
return jsonb_build_object('subtotal',t,'discount',d,'shipping_fee',f,'total',t-d+f);
end $$;

create function public.quote_checkout(p_lines jsonb,p_coupon text default '') returns jsonb language sql security invoker set search_path='' as $$select store_private.checkout_amounts(p_lines,p_coupon)$$;

create function store_private.place_order_v09(p_request uuid,p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb,p_coupon text,p_expected_total bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); oid uuid; l record; v record; a jsonb;
begin
if u is null then raise exception 'Vui lòng đăng nhập'; end if;
if p_request is null or coalesce(length(trim(p_recipient)),0) not between 1 and 120 or coalesce(length(trim(p_address)),0) not between 5 and 500 or coalesce(p_phone,'') !~ '^[0-9+ ]{9,15}$' or coalesce(length(p_note),0)>500 then raise exception 'Thông tin giao hàng không hợp lệ'; end if;
perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text||p_request::text,0));
select id into oid from public.orders where user_id=u and request_id=p_request;
if found then return oid; end if;
-- Acquire exclusive locks in stable order before quoting to avoid lock upgrades.
perform pv.id from public.product_variants pv join public.products p on p.id=pv.product_id where pv.product_id in (select x.id from jsonb_to_recordset(p_lines) x(id integer)) order by p.id,pv.id for update of p,pv;
a:=store_private.checkout_amounts(p_lines,p_coupon);
if p_expected_total is distinct from (a->>'total')::bigint then raise exception 'Tổng tiền thay đổi, vui lòng tính lại'; end if;
insert into public.orders(user_id,request_id,recipient,phone,address,note,subtotal,discount,shipping_fee,total,coupon_code) values(u,p_request,trim(p_recipient),p_phone,trim(p_address),coalesce(p_note,''),(a->>'subtotal')::bigint,(a->>'discount')::bigint,(a->>'shipping_fee')::bigint,(a->>'total')::bigint,nullif(upper(trim(coalesce(p_coupon,''))),'')) returning id into oid;
for l in select x.id,x.size,x.color,sum(x.qty)::integer qty from jsonb_to_recordset(p_lines) x(id integer,size text,color text,qty integer) group by x.id,x.size,x.color order by x.id,x.size,x.color loop
select pv.id,p.name,case when p.sale_price is not null and (p.sale_starts_at is null or p.sale_starts_at<=now()) and (p.sale_ends_at is null or p.sale_ends_at>now()) then p.sale_price else p.price end price into v from public.product_variants pv join public.products p on p.id=pv.product_id where pv.product_id=l.id and pv.size=l.size and pv.color=l.color;
update public.product_variants set stock=stock-l.qty where id=v.id;
insert into public.order_items(order_id,variant_id,product_name,size,color,quantity,unit_price) values(oid,v.id,v.name,l.size,l.color,l.qty,v.price);
end loop;
return oid;
end $$;

create function public.place_order_v09(p_request uuid,p_recipient text,p_phone text,p_address text,p_note text,p_lines jsonb,p_coupon text,p_expected_total bigint) returns uuid language sql security invoker set search_path='' as $$select store_private.place_order_v09(p_request,p_recipient,p_phone,p_address,p_note,p_lines,p_coupon,p_expected_total)$$;

create function store_private.update_cod_order(p_order uuid,p_tracking text,p_paid boolean) returns void language plpgsql security definer set search_path='' as $$
declare st text;
begin
if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Không có quyền'; end if;
select status into st from public.orders where id=p_order for update;
if not found or st='cancelled' or length(coalesce(p_tracking,''))>120 or p_paid is null then raise exception 'Đơn hàng hoặc dữ liệu không hợp lệ'; end if;
if p_paid and st<>'completed' then raise exception 'Chỉ xác nhận đã thu COD khi đơn hoàn thành'; end if;
update public.orders set tracking_code=trim(coalesce(p_tracking,'')),payment_status=case when p_paid then 'paid' else 'unpaid' end where id=p_order;
end $$;

create function public.update_cod_order(p_order uuid,p_tracking text,p_paid boolean) returns void language sql security invoker set search_path='' as $$select store_private.update_cod_order(p_order,p_tracking,p_paid)$$;

revoke all on function public.place_order(uuid,text,text,text,text,jsonb),store_private.place_order(uuid,text,text,text,text,jsonb) from public,anon,authenticated;

revoke all on function store_private.checkout_amounts(jsonb,text),public.quote_checkout(jsonb,text),store_private.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint),public.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint),store_private.update_cod_order(uuid,text,boolean),public.update_cod_order(uuid,text,boolean) from public,anon,authenticated;

grant execute on function store_private.checkout_amounts(jsonb,text),public.quote_checkout(jsonb,text),store_private.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint),public.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint),store_private.update_cod_order(uuid,text,boolean),public.update_cod_order(uuid,text,boolean) to authenticated;

alter table public.orders validate constraint orders_amounts_valid;
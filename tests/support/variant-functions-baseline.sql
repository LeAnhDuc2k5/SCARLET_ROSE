CREATE OR REPLACE FUNCTION public.save_admin_product(p_product jsonb, p_id bigint DEFAULT NULL::bigint, p_sizes text[] DEFAULT ARRAY['S'::text, 'M'::text, 'L'::text, 'XL'::text, 'XXL'::text])
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_id bigint;
  v_name text := btrim(p_product->>'name');
  v_price numeric := (p_product->>'price')::numeric;
  v_sale numeric := (p_product->>'sale_price')::numeric;
  v_start timestamptz := (p_product->>'sale_starts_at')::timestamptz;
  v_end timestamptz := (p_product->>'sale_ends_at')::timestamptz;
  v_images text[];
  v_colors text[];
  v_videos text[];
  v_names jsonb := coalesce(p_product->'color_names', '{}'::jsonb);
begin
  if auth.uid() is null or not exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin') then
    raise exception 'Bạn không có quyền quản trị.' using errcode = '42501';
  end if;
  select array_agg(value order by ord) into v_images from jsonb_array_elements_text(p_product->'images') with ordinality as x(value, ord);
  select array_agg(value order by ord) into v_colors from jsonb_array_elements_text(p_product->'colors') with ordinality as x(value, ord);
  select coalesce(array_agg(value order by ord), '{}'::text[]) into v_videos from jsonb_array_elements_text(coalesce(p_product->'video_urls', '[]'::jsonb)) with ordinality as x(value, ord);
  if v_name is null or length(v_name) not between 1 and 200 or v_price is null or v_price <> trunc(v_price) or v_price < 0 or v_price > 2147483647 then
    raise exception 'Tên hoặc giá sản phẩm không hợp lệ.';
  end if;
  if coalesce(cardinality(v_images), 0) not between 2 and 20 or exists(select 1 from unnest(v_images) u where u is null or u !~* '^https://[^/[:space:]@]+/[^[:space:]]*$') then
    raise exception 'Cần từ 2 đến 20 ảnh HTTPS hợp lệ.';
  end if;
  if coalesce(cardinality(v_colors), 0) not between 1 and 20 or exists(select 1 from unnest(v_colors) u where u is null or u !~* '^#[0-9a-f]{6}$') or cardinality(v_colors) <> (select count(distinct c) from unnest(v_colors) c) then
    raise exception 'Vui lòng chọn màu hợp lệ, không trùng nhau.';
  end if;
  if not public.valid_product_media(v_videos, v_names) or exists(select 1 from unnest(v_colors) c where not (v_names ? c)) then
    raise exception 'Mỗi màu cần có tên. Chỉ chấp nhận tối đa 3 video MP4 hoặc WebM qua HTTPS.';
  end if;
  if v_sale is not null and (v_sale <> trunc(v_sale) or v_sale < 0 or v_sale >= v_price) then raise exception 'Giá khuyến mãi phải nhỏ hơn giá gốc.'; end if;
  if v_sale is null and (v_start is not null or v_end is not null) then raise exception 'Cần giá khuyến mãi trước khi đặt lịch.'; end if;
  if v_start is not null and v_end is not null and v_start >= v_end then raise exception 'Ngày kết thúc phải sau ngày bắt đầu.'; end if;
  if coalesce(cardinality(p_sizes), 0) not between 1 and 20 or array_position(p_sizes, null) is not null then raise exception 'Cần ít nhất một kích cỡ.'; end if;
  if p_id is not null then
    select id into v_id from public.products where id = p_id and category = 'Nữ' for update;
    if v_id is null then raise exception 'Không tìm thấy sản phẩm hoặc không có quyền chỉnh sửa.'; end if;
    if exists(select 1 from public.product_variants v where v.product_id = v_id and (not (v.color = any(v_colors)) or not (v.size = any(p_sizes)))) then
      raise exception 'Không thể bỏ màu hoặc size đang có biến thể.';
    end if;
  end if;
  if exists(select 1 from unnest(p_sizes) s where s not in ('S','M','L','XL','XXL') and not exists(select 1 from public.product_variants v where v.product_id = v_id and v.size = s)) then raise exception 'Kích cỡ không hợp lệ.'; end if;
  if p_id is null then
    insert into public.products(name, price, category, images, colors, color_names, video_urls, sku, description, subcategory_slug, sale_price, sale_starts_at, sale_ends_at, active)
    values(v_name, v_price::integer, 'Nữ', v_images, v_colors, v_names, v_videos, nullif(btrim(p_product->>'sku'), ''), coalesce(p_product->>'description', ''), nullif(p_product->>'subcategory_slug', ''), v_sale::integer, v_start, v_end, coalesce((p_product->>'active')::boolean, false)) returning id into v_id;
  else
    update public.products set name = v_name, price = v_price::integer, images = v_images, colors = v_colors, color_names = v_names, video_urls = v_videos,
      sku = nullif(btrim(p_product->>'sku'), ''), description = coalesce(p_product->>'description', ''), subcategory_slug = nullif(p_product->>'subcategory_slug', ''),
      sale_price = v_sale::integer, sale_starts_at = v_start, sale_ends_at = v_end, active = coalesce((p_product->>'active')::boolean, false)
    where id = v_id;
    if not found then raise exception 'Không thể cập nhật sản phẩm.'; end if;
  end if;
  insert into public.product_variants(product_id, size, color, stock)
    select v_id, s, c, 0 from (select distinct unnest(p_sizes) as s) sizes cross join unnest(v_colors) c
    where not exists(select 1 from public.product_variants v where v.product_id = v_id and v.size = s and v.color = c)
    on conflict do nothing;
  return v_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION store_private.checkout_amounts(p_lines jsonb, p_coupon text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l record; v record; c record; s record; t bigint:=0; d bigint:=0; f bigint:=0; coupon_input text:=upper(trim(coalesce(p_coupon,'')));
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
if coupon_input<>'' then
select * into c from public.coupons where coupons.code=coupon_input and active and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()) for share;
if not found or t<c.min_subtotal then raise exception 'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu'; end if;
d:=case when c.kind='percent' then floor(t::numeric*c.amount/100)::bigint else c.amount end;
d:=least(t,d,coalesce(c.max_discount::bigint,t));
end if;
select shipping_fee,free_shipping_min into s from public.store_settings where id=1 for share;
if not found then raise exception 'Thiếu cấu hình vận chuyển'; end if;
f:=case when s.free_shipping_min>0 and t>=s.free_shipping_min then 0 else s.shipping_fee end;
return jsonb_build_object('subtotal',t,'discount',d,'shipping_fee',f,'total',t-d+f);
end $function$
;
CREATE OR REPLACE FUNCTION public.place_order_v09(p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb, p_coupon text, p_expected_total bigint)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$select store_private.place_order_v09(p_request,p_recipient,p_phone,p_address,p_note,p_lines,p_coupon,p_expected_total)$function$
;
CREATE OR REPLACE FUNCTION public.quote_checkout(p_lines jsonb, p_coupon text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  perform community_private.validate_coupon(p_coupon);
  return store_private.checkout_amounts(p_lines,p_coupon);
end;
$function$
;
CREATE OR REPLACE FUNCTION store_private.place_order_v09(p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb, p_coupon text, p_expected_total bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;
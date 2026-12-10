CREATE OR REPLACE FUNCTION store_private.set_order_status(p_order uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$
;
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
  update public.products set made_to_order = coalesce((p_product->>'made_to_order')::boolean, made_to_order) where id = v_id;
  insert into public.product_variants(product_id, size, color, stock)
    select v_id, s, c, 0 from (select distinct unnest(p_sizes) as s) sizes cross join unnest(v_colors) c
    where not exists(select 1 from public.product_variants v where v.product_id = v_id and v.size = s and v.color = c)
    on conflict do nothing;
  return v_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION store_private.update_cod_order(p_order uuid, p_tracking text, p_paid boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare st text;
begin
if auth.uid() is null or not exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') then raise exception 'Không có quyền'; end if;
select status into st from public.orders where id=p_order for update;
if not found or st='cancelled' or length(coalesce(p_tracking,''))>120 or p_paid is null then raise exception 'Đơn hàng hoặc dữ liệu không hợp lệ'; end if;
if p_paid and st<>'completed' then raise exception 'Chỉ xác nhận đã thu COD khi đơn hoàn thành'; end if;
update public.orders set tracking_code=trim(coalesce(p_tracking,'')),payment_status=case when p_paid then 'paid' else 'unpaid' end where id=p_order;
end $function$
;
CREATE OR REPLACE FUNCTION public.save_variant_details(p_variant bigint, p_values jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') then raise exception 'Bạn không có quyền quản trị.' using errcode = '42501'; end if;
  -- Never update stock here: stock updates retain their existing audit trail and concurrency behavior.
  update public.product_variants set sku = btrim(p_values->>'sku'), price = (p_values->>'price')::integer,
    sale_price = (p_values->>'sale_price')::integer, sale_starts_at = (p_values->>'sale_starts_at')::timestamptz,
    sale_ends_at = (p_values->>'sale_ends_at')::timestamptz,
    images = case when p_values->'images' is null or p_values->'images' = 'null'::jsonb then null else array(select jsonb_array_elements_text(p_values->'images')) end
  where id = p_variant;
  if not found then raise exception 'Không tìm thấy biến thể hoặc không có quyền chỉnh sửa.'; end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.save_store_policies(p_policies jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') then raise exception 'Bạn không có quyền quản trị.' using errcode = '42501'; end if;
  if not public.valid_commerce_policies(p_policies) then raise exception 'Chính sách đã xác nhận cần đầy đủ điều kiện thực tế.'; end if;
  update public.store_settings set commerce_policies = p_policies where id = 1;
  if not found then raise exception 'Thiếu cấu hình cửa hàng.'; end if;
end $function$
;
create policy "scarlet_admin_media_insert" on "storage"."objects" as PERMISSIVE for INSERT to "authenticated" with check (((bucket_id = 'store-media'::text) AND (EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))));
create policy "admin_products_insert" on "public"."products" as PERMISSIVE for INSERT to "authenticated" with check (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text)));
create policy "admin_products_read" on "public"."products" as PERMISSIVE for SELECT to "authenticated" using (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text)));
create policy "admin_products_update" on "public"."products" as PERMISSIVE for UPDATE to "authenticated" using (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text))) with check (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text)));
create policy "catalog_products_read" on "public"."products" as PERMISSIVE for SELECT to "anon","authenticated" using ((active AND (category = 'Nữ'::text)));
create policy "catalog_categories_read" on "public"."categories" as PERMISSIVE for SELECT to "anon","authenticated" using ((name = 'Nữ'::text));
create policy "admin_variants_insert" on "public"."product_variants" as PERMISSIVE for INSERT to "authenticated" with check (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text) AND (product_variants.color = ANY (p.colors)))))));
create policy "admin_variants_read" on "public"."product_variants" as PERMISSIVE for SELECT to "authenticated" using (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text))))));
create policy "admin_variants_update" on "public"."product_variants" as PERMISSIVE for UPDATE to "authenticated" using (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text)))))) with check (((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text) AND (product_variants.color = ANY (p.colors)))))));
create policy "catalog_variants_read" on "public"."product_variants" as PERMISSIVE for SELECT to "anon","authenticated" using ((EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_variants.product_id) AND p.active AND (p.category = 'Nữ'::text)))));
create policy "admin_profiles_read" on "public"."profiles" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "owner_access" on "public"."profiles" as PERMISSIVE for ALL to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "owner_access" on "public"."addresses" as PERMISSIVE for ALL to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "owner_access" on "public"."customer_state" as PERMISSIVE for ALL to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id)) with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "order_item_read" on "public"."order_items" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM orders o
  WHERE (o.id = order_items.order_id))));
create policy "own_role" on "public"."user_roles" as PERMISSIVE for SELECT to "authenticated" using ((( SELECT auth.uid() AS uid) = user_id));
create policy "admin_stock_history_read" on "public"."stock_history" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_insert" on "public"."women_categories" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_read" on "public"."women_categories" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_update" on "public"."women_categories" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))) with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "public_read" on "public"."women_categories" as PERMISSIVE for SELECT to "anon","authenticated" using (active);
create policy "admin_insert" on "public"."store_content" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_read" on "public"."store_content" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_update" on "public"."store_content" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))) with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "public_read" on "public"."store_content" as PERMISSIVE for SELECT to "anon","authenticated" using (active);
create policy "admin_coupon_insert" on "public"."coupons" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_coupon_read" on "public"."coupons" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_coupon_update" on "public"."coupons" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))) with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "order_read" on "public"."orders" as PERMISSIVE for SELECT to "authenticated" using (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))));
create policy "community_admin_read" on "public"."community_subscribers" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "community_admin_update" on "public"."community_subscribers" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))) with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_insert" on "public"."store_settings" as PERMISSIVE for INSERT to "authenticated" with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_read" on "public"."store_settings" as PERMISSIVE for SELECT to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "admin_update" on "public"."store_settings" as PERMISSIVE for UPDATE to "authenticated" using ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text))))) with check ((EXISTS ( SELECT 1
   FROM user_roles r
  WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))));
create policy "public_read" on "public"."store_settings" as PERMISSIVE for SELECT to "anon","authenticated" using (true);
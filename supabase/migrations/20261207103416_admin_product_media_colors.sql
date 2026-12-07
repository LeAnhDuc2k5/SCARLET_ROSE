-- Additive update: existing prices, stock, roles, shipping and coupons are preserved.
begin;

alter table public.products add column if not exists video_urls text[] not null default '{}';
alter table public.products add column if not exists color_names jsonb not null default '{}';

create or replace function public.valid_product_media(p_videos text[], p_names jsonb)
returns boolean language sql immutable security invoker set search_path = '' as $$
  select p_videos is not null and p_names is not null
    and cardinality(p_videos) <= 3
    and not exists (select 1 from unnest(p_videos) u where u is null or u !~* '^https://[^/[:space:]@]+/[^[:space:]]*\.(mp4|webm)(\?[^[:space:]]*)?(#[^[:space:]]*)?$')
    and case when jsonb_typeof(p_names) = 'object' then
      (select count(*) <= 20 and coalesce(bool_and(key ~* '^#[0-9a-f]{6}$' and jsonb_typeof(value) = 'string' and length(btrim(value #>> '{}')) between 1 and 40), true) from jsonb_each(p_names))
    else false end;
$$;
revoke all on function public.valid_product_media(text[], jsonb) from public;
grant execute on function public.valid_product_media(text[], jsonb) to authenticated;

alter table public.products drop constraint if exists products_media_valid;
alter table public.products add constraint products_media_valid check (public.valid_product_media(video_urls, color_names));

-- Keeps the existing bucket's visibility and Storage RLS policies unchanged.
update storage.buckets
set file_size_limit = greatest(coalesce(file_size_limit, 0), 52428800),
    allowed_mime_types = array(select distinct unnest(coalesce(allowed_mime_types, '{}'::text[]) || array['image/jpeg','image/png','image/webp','video/mp4','video/webm']))
where id = 'store-media';

-- Product and variant creation happen in a single transaction, with the caller's RLS.
create or replace function public.save_admin_product(p_product jsonb, p_id bigint default null, p_sizes text[] default array['S','M','L','XL','XXL'])
returns bigint language plpgsql security invoker set search_path = '' as $$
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
$$;
revoke all on function public.save_admin_product(jsonb, bigint, text[]) from public, anon;
grant execute on function public.save_admin_product(jsonb, bigint, text[]) to authenticated;
notify pgrst, 'reload schema';
commit;

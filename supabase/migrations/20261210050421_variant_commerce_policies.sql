-- Additive variant metadata and confirmed merchant policies. Existing stock, prices and orders are retained.
begin;
alter table public.product_variants
  add column sku text,
  add column price integer,
  add column sale_price integer,
  add column sale_starts_at timestamptz,
  add column sale_ends_at timestamptz,
  add column images text[];
update public.product_variants set sku = 'SRV-' || id::text;
alter table public.product_variants alter column sku set not null;
create unique index product_variants_sku_unique on public.product_variants (lower(sku));
alter table public.product_variants
  add constraint variant_sku_valid check(length(sku) between 1 and 80 and sku !~ '[[:space:]]'),
  add constraint variant_price_valid check(price is null or price >= 0),
  add constraint variant_sale_valid check(sale_price is null or (price is not null and sale_price >= 0 and sale_price < price)),
  add constraint variant_sale_dates check((sale_price is not null or (sale_starts_at is null and sale_ends_at is null)) and (sale_starts_at is null or sale_ends_at is null or sale_starts_at < sale_ends_at));
create function public.valid_variant_images(value text[]) returns boolean language sql immutable set search_path = '' as $$
  select value is null or (cardinality(value) between 1 and 20 and not exists(select 1 from unnest(value) x where x is null or x !~* '^https://[^/[:space:]@]+/[^[:space:]]*$'))
$$;
alter table public.product_variants add constraint variant_images_valid check(public.valid_variant_images(images));
create function public.assign_variant_sku() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.sku is null or btrim(new.sku) = '' then new.sku := 'SRV-' || new.id::text; end if;
  return new;
end $$;
create trigger assign_variant_sku before insert on public.product_variants for each row execute function public.assign_variant_sku();
alter table public.products add column made_to_order boolean not null default false;
alter table public.store_settings add column commerce_policies jsonb not null default '{}'::jsonb;
alter table public.order_items add column variant_sku text;
create function store_private.snapshot_variant_sku() returns trigger language plpgsql set search_path = '' as $$
begin
  select sku into new.variant_sku from public.product_variants where id = new.variant_id;
  return new;
end $$;
create trigger snapshot_variant_sku before insert on public.order_items for each row execute function store_private.snapshot_variant_sku();

-- Mirrors server-side catalog pricing: null variant price inherits the entire product price/sale schedule.
create function store_private.variant_effective_price(p public.products, v public.product_variants) returns integer language sql stable set search_path = '' as $$
select case when v.price is null then
  case when p.sale_price is not null and (p.sale_starts_at is null or p.sale_starts_at <= now()) and (p.sale_ends_at is null or p.sale_ends_at > now()) then p.sale_price else p.price end
else case when v.sale_price is not null and (v.sale_starts_at is null or v.sale_starts_at <= now()) and (v.sale_ends_at is null or v.sale_ends_at > now()) then v.sale_price else v.price end end
$$;
revoke all on function store_private.variant_effective_price(public.products,public.product_variants) from public, anon, authenticated;

create function public.save_variant_details(p_variant bigint, p_values jsonb) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') then raise exception 'Bạn không có quyền quản trị.' using errcode = '42501'; end if;
  -- Never update stock here: stock updates retain their existing audit trail and concurrency behavior.
  update public.product_variants set sku = btrim(p_values->>'sku'), price = (p_values->>'price')::integer,
    sale_price = (p_values->>'sale_price')::integer, sale_starts_at = (p_values->>'sale_starts_at')::timestamptz,
    sale_ends_at = (p_values->>'sale_ends_at')::timestamptz,
    images = case when p_values->'images' is null or p_values->'images' = 'null'::jsonb then null else array(select jsonb_array_elements_text(p_values->'images')) end
  where id = p_variant;
  if not found then raise exception 'Không tìm thấy biến thể hoặc không có quyền chỉnh sửa.'; end if;
end $$;
revoke all on function public.save_variant_details(bigint,jsonb) from public, anon;
grant execute on function public.save_variant_details(bigint,jsonb) to authenticated;

create function public.valid_commerce_policies(value jsonb) returns boolean language plpgsql immutable set search_path = '' as $$
declare k text; kind text; p jsonb; n text; a numeric;
begin
  if jsonb_typeof(value) <> 'object' or exists(select 1 from jsonb_object_keys(value) x where x not in ('standard','made_to_order')) then return false; end if;
  foreach k in array array['standard','made_to_order'] loop
    if value ? k and jsonb_typeof(value->k) <> 'object' then return false; end if;
    foreach kind in array array['shipping','returns'] loop
      p := value->k->kind;
      if p is null then continue; end if;
      if jsonb_typeof(p) <> 'object' then return false; end if;
      if not coalesce((p->>'confirmed')::boolean, false) then continue; end if;
      if jsonb_typeof(p->'countries') is distinct from 'array' or jsonb_array_length(p->'countries') not between 1 and 50 or exists(select 1 from jsonb_array_elements_text(p->'countries') x where x is null or x !~ '^[A-Z]{2}$') then return false; end if;
      if length(btrim(coalesce(p->>'description',''))) not between 1 and 5000 then return false; end if;
      if kind = 'shipping' then
        foreach n in array array['handling_days','transit_days'] loop
          if jsonb_typeof(p->n) is distinct from 'array' or jsonb_array_length(p->n) not between 1 and 7 or exists(select 1 from jsonb_array_elements_text(p->n) x where x is null or x not in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')) then return false; end if;
        end loop;
        foreach n in array array['handling_min','handling_max','transit_min','transit_max'] loop
          if jsonb_typeof(p->n) is distinct from 'number' then return false; end if;
          a := (p->>n)::numeric; if a <> trunc(a) or a < 0 or a > 3650 then return false; end if;
        end loop;
        if (p->>'handling_min')::numeric > (p->>'handling_max')::numeric or (p->>'transit_min')::numeric > (p->>'transit_max')::numeric then return false; end if;
      else
        if coalesce(p->>'category','') not in ('finite','unlimited','not_permitted') then return false; end if;
        if p->>'category' <> 'not_permitted' then
          if p->>'category' = 'finite' then
            if jsonb_typeof(p->'days') is distinct from 'number' then return false; end if;
            a := (p->>'days')::numeric; if a <> trunc(a) or a < 1 or a > 3650 then return false; end if;
          end if;
          if coalesce(p->>'method','') not in ('mail','store') or coalesce(p->>'fees','') not in ('free','fixed','customer') then return false; end if;
          if p->>'fees' = 'fixed' then
            if jsonb_typeof(p->'fee') is distinct from 'number' then return false; end if;
            a := (p->>'fee')::numeric; if a <> trunc(a) or a < 0 or a > 2147483647 then return false; end if;
          end if;
        end if;
      end if;
    end loop;
  end loop;
  return true;
exception when others then return false;
end $$;
alter table public.store_settings add constraint commerce_policies_valid check(public.valid_commerce_policies(commerce_policies));
create function public.save_store_policies(p_policies jsonb) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') then raise exception 'Bạn không có quyền quản trị.' using errcode = '42501'; end if;
  if not public.valid_commerce_policies(p_policies) then raise exception 'Chính sách đã xác nhận cần đầy đủ điều kiện thực tế.'; end if;
  update public.store_settings set commerce_policies = p_policies where id = 1;
  if not found then raise exception 'Thiếu cấu hình cửa hàng.'; end if;
end $$;
revoke all on function public.save_store_policies(jsonb) from public, anon;
grant execute on function public.save_store_policies(jsonb) to authenticated;

-- Guarded, minimal replacements preserve existing locks, coupon validation, idempotency, ACL and security mode.
do $patch$
declare f text; target regprocedure; needle text := 'case when p.sale_price is not null and (p.sale_starts_at is null or p.sale_starts_at<=now()) and (p.sale_ends_at is null or p.sale_ends_at>now()) then p.sale_price else p.price end';
begin
  foreach target in array array['store_private.checkout_amounts(jsonb,text)'::regprocedure, 'store_private.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint)'::regprocedure] loop
    f := pg_get_functiondef(target);
    if position(needle in f) = 0 then raise exception 'Unexpected checkout definition: %', target; end if;
    execute replace(f, needle, 'store_private.variant_effective_price(p,pv)');
  end loop;
  f := pg_get_functiondef('public.save_admin_product(jsonb,bigint,text[])'::regprocedure);
  needle := '  insert into public.product_variants(product_id, size, color, stock)';
  if position(needle in f) = 0 then raise exception 'Unexpected Admin product definition'; end if;
  execute replace(f, needle, '  update public.products set made_to_order = coalesce((p_product->>''made_to_order'')::boolean, made_to_order) where id = v_id;' || chr(10) || needle);
end $patch$;
-- No fee, return period or country is seeded. Existing RLS and table-wide grants remain in force.
notify pgrst, 'reload schema';
commit;

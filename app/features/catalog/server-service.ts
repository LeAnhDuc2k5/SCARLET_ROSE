import { cache } from 'react';
import { fetchSupabasePublic, getSupabaseServerConfig } from '../../lib/supabase-server';
import { salePrice } from './variants';
import { Product } from './types';

export const getCatalog = cache(async function getCatalog(): Promise<Product[]> {
  const { url, key } = getSupabaseServerConfig();
  const endpoint = new URL('/rest/v1/products', url);
  const baseFields = 'id,name,price,category,images,colors,sku,description,subcategory_slug,sale_price,sale_starts_at,sale_ends_at,variants:product_variants(size,color,stock)';
  endpoint.searchParams.set('select', baseFields.replace('size,color,stock', 'id,sku,size,color,stock,price,sale_price,sale_starts_at,sale_ends_at,images') + ',video_urls,color_names,made_to_order');
  endpoint.searchParams.set('active', 'eq.true');
  endpoint.searchParams.set('category', 'eq.Nữ');
  endpoint.searchParams.set('order', 'id.asc');
  let response = await fetchSupabasePublic(endpoint, key);
  if (response.status === 400) {
    const error = await response.clone().json().catch(() => ({}));
    if (error.code === '42703' && /video_urls|color_names|made_to_order|sku|price|images/.test(error.message || '')) {
      endpoint.searchParams.set('select', baseFields);
      response = await fetchSupabasePublic(endpoint, key);
    }
  }
  if (!response.ok)
    throw new Error(`Catalog HTTP ${response.status}`);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows))
    throw new Error('Invalid catalog response');
  const now = Date.now();
  return rows.map((p: Product & {
    sale_price: number | null;
    sale_starts_at: string | null;
    sale_ends_at: string | null;
  }) => {
    const price = salePrice(p.price, p.sale_price, p.sale_starts_at, p.sale_ends_at, now);
    return { ...p, original_price: p.price, price, variants: p.variants?.map(v => ({ ...v,
      original_price: v.price ?? p.price,
      price: v.price == null ? price : salePrice(v.price, v.sale_price, v.sale_starts_at, v.sale_ends_at, now),
    })) };
  });
});

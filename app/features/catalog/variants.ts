import type { Product, ProductVariant } from './types';

export type VariantQuery = Record<string, string | string[] | undefined>;
export function selectedVariant(product: Product | undefined, query: VariantQuery): ProductVariant | undefined {
  if (!product) return;
  const one = (key: string) => typeof query[key] === 'string' ? query[key] as string : '';
  return product.variants?.find(v => product.colors.includes(v.color) && (one('variant') ? v.sku === one('variant') : Boolean(one('color') && one('size')) && v.color === one('color') && v.size === one('size')));
}
export function variantUrl(product: Product, variant: ProductVariant): string {
  const query = variant.sku ? new URLSearchParams({ variant: variant.sku }) : new URLSearchParams({ color: variant.color, size: variant.size });
  return '/sanpham/' + product.id + '?' + query.toString();
}
/** Catalog prices are evaluated on the server once per request, never trusted at checkout. */
export function variantProduct(product: Product, size: string, color: string): Product {
  const variant = product.variants?.find(v => v.size === size && v.color === color);
  if (!variant) return product;
  return { ...product, price: variant.price ?? product.price,
    original_price: variant.price != null ? (variant.original_price ?? variant.price) : product.original_price,
    images: variant.images?.length ? variant.images : product.images };
}
export function salePrice(price: number, sale: number | null | undefined, start?: string | null, end?: string | null, now = Date.now()): number {
  return sale != null && sale >= 0 && sale < price && (!start || Date.parse(start) <= now) && (!end || Date.parse(end) > now) ? sale : price;
}

import { selectedVariant, variantProduct, type VariantQuery } from '../features/catalog/variants';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalog } from '../features/catalog/server-service';
import { getCMS } from '../features/cms/server-service';
import { isAllowedRoutePattern, isKnownRoute } from '../features/storefront/routes';
import Store from '../features/storefront/store';
import { siteOrigin } from '../lib/site';
import { isPrivatePage, pageSchema, publicMetadata } from '../features/seo/seo';
import { StructuredData } from '../features/seo/structured-data';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug?: string[] }>; searchParams: Promise<VariantQuery> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const path = '/' + ((await params).slug || []).join('/');
  if (isPrivatePage(path) || !isAllowedRoutePattern(path)) return { robots: { index: false, follow: false } };
  const [products, cms] = await Promise.all([getCatalog(), getCMS()]);
  const query = await searchParams;
  const selected = products.map(p => { const v = path === '/sanpham/' + p.id ? selectedVariant(p, query) : undefined; return v ? variantProduct(p, v.size, v.color) : p; });
  return publicMetadata(path, selected, cms, siteOrigin());
}

export default async function Page({ params }: Props) {
  const path = '/' + ((await params).slug || []).join('/');
  if (!isAllowedRoutePattern(path)) notFound();
  const [products, cms] = await Promise.all([getCatalog(), getCMS()]);
  if (!isKnownRoute(path, products, cms)) notFound();
  const origin = siteOrigin();
  const schema = origin ? pageSchema(path, products, cms, origin) : undefined;
  return <>{schema && <StructuredData data={schema} />}<Store products={products} cms={cms} /></>;
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalog } from '../features/catalog/server-service';
import { getCMS } from '../features/cms/server-service';
import { isAllowedRoutePattern, isKnownRoute } from '../features/storefront/routes';
import Store from '../features/storefront/store';
import { siteOrigin } from '../lib/site';
import { LEGAL_PAGES, isLegalPath } from '../features/legal/pages';

export const dynamic = 'force-dynamic';
type Props = {
  params: Promise<{
    slug?: string[];
  }>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = '/' + ((await params).slug || []).join('/');
  const origin = siteOrigin();
  const privatePage = /^\/(customer|admin|giohang|thanhtoan|donhang|yeuthich|timkiem|page)(\/|$)/.test(path);
  if (isLegalPath(path)) return {
    ...LEGAL_PAGES[path],
    ...(origin ? { alternates: { canonical: origin + path } } : { robots: { index: false, follow: false } }),
  };
  if (privatePage || !origin) return { robots: { index: false, follow: false } };
  if (path.startsWith('/sanpham/')) {
    const product = (await getCatalog()).find(product => path === '/sanpham/' + product.id);
    if (!product) return { robots: { index: false, follow: false } };
    return {
      title: product.name,
      description: product.description || product.name,
      alternates: { canonical: origin + path },
      openGraph: { title: product.name, images: [product.images[0]] },
    };
  }
  return { alternates: { canonical: origin + path } };
}
export default async function Page({ params }: Props) {
  const path = '/' + ((await params).slug || []).join('/');
  if (!isAllowedRoutePattern(path))
    notFound();
  const [products, cms] = await Promise.all([getCatalog(), getCMS()]);
  if (!isKnownRoute(path, products, cms))
    notFound();
  return <Store products={products} cms={cms} />;
}

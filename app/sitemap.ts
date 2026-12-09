import type { MetadataRoute } from 'next';
import { getCatalog } from './features/catalog/server-service';
import { getCMS } from './features/cms/server-service';
import { siteOrigin } from './lib/site';
import { LEGAL_PAGES } from './features/legal/pages';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin(); if (!origin)
    return []; const [products, cms] = await Promise.all([getCatalog(), getCMS()]); return ['', ...Object.keys(LEGAL_PAGES), '/danh-muc/nu', '/danh-muc/nu/sale', '/about', '/lookbook', '/lifestyle', '/lien-he', ...products.map(p => '/sanpham/' + p.id), ...cms.categories.map(c => '/danh-muc/nu/' + c.slug), ...cms.content.filter(c => c.kind !== 'banner').map(c => (c.kind === 'collection' ? '/lookbook/' : '/lifestyle/') + c.slug)].map(path => ({ url: origin + path }));
}

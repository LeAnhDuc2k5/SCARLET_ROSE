import type { MetadataRoute } from 'next';
import { getCatalog } from './features/catalog/server-service';
import { getCMS } from './features/cms/server-service';
import { sitemapPaths } from './features/seo/seo';
import { siteOrigin } from './lib/site';

// Rebuild from active public products on every request; no invented lastModified timestamp.
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  if (!origin) return [];
  const [products, cms] = await Promise.all([getCatalog(), getCMS()]);
  return sitemapPaths(products, cms).map(path => ({ url: origin + path }));
}

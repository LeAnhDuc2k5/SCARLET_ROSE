import { variantProduct, variantUrl } from '../catalog/variants';
import { offerPolicies, organizationPolicies } from '../policies/schema';
import { SHIPPING_PATH, RETURNS_PATH } from '../policies/policies';
import type { Metadata } from 'next';
import { PRODUCT_SIZES } from '../catalog/constants';
import { colorName } from '../catalog/colors';
import type { Product } from '../catalog/types';
import { STORE_CONTACT, articles, collections, policies } from '../cms/content';
import type { CMS } from '../cms/types';
import { HOME_TITLE, HOME_DESCRIPTION, SOCIAL_IMAGE } from './branding';
import { LEGAL_PAGES, isLegalPath } from '../legal/pages';
import { isAllowedRoutePattern, isKnownRoute } from '../storefront/routes';

export const BRAND = 'SCARLET ROSE';
export type JsonLdNode = Record<string, unknown>;
export type JsonLdDocument = { '@context': 'https://schema.org'; '@graph': JsonLdNode[] };

export function compactText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
}

export function absoluteImage(value: unknown, origin: string): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return;
  try {
    const url = new URL(value.trim(), origin);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return;
    url.hash = '';
    return url.href;
  } catch { return; }
}

export function productImages(product: Product, origin: string): string[] {
  return [...new Set(product.images.map(image => absoluteImage(image, origin)).filter((image): image is string => Boolean(image)))];
}

export function productAtPath(path: string, products: Product[]): Product | undefined {
  return products.find(product => path === '/sanpham/' + product.id);
}

export function isPrivatePage(path: string): boolean {
  return /^\/(customer|admin|giohang|thanhtoan|donhang|yeuthich|timkiem|page)(\/|$)/.test(path);
}

function categoryName(product: Product, cms: CMS) {
  return cms.categories.find(category => category.slug === product.subcategory_slug)?.name || product.category;
}

export function publicPageTitle(path: string, cms: CMS): string {
  if (isLegalPath(path)) return LEGAL_PAGES[path].title;
  const fixed: Record<string, string> = {
    '/': BRAND, '/danh-muc/nu': 'Thời trang nữ', '/danh-muc/nu/new': 'New Arrival',
    '/danh-muc/nu/sale': 'Ưu đãi đặc biệt', '/about': 'Về chúng tôi', '/lookbook': 'Bộ sưu tập',
    '/lifestyle': 'Lifestyle', '/lien-he': 'Liên hệ',
  };
  if (fixed[path]) return fixed[path];
  const category = cms.categories.find(item => path === '/danh-muc/nu/' + item.slug);
  if (category) return category.name;
  const policy = policies.find(item => path === '/about/' + item.slug);
  if (policy) return policy.title;
  const type = path.startsWith('/lookbook/') ? 'collection' : 'article';
  const content = cms.content.find(item => item.kind === type && path === (type === 'collection' ? '/lookbook/' : '/lifestyle/') + item.slug);
  if (content) return content.title;
  return [...collections, ...articles].find(item => path === '/lookbook/' + item.slug || path === '/lifestyle/' + item.slug)?.title || BRAND;
}

export function pageBreadcrumbs(path: string, products: Product[], cms: CMS, origin: string) {
  const items = [{ name: 'Trang chủ', url: origin + '/' }];
  const product = productAtPath(path, products);
  if (product || path.startsWith('/danh-muc/nu/')) items.push({ name: 'Thời trang nữ', url: origin + '/danh-muc/nu' });
  if (product) {
    const category = cms.categories.find(item => item.slug === product.subcategory_slug);
    if (category) items.push({ name: category.name, url: origin + '/danh-muc/nu/' + category.slug });
    items.push({ name: product.name, url: origin + '/sanpham/' + product.id });
  } else if (path !== '/') {
    if (path.startsWith('/about/')) items.push({ name: 'Về chúng tôi', url: origin + '/about' });
    if (path.startsWith('/lookbook/')) items.push({ name: 'Bộ sưu tập', url: origin + '/lookbook' });
    if (path.startsWith('/lifestyle/')) items.push({ name: 'Lifestyle', url: origin + '/lifestyle' });
    items.push({ name: publicPageTitle(path, cms), url: origin + path });
  }
  return items;
}

/** Match the purchasable size/color pairs, never infer stock from a price or photo. */
export function productAvailability(product: Product): string | undefined {
  if (!Array.isArray(product.variants)) return;
  const variants = product.variants.filter(variant => product.colors.includes(variant.color) && PRODUCT_SIZES.includes(variant.size));
  if (variants.some(variant => Number.isSafeInteger(variant.stock) && variant.stock > 0)) return 'https://schema.org/InStock';
  if (variants.every(variant => Number.isSafeInteger(variant.stock) && variant.stock >= 0)) return 'https://schema.org/OutOfStock';
}

function singleProductSchema(product: Product, cms: CMS, origin: string): JsonLdNode | undefined {
  const images = productImages(product, origin);
  // Required merchant data must be real. Missing/invalid fields are not replaced with invented values.
  if (!compactText(product.name) || !images.length || !Number.isSafeInteger(product.price) || product.price <= 0) return;
  const url = origin + '/sanpham/' + product.id;
  const availability = productAvailability(product);
  const offer: JsonLdNode = {
    '@type': 'Offer', '@id': url + '#offer', url, price: product.price, priceCurrency: 'VND',
    seller: { '@id': origin + '/#organization' }, ...(availability ? { availability } : {}),
    ...offerPolicies(product, cms, origin),
  };
  if (typeof product.original_price === 'number' && Number.isSafeInteger(product.original_price) && product.original_price > product.price) {
    offer.priceSpecification = {
      '@type': 'UnitPriceSpecification', price: product.original_price, priceCurrency: 'VND',
      priceType: 'https://schema.org/StrikethroughPrice',
    };
  }
  const description = compactText(product.description);
  const sku = compactText(product.sku);
  const colors = [...new Set(product.colors.filter(color => compactText(color)).map(color => {
    const name = colorName(color, product);
    return name === 'Màu tùy chỉnh' ? color : name;
  }))];
  const sizes = [...new Set((product.variants || []).filter(variant => product.colors.includes(variant.color) && PRODUCT_SIZES.includes(variant.size)).map(variant => variant.size))];
  return {
    '@type': 'Product', '@id': url + '#product', name: product.name, url, image: images,
    ...(description ? { description } : {}),
    ...(sku && !/\s/u.test(sku) ? { sku } : {}),
    brand: { '@type': 'Brand', name: BRAND }, category: categoryName(product, cms),
    ...(colors.length ? { color: colors.length === 1 ? colors[0] : colors } : {}),
    ...(sizes.length ? { size: sizes.length === 1 ? sizes[0] : sizes } : {}), offers: offer,
  };
}

export function productSchema(product: Product, cms: CMS, origin: string): JsonLdNode | undefined {
  const real = product.variants?.filter(v => v.sku && !/\s/u.test(v.sku) && v.sku.length <= 80 && product.colors.includes(v.color) && compactText(v.size) && Number.isSafeInteger(v.stock) && v.stock >= 0);
  // Do not silently drop malformed/missing SKU variants from an otherwise complete group.
  if (!real?.length || real.length !== product.variants?.length || new Set(real.map(v => v.sku!.toLowerCase())).size !== real.length) return singleProductSchema(product, cms, origin);
  const url = origin + '/sanpham/' + product.id;
  const variants = real.map(v => {
    const selected = variantProduct(product, v.size, v.color);
    const node = singleProductSchema(selected, cms, origin);
    if (!node) return;
    const variantAddress = origin + variantUrl(product, v);
    const name = colorName(v.color, product);
    return { ...node, '@id': variantAddress + '#product', url: variantAddress, sku: v.sku,
      name: product.name + ' · ' + (name === 'Màu tùy chỉnh' ? v.color : name) + ' · ' + v.size,
      color: name === 'Màu tùy chỉnh' ? v.color : name, size: v.size,
      isVariantOf: { '@id': url + '#product-group' },
      offers: { ...(node.offers as JsonLdNode), '@id': variantAddress + '#offer', url: variantAddress,
        availability: 'https://schema.org/' + (v.stock > 0 ? 'InStock' : 'OutOfStock') } };
  });
  if (variants.some(v => !v)) return;
  return { '@type': 'ProductGroup', '@id': url + '#product-group', productGroupID: 'SR-' + product.id,
    name: product.name, url, image: productImages(product, origin),
    ...(compactText(product.description) ? { description: compactText(product.description) } : {}),
    brand: { '@type': 'Brand', name: BRAND }, category: categoryName(product, cms),
    variesBy: ['https://schema.org/color', 'https://schema.org/size'], hasVariant: variants };
}

export function pageSchema(path: string, products: Product[], cms: CMS, origin: string): JsonLdDocument | undefined {
  if (isPrivatePage(path) || !isAllowedRoutePattern(path) || !isKnownRoute(path, products, cms)) return;
  const logo = absoluteImage(cms.settings.logo_url, origin) || origin + '/brand/scarlet-rose-logo.svg';
  const graph: JsonLdNode[] = [{
    '@type': 'Organization', '@id': origin + '/#organization', name: BRAND, url: origin + '/', logo,
    email: STORE_CONTACT.email, ...organizationPolicies(products, cms, origin),
    ...(compactText(cms.settings.hotline) ? { telephone: compactText(cms.settings.hotline) } : {}),
  }, {
    '@type': 'WebSite', '@id': origin + '/#website', name: BRAND, url: origin + '/',
    inLanguage: 'vi-VN', publisher: { '@id': origin + '/#organization' },
  }];
  const breadcrumbs = pageBreadcrumbs(path, products, cms, origin);
  if (breadcrumbs.length > 1) graph.push({
    '@type': 'BreadcrumbList', '@id': origin + path + '#breadcrumb',
    itemListElement: breadcrumbs.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url })),
  });
  const product = productAtPath(path, products);
  if (product) { const schema = productSchema(product, cms, origin); if (schema) graph.push(schema); }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Escape script delimiters even when product/CMS text contains HTML, quotes or unicode separators. */
export function serializeJsonLd(data: JsonLdDocument): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function publicMetadata(path: string, products: Product[], cms: CMS, origin?: string): Metadata {
  if (isPrivatePage(path) || !isAllowedRoutePattern(path) || !isKnownRoute(path, products, cms)) return { robots: { index: false, follow: false } };
  const product = productAtPath(path, products);
  const content = cms.content.find(item => path === (item.kind === 'collection' ? '/lookbook/' : '/lifestyle/') + item.slug);
  const article = articles.find(item => path === '/lifestyle/' + item.slug);
  const collection = collections.find(item => path === '/lookbook/' + item.slug);
  const category = cms.categories.find(item => path === '/danh-muc/nu/' + item.slug);
  const categoryDescriptions: Record<string, string> = {
    '/danh-muc/nu': 'Khám phá thời trang nữ cao cấp từ SCARLET ROSE. Thiết kế dành riêng cho phái đẹp, tôn vinh nét quý phái.',
    '/danh-muc/nu/new': 'Khám phá các thiết kế mới trong bộ sưu tập thời trang nữ của SCARLET ROSE.',
    '/danh-muc/nu/sale': 'Khám phá các thiết kế thời trang nữ đang có ưu đãi tại SCARLET ROSE.',
  };
  const categoryDescription = categoryDescriptions[path] || (category ? 'Khám phá bộ sưu tập ' + category.name + ' của SCARLET ROSE. Thiết kế dành riêng cho phái đẹp, tôn vinh nét quý phái.' : '');
  const description = path === '/' ? HOME_DESCRIPTION : compactText(product?.description || categoryDescription || (isLegalPath(path) ? LEGAL_PAGES[path].description : content?.body || article?.body || collection?.description || (path === '/about' ? cms.settings.about : ''))) || (product ? product.name : publicPageTitle(path, cms) + ' tại ' + BRAND + '.');
  const title = product?.name || publicPageTitle(path, cms);
  const socialTitle = path === '/' ? HOME_TITLE : title + ' | ' + BRAND;
  const metadata: Metadata = { title: path === '/' ? { absolute: HOME_TITLE } : title, description };
  if (!origin) return { ...metadata, robots: { index: false, follow: false } };
  const canonical = origin + (path === '/' ? '/' : path);
  const specificImages = product ? productImages(product, origin) : [absoluteImage(content?.image_url, origin)].filter((image): image is string => Boolean(image));
  // Product photos retain their actual URLs and proportions; never label them as 1200 × 630.
  // The local brand card is stable, public, and independent of CMS banner changes.
  const images = specificImages.length ? specificImages.slice(0, 1).map(url => ({ url, alt: title })) : [{ url: origin + SOCIAL_IMAGE.path, width: SOCIAL_IMAGE.width, height: SOCIAL_IMAGE.height, type: 'image/png', alt: SOCIAL_IMAGE.alt }];
  return {
    ...metadata, alternates: { canonical },
    robots: { index: true, follow: true, 'max-image-preview': 'large' },
    openGraph: { type: 'website', locale: 'vi_VN', siteName: BRAND, title: socialTitle, description, url: canonical, images },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: images.map(image => ({ url: image.url, alt: image.alt })) },
  };
}

export function sitemapPaths(products: Product[], cms: CMS): string[] {
  const paths = ['/', '/danh-muc/nu', '/danh-muc/nu/new', '/danh-muc/nu/sale', '/about', '/lookbook', '/lifestyle', '/lien-he', SHIPPING_PATH, RETURNS_PATH, ...Object.keys(LEGAL_PAGES),
    ...products.map(product => '/sanpham/' + product.id), ...cms.categories.map(category => '/danh-muc/nu/' + category.slug),
    ...(cms.content.some(item => item.kind === 'collection') ? cms.content.filter(item => item.kind === 'collection') : collections).map(item => '/lookbook/' + item.slug),
    ...(cms.content.some(item => item.kind === 'article') ? cms.content.filter(item => item.kind === 'article') : articles).map(item => '/lifestyle/' + item.slug)];
  return [...new Set(paths)].filter(path => isAllowedRoutePattern(path) && isKnownRoute(path, products, cms) && !isPrivatePage(path));
}

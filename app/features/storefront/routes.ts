import type { Product } from '../catalog/types';
import { LEGAL_PAGES } from '../legal/pages';
import { articles, collections } from '../cms/content';
import type { CMS } from '../cms/types';

const fixedRoutes = new Set([
  ...Object.keys(LEGAL_PAGES),
  '/', '/giohang', '/thanhtoan/giohang', '/thanhtoan', '/yeuthich', '/timkiem',
  '/customer/login', '/customer/register', '/customer/forgot', '/customer/reset',
  '/customer/account', '/customer/orders', '/page/order_find', '/danh-muc/nu',
  '/danh-muc/nu/new', '/danh-muc/nu/sale', '/lookbook', '/lifestyle', '/about', '/lien-he',
  '/about/huong-dan-mua-hang', '/about/chinh-sach-thanh-toan',
  '/about/chinh-sach-doi-tra', '/about/chinh-sach-giao-nhan',
]);

export const isAllowedRoutePattern = (path: string) => fixedRoutes.has(path) ||
  /^\/(sanpham|donhang|lookbook|lifestyle)\/[^/]+$/.test(path) ||
  /^\/danh-muc\/nu\/[^/]+$/.test(path);

export function isKnownRoute(path: string, products: Product[], cms: CMS) {
  if (fixedRoutes.has(path)) return true;
  const [group, slug, subcategory] = path.slice(1).split('/');
  if (group === 'sanpham') return products.some(product => String(product.id) === slug);
  if (group === 'donhang') return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  if (group === 'danh-muc') return cms.categories.some(category => category.slug === subcategory);
  if (group === 'lookbook' || group === 'lifestyle') {
    const rows = cms.content.filter(content => content.kind === (group === 'lookbook' ? 'collection' : 'article'));
    return rows.length
      ? rows.some(content => content.slug === slug)
      : (group === 'lookbook' ? collections : articles).some(content => content.slug === slug);
  }
  return false;
}

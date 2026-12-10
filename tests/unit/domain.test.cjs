const test = require('node:test');
const assert = require('node:assert/strict');
const { selectProducts, normalizeSearch } = require('../../app/features/catalog/selectors.ts');
const { appendCartLine, cartCount, cartSubtotal } = require('../../app/features/cart/cart-utils.ts');
const { readProductFields, validateProduct } = require('../../app/features/admin/product-validation.ts');
const { isAllowedRoutePattern, isKnownRoute } = require('../../app/features/storefront/routes.ts');
const { transitions } = require('../../app/features/orders/constants.ts');
const { describeMedia, IMAGE_LIMIT, VIDEO_LIMIT, isHttpsUrl } = require('../../app/features/admin/media-utils.ts');
const { variantStock, colorInStock, cartStockError } = require('../../app/features/catalog/stock.ts');
const { colorName } = require('../../app/features/catalog/colors.ts');
const { csvCell } = require('../../app/features/admin/export-csv.ts');

const products = [
  { id: 1, name: 'Áo Đỏ', price: 200, original_price: 300, category: 'Nữ', images: [], colors: ['#ff0000'], subcategory_slug: 'ao-so-mi' },
  { id: 2, name: 'Đầm trắng', price: 400, category: 'Nữ', images: [], colors: ['#ffffff'] },
  { id: 3, name: 'Áo khoác', price: 100, category: 'Nữ', images: [], colors: ['#ff0000'], subcategory_slug: 'ao-khoac' },
];
const filters = { path: '/danh-muc/nu', favorites: [], query: '', kind: '', kindNames: { 'ao-so-mi': 'Áo sơ mi', 'ao-khoac': 'Áo khoác' }, shadeColor: '', filter: '', sort: '' };
const select = overrides => selectProducts(products, { ...filters, ...overrides }).map(product => product.id);

test('catalog keeps accent-insensitive search, favorites, sale and category semantics', () => {
  assert.equal(normalizeSearch('  ÁO ĐỎ  '), 'ao do');
  assert.deepEqual(select({ path: '/timkiem', query: 'ao do' }), [1]);
  assert.deepEqual(select({ path: '/yeuthich', favorites: [2] }), [2]);
  assert.deepEqual(select({ path: '/danh-muc/nu/sale' }), [1]);
  assert.deepEqual(select({ kind: 'Áo' }), [1, 3]);
  assert.deepEqual(select({ kind: 'Đầm' }), [2]);
  assert.deepEqual(select({ path: '/danh-muc/nu/unknown' }), []);
});

test('combined filters and sorting do not mutate catalog order', () => {
  assert.deepEqual(select({ shadeColor: '#ff0000', filter: '200', sort: 'asc' }), [3, 1]);
  assert.deepEqual(products.map(product => product.id), [1, 2, 3]);
});

test('cart merges only the same product, size and color without mutating prior lines', () => {
  const original = [{ id: 1, size: 'M', color: '#ff0000', qty: 2 }];
  const merged = appendCartLine(original, 1, 'M', '#ff0000', 3);
  assert.equal(merged[0].qty, 5);
  assert.equal(original[0].qty, 2);
  const differentSize = appendCartLine(merged, 1, 'L', '#ff0000', 1);
  const differentColor = appendCartLine(differentSize, 1, 'L', '#ffffff', 1);
  assert.equal(differentColor.length, 3);
  assert.equal(cartCount([...differentColor, { id: 99, qty: 10 }], products), 7);
  assert.equal(cartSubtotal([...differentColor, { id: 99, qty: 10 }], products), 1400);
});

function productForm(overrides = {}) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ name: ' Áo mới ', price: '200', images: 'https://example.test/a.webp\nhttps://example.test/b.webp', colors: '#ff0000, #ff0000 #ffffff', ...overrides })) form.set(name, value);
  return readProductFields(form);
}

test('product parser trims and deduplicates; validation keeps currency/image/color rules', () => {
  const fields = productForm();
  assert.equal(fields.name, 'Áo mới');
  assert.deepEqual(fields.colors, ['#ff0000', '#ffffff']);
  assert.equal(validateProduct(fields, null, []), '');
  for (const overrides of [{ price: '-1' }, { price: '1.2' }, { price: '2147483648' }, { images: 'http://example.test/a https://example.test/b' }, { colors: 'red' }, { name: '' }]) {
    assert.match(validateProduct(productForm(overrides), null, []), /Kiểm tra tên/);
  }
  assert.match(validateProduct(productForm({ colors: '#ffffff' }), { id: 1 }, [{ product_id: 1, color: '#ff0000' }]), /Không thể bỏ màu/);
});

test('route validation preserves fixed pages, UUIDs, CMS overrides and legacy denial', () => {
  const cms = { categories: [{ slug: 'ao-so-mi' }], content: [], settings: {} };
  assert.equal(isAllowedRoutePattern('/danh-muc/nam'), false);
  assert.equal(isAllowedRoutePattern('/unknown'), false);
  assert.equal(isKnownRoute('/customer/reset', products, cms), true);
  assert.equal(isKnownRoute('/sanpham/1', products, cms), true);
  assert.equal(isKnownRoute('/sanpham/8', products, cms), false);
  assert.equal(isKnownRoute('/donhang/invalid', products, cms), false);
  assert.equal(isKnownRoute('/donhang/10000000-0000-4000-8000-000000000001', products, cms), true);
  assert.equal(isKnownRoute('/lookbook/beyond-effortless', products, cms), true);
  cms.content = [{ kind: 'collection', slug: 'custom' }];
  assert.equal(isKnownRoute('/lookbook/beyond-effortless', products, cms), false);
  assert.equal(isKnownRoute('/lookbook/custom', products, cms), true);
});

test('orders cannot cancel after shipping or leave a terminal status through the UI', () => {
  assert.ok(transitions.pending.includes('cancelled'));
  assert.ok(transitions.packing.includes('cancelled'));
  assert.deepEqual(transitions.shipping, ['completed']);
  assert.deepEqual(transitions.completed, []);
  assert.deepEqual(transitions.cancelled, []);
});

test('media limits reject oversized, unsupported and empty files; HTTPS URLs reject embedded credentials', () => {
  assert.equal(describeMedia({ type: 'image/jpeg', size: 16 * 1024 * 1024 }, false).kind, 'image');
  assert.equal(describeMedia({ type: 'image/jpeg', size: 50 * 1024 * 1024 }, false).kind, 'image');
  assert.equal(describeMedia({ type: 'video/mp4', size: VIDEO_LIMIT }, true).kind, 'video');
  assert.throws(() => describeMedia({ type: 'image/jpeg', size: IMAGE_LIMIT + 1 }, true), /50 MB/);
  assert.throws(() => describeMedia({ type: 'video/webm', size: VIDEO_LIMIT + 1 }, true), /50 MB/);
  assert.throws(() => describeMedia({ type: 'video/mp4', size: 100 }, false));
  assert.throws(() => describeMedia({ type: 'image/svg+xml', size: 100 }, true));
  assert.throws(() => describeMedia({ type: 'image/png', size: 0 }, true), /Tệp trống/);
  assert.equal(isHttpsUrl('https://example.test/a.jpg'), true);
  for (const url of ['https://', 'https://user:password@example.test/a.jpg', 'javascript:alert(1)', 'http://example.test/a.jpg']) assert.equal(isHttpsUrl(url), false);
});

test('names preserve color identity and exports neutralize spreadsheet formulas', () => {
  assert.equal(colorName('#332e2c'), 'Nâu đen');
  assert.equal(colorName('#332e2c', { color_names: { '#332e2c': 'Nâu chocolate' } }), 'Nâu chocolate');
  for (const value of ['=1+1', '+SUM(A1)', '-formula', '@cmd', '  =1']) assert.ok(csvCell(value).startsWith('"\''));
  assert.equal(csvCell('Áo "lụa"'), '"Áo ""lụa"""');
});

test('product validation covers videos, named colors, sale dates and preserved variant sizes', () => {
  const make = overrides => productForm({ colors: '#ff0000', color_names: '{"#ff0000":"Đỏ"}', sizes: 'S,M', ...overrides });
  assert.equal(validateProduct(make({ video_urls: 'https://example.test/a.mp4' }), null, []), '');
  assert.match(validateProduct(make({ video_urls: 'https://example.test/embed' }), null, []), /video/);
  assert.match(validateProduct(make({ color_names: '{"#ff0000":""}' }), null, []), /Mỗi màu/);
  assert.match(validateProduct(make({ sale_price: '200' }), null, []), /Giá khuyến mãi/);
  assert.match(validateProduct(make({ sale_price: '100', sale_start: '2026-12-12T12:00', sale_end: '2026-12-11T12:00' }), null, []), /Ngày kết thúc/);
  assert.match(validateProduct(make({ sizes: 'S' }), { id: 1 }, [{ product_id: 1, size: 'M', color: '#ff0000' }]), /Không thể bỏ size/);
});

test('catalog server retains public query filters and sale-window boundaries', async () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const now = Date.now();
  const originalNow = Date.now;
  Date.now = () => now;
  process.env.SUPABASE_URL = 'https://fixture.example.test';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'fixture-key';
  global.fetch = async (endpoint, options) => {
    const url = new URL(endpoint);
    assert.equal(url.searchParams.get('active'), 'eq.true');
    assert.equal(url.searchParams.get('category'), 'eq.Nữ');
    assert.match(url.searchParams.get('select'), /variants:product_variants\(id,sku,size,color,stock,price,sale_price,sale_starts_at,sale_ends_at,images\)/);
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.apikey, 'fixture-key');
    return new Response(JSON.stringify([
      { ...products[0], sale_price: 150, sale_starts_at: new Date(now).toISOString(), sale_ends_at: null },
      { ...products[1], sale_price: 150, sale_starts_at: null, sale_ends_at: new Date(now).toISOString() },
    ]));
  };
  try {
    const { getCatalog } = require('../../app/features/catalog/server-service.ts');
    const catalog = await getCatalog();
    assert.equal(catalog[0].price, 150);
    assert.equal(catalog[0].original_price, 200);
    assert.equal(catalog[1].price, 400);
    global.fetch = async () => new Response('unavailable', { status: 503 });
    await assert.rejects(getCatalog(), /Catalog HTTP 503/);
    global.fetch = async () => new Response('{}');
    await assert.rejects(getCatalog(), /Invalid catalog response/);
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY; else process.env.SUPABASE_PUBLISHABLE_KEY = originalKey;
  }
});


test('stock is checked against the exact size and color, including duplicate cart lines', () => {
  const product = { ...products[0], variants: [
    { size: 'S', color: '#ff0000', stock: 2 },
    { size: 'M', color: '#ff0000', stock: 0 },
    { size: 'M', color: '#ffffff', stock: 5 },
  ] };
  const line = { id: 1, size: 'S', color: '#ff0000', qty: 1 };
  assert.equal(variantStock(product, 'S', '#ff0000'), 2);
  assert.equal(variantStock(product, 'M', '#ff0000'), 0);
  assert.equal(variantStock(product, 'M', '#ffffff'), 5);
  assert.equal(variantStock(product, 'XL', '#ff0000'), 0);
  assert.equal(variantStock(products[0], 'S', '#ff0000'), 0);
  assert.equal(colorInStock(product, '#ff0000'), true);
  assert.equal(colorInStock(product, '#000000'), false);
  assert.equal(cartStockError([{ ...line, qty: 2 }], [product]), '');
  assert.match(cartStockError([{ ...line, size: 'M' }], [product]), /đã hết hàng/);
  assert.match(cartStockError([{ ...line, qty: 3 }], [product]), /chỉ còn 2/);
  assert.match(cartStockError([line, { ...line, qty: 2 }], [product]), /chỉ còn 2/);
  assert.match(cartStockError([{ ...line, qty: -1 }], [product]), /không hợp lệ/);
  assert.match(cartStockError([{ ...line, id: 999 }], [product]), /không còn được bán/);
});


test('Google callback errors are readable and cleaned without accepting a redirect destination', () => {
  const { googleCallbackError } = require('../../app/features/account/oauth.ts');
  const cancelled = googleCallbackError(new URL('https://shop.example.test/customer/login?next=https://outside.test/#error=access_denied&error_description=Denied'));
  assert.match(cancelled.message, /đã hủy/);
  const cancelledUrl = new URL(cancelled.path, 'https://shop.example.test');
  assert.equal(cancelledUrl.origin, 'https://shop.example.test');
  assert.equal(cancelledUrl.pathname, '/customer/login');
  assert.equal(cancelledUrl.searchParams.get('next'), 'https://outside.test/');
  const failed = googleCallbackError(new URL('https://shop.example.test/customer/login?error=server_error&error_description=details&campaign=one'));
  assert.match(failed.message, /Không thể hoàn tất/);
  assert.equal(failed.path, '/customer/login?campaign=one');
  assert.equal(googleCallbackError(new URL('https://shop.example.test/customer/login#access_token=fixture-token')), null);
});

const { adminHostRoute, adminEntryUrl, storefrontUrl, hostnameOf } = require('../../app/lib/admin-routing.ts');

test('admin host routing denies the storefront and untrusted hosts access to internal admin paths', () => {
  for (const host of ['scarletrose.vn', 'www.scarletrose.vn', 'evil.test', 'admin.scarletrose.vn.evil.test', 'scarletrose.vn, admin.scarletrose.vn']) {
    for (const path of ['/admin', '/admin/', '/admin/login', '/ADMIN', '/%61dmin', '/admin%2flogin']) {
      assert.equal(adminHostRoute(host, path).action, 'block', host + path);
    }
    assert.equal(adminHostRoute(host, '/sanpham/16').action, 'next');
  }
  assert.equal(adminHostRoute('scarletrose.vn', '/administrator').action, 'next');
  assert.equal(adminHostRoute('localhost:3000', '/admin').action, 'next');
  assert.equal(adminHostRoute('127.0.0.1:3100', '/admin/login').action, 'next');
  assert.equal(hostnameOf('ADMIN.SCARLETROSE.VN.:443'), 'admin.scarletrose.vn');
});

test('admin origin serves only the dashboard, its own login, assets and a private robots response', () => {
  for (const host of ['admin.scarletrose.vn', 'admin.localhost:3000']) {
    assert.deepEqual(adminHostRoute(host, '/'), { action: 'rewrite', path: '/admin' });
    assert.deepEqual(adminHostRoute(host, '/login'), { action: 'rewrite', path: '/admin/login' });
    assert.deepEqual(adminHostRoute(host, '/admin'), { action: 'redirect', path: '/' });
    assert.deepEqual(adminHostRoute(host, '/admin/login'), { action: 'redirect', path: '/login' });
    for (const path of ['/customer/register', '/customer/account', '/sanpham/16', '/api/admin', '/sitemap.xml']) {
      assert.equal(adminHostRoute(host, path).action, 'block');
    }
    assert.equal(adminHostRoute(host, '/robots.txt').action, 'robots');
    assert.equal(adminHostRoute(host, '/brand/google-g.png').action, 'next');
  }
  assert.equal(adminEntryUrl('https://scarletrose.vn'), 'https://admin.scarletrose.vn/');
  assert.equal(adminEntryUrl('http://localhost:3000'), 'http://localhost:3000/admin');
  assert.equal(storefrontUrl('https://admin.scarletrose.vn'), 'https://scarletrose.vn/');
  assert.equal(storefrontUrl('http://admin.localhost:3000'), 'http://localhost:3000/');
});

test('middleware blocks forged forwarded-host and marks admin responses non-cacheable', async () => {
  const { middleware } = require('../../middleware.ts');
  const { NextRequest } = require('next/server');
  const main = await middleware(new NextRequest('https://scarletrose.vn/admin?test=1', { headers: {
    host: 'scarletrose.vn', 'x-forwarded-host': 'admin.scarletrose.vn',
  } }));
  assert.equal(main.status, 404);
  assert.match(main.headers.get('cache-control'), /no-store/);
  const admin = await middleware(new NextRequest('https://admin.scarletrose.vn/?test=1', { headers: { host: 'admin.scarletrose.vn' } }));
  assert.equal(new URL(admin.headers.get('x-middleware-rewrite')).pathname, '/admin');
  assert.equal(new URL(admin.headers.get('x-middleware-rewrite')).search, '?test=1');
  assert.match(admin.headers.get('x-robots-tag'), /noindex/);
  assert.match(admin.headers.get('cache-control'), /no-store/);
  assert.equal(admin.headers.get('set-cookie'), null);
  const alias = await middleware(new NextRequest('http://127.0.0.1:3000/admin', { headers: { host: 'admin.scarletrose.vn' } }));
  assert.equal(alias.headers.get('location'), 'https://admin.scarletrose.vn/');
});


test('hero includes Christmas once with fallback or CMS banners and retains the original promo', () => {
  const { banners, promo, heroBanners } = require('../../app/features/cms/media.ts');
  assert.equal(banners.length, 3);
  assert.equal(banners[2], promo);
  assert.deepEqual(heroBanners(), banners);
  assert.deepEqual(heroBanners(['custom-a.webp', 'custom-b.webp']), ['custom-a.webp', 'custom-b.webp', promo]);
  assert.deepEqual(heroBanners(['custom-a.webp', promo, 'custom-a.webp']), ['custom-a.webp', promo]);
});


test('portal roles route admins away from commerce and customers away from management', () => {
 const { portalRoleRedirect } = require('../../app/lib/admin-routing.ts');
 const { authCookieOptions } = require('../../app/lib/auth-cookies.ts');
 for (const host of ['scarletrose.vn','www.scarletrose.vn']) {
   for (const path of ['/','/customer/login','/customer/account','/sanpham/16','/giohang','/thanhtoan']) assert.equal(portalRoleRedirect(host,path,'admin'),'https://admin.scarletrose.vn/');
   assert.equal(portalRoleRedirect(host,'/','customer'),null);
 }
 assert.equal(portalRoleRedirect('admin.scarletrose.vn','/','customer'),'https://scarletrose.vn/');
 assert.equal(portalRoleRedirect('admin.scarletrose.vn','/login','admin'),'https://admin.scarletrose.vn/');
 assert.equal(portalRoleRedirect('admin.scarletrose.vn','/','admin'),null);
 assert.equal(portalRoleRedirect('127.0.0.1:3100','/customer/login','admin'),'http://127.0.0.1:3100/admin');
 assert.equal(portalRoleRedirect('127.0.0.1:3100','/admin','customer'),'http://127.0.0.1:3100/');
 assert.equal(authCookieOptions('scarletrose.vn').domain,'.scarletrose.vn');
 assert.equal(authCookieOptions('admin.scarletrose.vn').secure,true);
 assert.equal(authCookieOptions('untrusted.test').domain,undefined);
});

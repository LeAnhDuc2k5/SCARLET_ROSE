import { test, expect, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Only runs against the isolated local fixture.');
const adminId = '00000000-0000-4000-8000-000000000099';

test.beforeEach(async ({ page, request }) => {
  await request.get('http://127.0.0.1:3101/__reset');
  await page.addInitScript(id => {
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const token = `${btoa('{"alg":"HS256","typ":"JWT"}')}.${btoa(JSON.stringify({ sub: id, exp: expires, aud: 'authenticated', role: 'authenticated' }))}.fixture`;
    localStorage.setItem('sb-127-auth-token', JSON.stringify({ access_token: token, refresh_token: 'fixture-refresh-token', token_type: 'bearer', expires_at: expires, expires_in: 3600, user: { id, email: 'fixture@example.test', user_metadata: {} } }));
  }, adminId);
  await page.route('https://**/*', async route => {
    if (route.request().resourceType() === 'image') await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#ecedf0"/><path d="M150 90h100l60 65-35 45-25-25 45 320H105l45-320-25 25-35-45z" fill="#9ca7b9"/></svg>' });
    else await route.abort();
  });
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
});

async function productsTab(page: Page) {
  await page.locator('.admin-sidebar').getByRole('button', { name: 'Sản phẩm', exact: true }).click();
}

async function addLink(page: Page, url: string, kind = 'image') {
  const details = page.locator('.media-link-input');
  if (!(await details.getAttribute('open'))) {
    if (!(await details.locator('input').isVisible())) await details.locator('summary').click();
  }
  await page.getByRole('combobox', { name: 'Loại tệp', exact: true }).selectOption(kind);
  await page.getByPlaceholder('https://…').fill(url);
  await page.getByRole('button', { name: 'Thêm đường dẫn', exact: true }).click();
}

test('create product with named colors, sale percentage, ordered images and video', async ({ page, request }, info) => {
  await productsTab(page);
  await page.getByRole('button', { name: 'Thêm sản phẩm', exact: true }).click();
  await page.getByLabel('Tên sản phẩm').fill('Áo lụa mới');
  await page.getByLabel('Giá gốc').fill('500000');
  await page.getByLabel('Phần trăm giảm giá').fill('30');
  await page.getByRole('button', { name: 'Tính giá', exact: true }).click();
  await expect(page.getByLabel('Giá khuyến mãi', { exact: true })).toHaveValue('350000');
  await addLink(page, 'https://example.test/front.jpg');
  await addLink(page, 'https://example.test/back.jpg');
  await page.getByRole('button', { name: 'Chọn ảnh 2 làm bìa', exact: true }).click();
  await addLink(page, 'https://example.test/walk.webm', 'video');
  await page.locator('.color-palette').getByRole('button', { name: 'Đen', exact: true }).click();
  await page.getByLabel('Tên màu 1', { exact: true }).fill('Đen tuyền');
  for (const size of ['L', 'XL', 'XXL']) await page.locator('.size-picker').getByRole('button', { name: size, exact: true }).click();
  await page.getByLabel('Hiển thị trên cửa hàng').check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('product-editor.png'), fullPage: true });
  await page.getByRole('button', { name: 'Lưu sản phẩm', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quản lý sản phẩm', exact: true })).toBeVisible();
  const entries = await (await request.get('http://127.0.0.1:3101/__requests')).json();
  const body = entries.findLast((entry: { path: string }) => entry.path.endsWith('/rpc/save_admin_product')).body;
  expect(body).toMatchObject({ p_id: null, p_sizes: ['S', 'M'], p_product: { name: 'Áo lụa mới', price: 500000, sale_price: 350000, images: ['https://example.test/back.jpg', 'https://example.test/front.jpg'], colors: ['#221f20'], color_names: { '#221f20': 'Đen tuyền' }, video_urls: ['https://example.test/walk.webm'], active: true } });
  const response = await request.get('http://127.0.0.1:3101/rest/v1/products');
  const product = (await response.json()).find((product: { name: string }) => product.name === 'Áo lụa mới');
  await page.goto(`/sanpham/${product.id}`);
  await expect(page.getByText('Màu sắc: Đen tuyền', { exact: true })).toBeVisible();
  const mobileGallery = (page.viewportSize()?.width || 1440) <= 900;
  if (mobileGallery) {
    await page.locator('.detail-media-track').evaluate(track => { track.scrollLeft = track.scrollWidth - track.clientWidth; });
  } else {
    await page.getByRole('button', { name: 'Video sản phẩm 1', exact: true }).click();
  }
  await expect(page.locator('.product-video-player video')).toBeVisible();
  await expect(page.locator('.product-video-player video')).toHaveAttribute('src', 'https://example.test/walk.webm');
  await expect(page.locator('.product-video-player video')).toHaveAttribute('controls', '');
  if (mobileGallery) {
    await page.locator('.detail-media-track').evaluate(track => { track.scrollLeft = 0; });
  } else {
    await page.getByRole('button', { name: 'Ảnh 1', exact: true }).click();
  }
  await expect(page.getByRole('button', { name: 'Phóng to ảnh' })).toBeVisible();
});

test('edit preserves existing color identity and stock; duplicate starts hidden with stock zero', async ({ page, request }) => {
  await productsTab(page);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).first().click();
  await page.getByLabel('Tên màu 1', { exact: true }).fill('Nâu chocolate');
  await page.getByRole('button', { name: 'Lưu sản phẩm', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quản lý sản phẩm', exact: true })).toBeVisible();
  let variants = await (await request.get('http://127.0.0.1:3101/rest/v1/product_variants')).json();
  expect(variants.find((variant: { id: number }) => variant.id === 1)).toMatchObject({ stock: 5, color: '#332e2c' });
  await page.getByRole('button', { name: 'Nhân bản Áo Tweed Scarlet Aura', exact: true }).click();
  await expect(page.getByLabel('Mã sản phẩm (SKU)')).toHaveValue('');
  await expect(page.getByLabel('Hiển thị trên cửa hàng')).not.toBeChecked();
  await page.getByRole('button', { name: 'Lưu sản phẩm', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Quản lý sản phẩm', exact: true })).toBeVisible();
  const products = await (await request.get('http://127.0.0.1:3101/rest/v1/products')).json();
  const clone = products.find((product: { name: string }) => product.name.endsWith('(bản sao)'));
  expect(clone.active).toBe(false);
  variants = await (await request.get('http://127.0.0.1:3101/rest/v1/product_variants')).json();
  expect(variants.filter((variant: { product_id: number }) => variant.product_id === clone.id).every((variant: { stock: number }) => variant.stock === 0)).toBe(true);
});

test('filter products, bulk hide selected rows and keep layout within viewport', async ({ page }, info) => {
  await productsTab(page);
  await page.getByRole('textbox', { name: 'Tìm sản phẩm' }).fill('ao tweed');
  const rows = page.locator('.product-admin-table tbody tr');
  await expect(rows).toHaveCount(1);
  await page.getByRole('checkbox', { name: 'Chọn tất cả sản phẩm đang hiển thị' }).check();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Ẩn sản phẩm', exact: true }).click();
  await expect(rows.first().getByText('Đã ẩn', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Tìm sản phẩm' }).fill('');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('admin-products.png'), fullPage: true });
});

test('upload JPEG over 15 MB is optimized; video upload and file errors stay reviewable before save', async ({ page, request }) => {
  await productsTab(page);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).first().click();
  const before = await page.locator('.media-tile').count();
  const jpeg = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 800; canvas.height = 1000; const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#9e283a'; ctx.fillRect(0, 0, 800, 1000); return canvas.toDataURL('image/jpeg').split(',')[1]; });
  await expect(page.locator('.media-dropzone')).toContainText('tối đa 50 MB/ảnh');
  // JPEG decoders ignore bytes after the end marker, so this remains a valid
  // image while exercising the original-file limit without a large fixture.
  const largeJpeg = Buffer.alloc(16 * 1024 * 1024);
  Buffer.from(jpeg, 'base64').copy(largeJpeg);
  await page.getByLabel('Tải ảnh và video').setInputFiles({ name: 'ao-16mb.jpg', mimeType: 'image/jpeg', buffer: largeJpeg });
  await expect(page.getByText('Đã tải 1/1 tệp. Bấm lưu để áp dụng.')).toBeVisible();
  await expect(page.locator('.media-tile')).toHaveCount(before + 1);
  const url = await page.locator('.media-tile > img').last().getAttribute('src');
  const image = await request.get(url!);
  expect(image.headers()['content-type']).toBe('image/webp');
  expect((await image.body()).length).toBeLessThan(largeJpeg.length);
  await page.getByLabel('Tải ảnh và video').setInputFiles({ name: 'walk.webm', mimeType: 'video/webm', buffer: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]) });
  await expect(page.locator('.media-video-tile video')).toHaveCount(1);
  await page.getByLabel('Tải ảnh và video').setInputFiles({ name: 'script.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await expect(page.locator('.media-dropzone').getByRole('alert')).toContainText('Chọn ảnh JPG');
  await expect(page.locator('.media-tile')).toHaveCount(before + 1);
  await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
});
async function announceSession(page: Page, event: string, userId?: string) {
  await page.evaluate(async ({ event, userId }) => {
    const storageKey = 'sb-127-auth-token';
    let session = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (event === 'SIGNED_OUT') {
      session = null;
      localStorage.removeItem(storageKey);
    } else if (userId) {
      session.user.id = userId;
      const parts = session.access_token.split('.');
      const payload = JSON.parse(atob(parts[1]));
      payload.sub = userId;
      parts[1] = btoa(JSON.stringify(payload));
      session.access_token = parts.join('.');
      localStorage.setItem(storageKey, JSON.stringify(session));
    }
    // Exercise the real Supabase cross-tab subscription without exposing a
    // production-only testing hook or sending requests to the live project.
    const channel = new BroadcastChannel(storageKey);
    channel.postMessage({ event, session });
    await new Promise(resolve => setTimeout(resolve, 100));
    channel.close();
  }, { event, userId });
}

test('refocusing admin and repeated session events preserve the unsaved editor', async ({ page, context, request }) => {
  await productsTab(page);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).first().click();
  await page.getByLabel('Tên sản phẩm').fill('Bản nháp giữ nguyên khi chuyển tab');
  await page.getByLabel('Giá gốc').fill('1234567');
  const before = (await (await request.get('http://127.0.0.1:3101/__requests')).json()) as { path: string }[];
  const roleChecks = before.filter(entry => entry.path === '/rest/v1/user_roles').length;
  const otherTab = await context.newPage();
  await otherTab.bringToFront();
  await page.bringToFront();
  await otherTab.close();
  for (const event of ['SIGNED_IN', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED']) await announceSession(page, event);
  await expect(page.locator('.admin-gate')).toHaveCount(0);
  await expect(page.getByLabel('Tên sản phẩm')).toHaveValue('Bản nháp giữ nguyên khi chuyển tab');
  await expect(page.getByLabel('Giá gốc')).toHaveValue('1234567');
  await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
  const after = (await (await request.get('http://127.0.0.1:3101/__requests')).json()) as { path: string }[];
  expect(after.filter(entry => entry.path === '/rest/v1/user_roles')).toHaveLength(roleChecks);
});

test('admin signed out in another tab immediately loses access', async ({ page }) => {
  await productsTab(page);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).first().click();
  await page.getByLabel('Tên sản phẩm').fill('Bản nháp của admin');
  await announceSession(page, 'SIGNED_OUT');
  await expect(page.getByText('Vui lòng đăng nhập.', { exact: true })).toBeVisible();
  await expect(page.locator('.admin-shell')).toHaveCount(0);
  await expect(page.getByLabel('Tên sản phẩm')).toHaveCount(0);
});

test('switching accounts rechecks access and blocks a customer', async ({ page, request }) => {
  await announceSession(page, 'SIGNED_IN', '00000000-0000-4000-8000-000000000001');
  await expect(page.getByText('Tài khoản không có quyền quản trị.', { exact: true })).toBeVisible();
  await expect(page.locator('.admin-shell')).toHaveCount(0);
  const entries = (await (await request.get('http://127.0.0.1:3101/__requests')).json()) as { path: string; uid?: string }[];
  expect(entries.filter(entry => entry.uid?.endsWith('0001') && ['/rest/v1/products', '/rest/v1/product_variants'].includes(entry.path))).toEqual([]);
});

import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local fixture backend.');
test.beforeEach(async ({ request }) => { await request.get('http://127.0.0.1:3101/__reset'); });

const customerId = '00000000-0000-4000-8000-000000000001';
const secondCustomerId = '00000000-0000-4000-8000-000000000002';
const adminId = '00000000-0000-4000-8000-000000000099';

function sessionFor(id: string) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const payload = { sub: id, exp: expires, aud: 'authenticated', role: 'authenticated' };
  const accessToken = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.fixture`;
  return { access_token: accessToken, refresh_token: 'fixture-refresh-token', token_type: 'bearer', expires_at: expires, expires_in: 3600,
    user: { id, email: 'fixture@example.test', user_metadata: {} } };
}

async function signIn(page: Page, id = customerId) {
  // Multiple init scripts have no guaranteed execution order. Preserve a session
  // explicitly switched by the test instead of restoring the first account on reload.
  await page.addInitScript(session => {
    if (!localStorage.getItem('sb-127-auth-token')) localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
  }, sessionFor(id));
}

test('signed-in carts stay separate from guest storage and another account', async ({ page }) => {
  const guestCart = [{ id: 2, size: 'S', color: '#332e2c', qty: 3 }];
  await page.addInitScript(cart => localStorage.setItem('fashion-cart', JSON.stringify(cart)), guestCart);
  await signIn(page);
  await page.goto('/giohang');
  await expect(page.getByText('Size: M')).toBeVisible();
  await expect(page.getByText('Size: S')).toHaveCount(0);
  await page.evaluate(session => localStorage.setItem('sb-127-auth-token', JSON.stringify(session)), sessionFor(secondCustomerId));
  // Override the startup session on the following navigation as well.
  await signIn(page, secondCustomerId);
  await page.reload();
  await expect(page.getByText('Size: L')).toBeVisible();
  await expect(page.getByText('Size: M')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fashion-cart') || '[]'))).toEqual(guestCart);
});

test('fixture enforces cart ownership for pending writes during an account switch', async ({ request }) => {
  const response = await request.post('http://127.0.0.1:3101/rest/v1/customer_state', {
    headers: { Authorization: `Bearer ${sessionFor(secondCustomerId).access_token}` },
    data: { user_id: customerId, cart: [{ id: 1, size: 'M', color: '#332e2c', qty: 1 }], wishlist: [] },
  });
  expect(response.status()).toBe(403);
});

test('customer role cannot enter admin or load its product and stock queries', async ({ page, request }) => {
  const uniqueCustomer = '00000000-0000-4000-8000-000000000003';
  await signIn(page, uniqueCustomer);
  await page.goto('/admin');
  await expect(page.getByText('Tài khoản không có quyền quản trị.', { exact: true })).toBeVisible();
  const entries: { uid?: string; path: string }[] = await (await request.get('http://127.0.0.1:3101/__requests')).json();
  expect(entries.filter(entry => entry.uid === uniqueCustomer && ['/rest/v1/products', '/rest/v1/product_variants'].includes(entry.path))).toEqual([]);
});

test('admin can read all existing feature tabs with fixture data', async ({ page }) => {
  await signIn(page, adminId);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  for (const [button, heading] of [
    ['Sản phẩm', 'Quản lý sản phẩm'], ['Tồn kho', 'Quản lý tồn kho'],
    ['Hồ sơ khách hàng', 'Hồ sơ khách hàng'], ['Đơn hàng', 'Quản lý đơn hàng'],
    ['Lịch sử kho', 'Lịch sử tồn kho'], ['Nội dung & danh mục', 'Quản lý nội dung'],
    ['Vận chuyển & ưu đãi', 'Vận chuyển & ưu đãi'],
  ]) {
    await page.locator('.admin-sidebar').getByRole('button', { name: button, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
});

test('a quote response cannot restore an invalidated coupon total', async ({ page }) => {
  await signIn(page);
  await page.goto('/thanhtoan');
  const coupon = page.getByPlaceholder('Nhập mã nếu có');
  await coupon.fill('SLOW');
  const started = page.waitForRequest(request => request.url().endsWith('/rpc/quote_checkout'));
  const response = page.waitForResponse(response => response.url().endsWith('/rpc/quote_checkout'));
  await page.getByRole('button', { name: 'Tính tổng thanh toán' }).click();
  await started;
  await coupon.fill('CHANGED');
  await response;
  await expect(page.getByRole('button', { name: 'Xác nhận đơn hàng' })).toBeDisabled();
});

test('checkout keeps RPC fields, expected total and synchronous double-submit guard', async ({ page, request }) => {
  await signIn(page);
  await page.goto('/thanhtoan');
  await page.getByPlaceholder('Họ và tên').fill('Fixture Customer');
  await page.getByPlaceholder('Số điện thoại').fill('0900000000');
  await page.getByPlaceholder('Số nhà, đường, phường/xã, tỉnh/thành').fill('Fixture address');
  await page.getByRole('button', { name: 'Tính tổng thanh toán' }).click();
  await expect(page.getByRole('button', { name: 'Xác nhận đơn hàng' })).toBeEnabled();
  const before: { path: string }[] = await (await request.get('http://127.0.0.1:3101/__requests')).json();
  await page.locator('.checkout-form').evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page).toHaveURL(/\/donhang\/10000000-0000-4000-8000-000000000001$/);
  const after: { path: string; body: Record<string, unknown> }[] = await (await request.get('http://127.0.0.1:3101/__requests')).json();
  const placements = after.slice(before.length).filter(entry => entry.path.endsWith('/rpc/place_order_v09'));
  expect(placements).toHaveLength(1);
  expect(placements[0].body).toMatchObject({ p_recipient: 'Fixture Customer', p_phone: '0900000000', p_address: 'Fixture address', p_note: '', p_coupon: '', p_expected_total: 2820000,
    p_lines: [{ id: 1, size: 'M', color: '#332e2c', qty: 1 }] });
  expect(placements[0].body.p_request).toMatch(/^[0-9a-f-]{36}$/i);
});

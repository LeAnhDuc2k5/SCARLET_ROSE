import { expect, test, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import { sessionFor, setSessionCookies } from './support/auth-fixture';

// Phase 1D M1/M2: an order request whose outcome is unknown belongs to the account that sent it.
// Accounts switch inside one open checkout tab the way production does it: another tab of the same
// browser signs out and signs in, and Supabase Auth broadcasts the new session to this tab (no reload).
test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local fixture backend.');
const api = 'http://127.0.0.1:3101';
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
test.beforeEach(async ({ request }) => { await request.get(api + '/__reset'); });

type Placement = { key: string; id: string; version: number };
type Logged = { method: string; path: string; body: Record<string, unknown>; uid?: string };
const placements = async (request: APIRequestContext, uid: string): Promise<Placement[]> =>
  ((await (await request.get(api + '/__checkout_ledger')).json()).placements as Placement[]).filter(p => p.key.startsWith(uid + ':'));
const ledger = async (request: APIRequestContext) => (await request.get(api + '/__checkout_ledger')).json();
const sentPlacements = async (request: APIRequestContext) =>
  ((await (await request.get(api + '/__requests')).json()) as Logged[]).filter(e => e.method === 'POST' && /\/rpc\/place_order_v(09|2)$/.test(e.path));
/** The cart the backend currently stores for an account (read with that account's own token). */
const storedCart = async (request: APIRequestContext, id: string) => {
  const rows = await (await request.get(api + '/rest/v1/customer_state?select=*&user_id=eq.' + id, { headers: { Authorization: 'Bearer ' + sessionFor(id).access_token } })).json();
  return (Array.isArray(rows) ? rows[0] : rows).cart as { id: number; size: string; qty: number }[];
};
const sizes = (cart: { size: string }[]) => cart.map(line => line.size).sort();

const submit = (page: Page) => page.locator('.checkout-form button.solid');
const calculate = (page: Page) => page.getByRole('button', { name: 'Tính tổng thanh toán', exact: true });
const alert = (page: Page) => page.locator('.checkout-form').getByRole('alert');
const RESEND = 'Gửi lại yêu cầu đặt hàng';

async function fillForm(page: Page, who: string, coupon = '') {
  await page.getByPlaceholder('Họ và tên').fill('Fixture ' + who);
  await page.getByPlaceholder('Số điện thoại').fill(who === 'A' ? '0900000001' : '0900000002');
  await page.getByPlaceholder('Số nhà, đường, phường/xã, tỉnh/thành').fill('Address of ' + who);
  await page.getByPlaceholder('Nhập mã nếu có').fill(coupon);
}
async function quoteAndFill(page: Page, who: string, coupon = '') {
  await fillForm(page, who, coupon);
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
}
/** The cart drawer lists a line of this size (A owns product 1 size M, B owns product 2 size L). */
async function expectCartSize(page: Page, size: string) {
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  const drawer = page.getByRole('complementary', { name: 'Giỏ hàng' });
  await expect(drawer.locator('.cartline-meta', { hasText: 'Size: ' + size })).not.toHaveCount(0);
  await drawer.getByRole('button', { name: 'Đóng' }).click();
}
/** Signed in as this account on the checkout page, with the account's own cart loaded. */
async function expectAccount(page: Page, id: string) {
  await expect(page.locator('.checkout-form')).toBeVisible();
  await expectCartSize(page, id === A ? 'M' : 'L');
}

/** Another tab of this browser signs out: Supabase broadcasts SIGNED_OUT to every open tab. */
async function signOutElsewhere(context: BrowserContext) {
  const other = await context.newPage();
  await other.goto('/customer/account');
  await other.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(other).toHaveURL(/\/customer\/login$/);
  await other.close();
}
/** Another tab signs in with a password: Supabase broadcasts SIGNED_IN with the new session. */
async function signInElsewhere(context: BrowserContext, id: string) {
  const other = await context.newPage();
  await other.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({ json: sessionFor(id) }));
  // After login the helper tab is sent to '/'. Serve it a blank page: a second storefront would load and re-save
  // the account's cart in parallel (multi-tab cart writes are last-writer-wins, outside this test's scope).
  await other.route('http://127.0.0.1:3100/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>signed in</title>' }));
  await other.goto('/customer/login');
  await other.getByLabel('Email', { exact: true }).fill('fixture@example.test');
  await other.getByLabel('Mật khẩu', { exact: true }).fill('fixture-password');
  await other.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(other).toHaveURL('http://127.0.0.1:3100/');
  await other.close();
}
const accountLink = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Tài khoản', exact: true });
/** Switches the account of this tab without reloading it (the in-memory checkout state survives). */
async function switchTo(page: Page, id: string) {
  await signOutElsewhere(page.context());
  await expect(accountLink(page)).toHaveAttribute('href', '/customer/login');
  await signInElsewhere(page.context(), id);
  await expect(accountLink(page)).toHaveAttribute('href', '/customer/account');
  if (/\/thanhtoan$/.test(page.url())) await expectAccount(page, id);
}
/** Client-side navigation to checkout (a full page load would discard the in-memory attempts). */
async function checkoutInApp(page: Page, id: string) {
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  await page.getByRole('link', { name: 'XEM GIỎ HÀNG', exact: true }).click();
  await expect(page).toHaveURL(/\/giohang$/);
  await page.getByRole('link', { name: 'ĐẶT HÀNG', exact: true }).click();
  await expect(page).toHaveURL(/\/thanhtoan$/);
  await expectAccount(page, id);
}

/** Server processes the next `count` placements, but this tab never receives the responses. */
async function loseResponses(page: Page, count: number) {
  let remaining = count;
  await page.route(/\/rest\/v1\/rpc\/place_order_v(09|2)$/, async route => {
    if (route.request().method() !== 'POST' || remaining <= 0) { await route.continue(); return; }
    remaining -= 1;
    await route.fetch();
    await route.abort('connectionreset');
  });
}
/** Server processes the next placement now; this tab receives the response only after release(). */
async function holdNextResponse(page: Page) {
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  let used = false;
  let reached!: () => void;
  const processed = new Promise<void>(resolve => { reached = resolve; });
  await page.route(/\/rest\/v1\/rpc\/place_order_v(09|2)$/, async route => {
    if (route.request().method() !== 'POST' || used) { await route.continue(); return; }
    used = true;
    const response = await route.fetch();
    reached();
    await released;
    await route.fulfill({ response }).catch(() => undefined);
  });
  return { release, processed };
}
async function submitOnce(page: Page) {
  const settled = new Promise<void>(resolve => {
    const done = (request: { method(): string; url(): string }) => {
      if (request.method() !== 'POST' || !/\/rpc\/place_order_v(09|2)$/.test(request.url())) return;
      page.off('requestfinished', done); page.off('requestfailed', done); resolve();
    };
    page.on('requestfinished', done); page.on('requestfailed', done);
  });
  await submit(page).click();
  await settled;
  await expect(page.locator('.checkout-form button.solid', { hasText: 'Đang đặt hàng…' })).toHaveCount(0);
}
/** The customer keeps trying (recalculating when the form asks for it) until an order page opens. */
async function placeUntilDone(page: Page, who: string, coupon = '') {
  for (let attempt = 0; attempt < 4 && !/\/donhang\//.test(page.url()); attempt++) {
    if (await submit(page).isDisabled()) await quoteAndFill(page, who, coupon);
    await submitOnce(page);
    await page.waitForURL(/\/donhang\//, { timeout: 10000 }).catch(() => undefined);
  }
  await expect(page).toHaveURL(/\/donhang\//);
}
async function openAs(page: Page, id: string, who: string, coupon = '') {
  await setSessionCookies(page.context(), id);
  await page.goto('/thanhtoan');
  await expectAccount(page, id);
  await quoteAndFill(page, who, coupon);
}
/** Every placement was sent under the session of the account whose request key it carries. */
async function expectNoCrossAccountSend(request: APIRequestContext) {
  const sent = await sentPlacements(request);
  const owners = new Map<string, string>();
  for (const entry of sent) {
    const key = String(entry.body.p_request);
    expect(entry.uid, 'placement sent without a session').toBeTruthy();
    if (owners.has(key)) expect(entry.uid, 'request key ' + key + ' sent under two accounts').toBe(owners.get(key));
    owners.set(key, entry.uid!);
    expect(String(entry.body.p_address)).toBe('Address of ' + (entry.uid === A ? 'A' : 'B'));
  }
}

test('M1: A unknown, B fails, A returns and resends the same V1 request', async ({ page, request }) => {
  await openAs(page, A, 'A');
  await loseResponses(page, 1);
  await submitOnce(page);
  await expect(submit(page)).toHaveText(RESEND);
  const keyA = String((await sentPlacements(request))[0].body.p_request);
  await switchTo(page, B);
  await expect(submit(page)).not.toHaveText(RESEND);
  await quoteAndFill(page, 'B');
  await request.get(api + '/__fail_next_placement?message=' + encodeURIComponent('Không đủ tồn kho'));
  await submitOnce(page);
  await expect(alert(page)).toContainText('Không đủ tồn kho');
  await switchTo(page, A);
  await expect(submit(page)).toHaveText(RESEND);
  await placeUntilDone(page, 'A');
  expect(new Set((await sentPlacements(request)).filter(e => e.uid === A).map(e => e.body.p_request))).toEqual(new Set([keyA]));
  expect(await placements(request, A)).toHaveLength(1);
  expect(await placements(request, B)).toHaveLength(0);
  expect((await ledger(request)).stock).toBe(4);
  await expectNoCrossAccountSend(request);
});

test('M1: A unknown, B orders successfully, A returns and resends the same V1 request', async ({ page, request }) => {
  await openAs(page, A, 'A');
  await loseResponses(page, 1);
  await submitOnce(page);
  const keyA = String((await sentPlacements(request))[0].body.p_request);
  await switchTo(page, B);
  await quoteAndFill(page, 'B');
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\//);
  await switchTo(page, A);
  await checkoutInApp(page, A);
  await expect(submit(page)).toHaveText(RESEND);
  await placeUntilDone(page, 'A');
  expect(new Set((await sentPlacements(request)).filter(e => e.uid === A).map(e => e.body.p_request))).toEqual(new Set([keyA]));
  expect(await placements(request, A)).toHaveLength(1);
  expect(await placements(request, B)).toHaveLength(1);
  expect((await ledger(request)).stock).toBe(4);
  await expectNoCrossAccountSend(request);
});

test('M1: A (V2) and B (V1) each keep their own unresolved request', async ({ page, request }) => {
  await openAs(page, A, 'A', 'V2FIXTURE');
  await loseResponses(page, 2);
  await submitOnce(page);
  await switchTo(page, B);
  await expect(submit(page)).not.toHaveText(RESEND);
  await quoteAndFill(page, 'B');
  await submitOnce(page);
  await expect(submit(page)).toHaveText(RESEND);
  const [first, second] = await sentPlacements(request);
  expect(first.uid).toBe(A); expect(second.uid).toBe(B);
  await switchTo(page, A);
  await expect(submit(page)).toHaveText(RESEND);
  await placeUntilDone(page, 'A', 'V2FIXTURE');
  await switchTo(page, B);
  await checkoutInApp(page, B);
  await expect(submit(page)).toHaveText(RESEND);
  await placeUntilDone(page, 'B');
  const sent = await sentPlacements(request);
  for (const [uid, original] of [[A, first], [B, second]] as const)
    for (const entry of sent.filter(e => e.uid === uid)) expect(entry.body).toEqual(original.body);
  expect(await placements(request, A)).toEqual([expect.objectContaining({ version: 2 })]);
  expect(await placements(request, B)).toEqual([expect.objectContaining({ version: 1 })]);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
  await expectNoCrossAccountSend(request);
});

test('M1: switching A → B → A → B → A with failing B orders never replaces A\'s request', async ({ page, request }) => {
  test.slow(); // Four account switches, each through another tab.
  await openAs(page, A, 'A');
  await loseResponses(page, 1);
  await submitOnce(page);
  for (let round = 0; round < 2; round++) {
    await switchTo(page, B);
    await quoteAndFill(page, 'B');
    await request.get(api + '/__fail_next_placement?message=' + encodeURIComponent('Không đủ tồn kho'));
    await submitOnce(page);
    await switchTo(page, A);
    await expect(submit(page)).toHaveText(RESEND);
  }
  await placeUntilDone(page, 'A');
  expect(await placements(request, A)).toHaveLength(1);
  expect(new Set((await sentPlacements(request)).filter(e => e.uid === A).map(e => e.body.p_request)).size).toBe(1);
  await expectNoCrossAccountSend(request);
});

/**
 * Barrier on the page's own completion of a checkout click (CHECKOUT_COMPLETE_EVENT): arm() before the
 * response is released, then await reached() before asserting that the response changed nothing.
 */
async function armCompletion(page: Page) {
  await page.evaluate(name => {
    (window as unknown as { __checkoutDone: Promise<void> }).__checkoutDone =
      new Promise<void>(resolve => document.addEventListener(name, () => resolve(), { once: true }));
  }, 'scarlet-rose:checkout-complete');
  return { reached: () => page.evaluate(() => (window as unknown as { __checkoutDone: Promise<void> }).__checkoutDone) };
}

test('M1: A\'s response arriving while B is signed in leaves B\'s checkout and cart untouched', async ({ page, request }) => {
  await openAs(page, A, 'A');
  const held = await holdNextResponse(page);
  await submit(page).click();
  await held.processed;
  await switchTo(page, B);
  await quoteAndFill(page, 'B');
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  await expect(page).toHaveURL(/\/thanhtoan$/);
  await expectCartSize(page, 'L');
  await expect(alert(page)).toHaveText('');
  await expect(submit(page)).toBeEnabled();
  await expect(submit(page)).not.toHaveText(RESEND);
  expect(sizes(await storedCart(request, B))).toEqual(['L']);
  expect(await placements(request, A)).toHaveLength(1);
  // Back on A: the committed order is reported and its ordered line leaves A's cart; no second order.
  await signOutElsewhere(page.context());
  await signInElsewhere(page.context(), A);
  await expect(alert(page)).toContainText('Đơn hàng bạn gửi trước đó đã được tạo thành công');
  await expect(submit(page)).not.toHaveText(RESEND);
  await expect(page.getByRole('button', { name: 'Giỏ hàng', exact: true })).not.toContainText('1');
  await expect.poll(async () => sizes(await storedCart(request, A))).toEqual([]);
  expect(sizes(await storedCart(request, B))).toEqual(['L']);
  expect(await placements(request, A)).toHaveLength(1);
  await expectNoCrossAccountSend(request);
});

test('M1: B\'s response arriving while A is signed in leaves A\'s checkout untouched', async ({ page, request }) => {
  await openAs(page, B, 'B');
  const held = await holdNextResponse(page);
  await submit(page).click();
  await held.processed;
  await switchTo(page, A);
  await quoteAndFill(page, 'A');
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  await expect(page).toHaveURL(/\/thanhtoan$/);
  await expectCartSize(page, 'M');
  await expect(alert(page)).toHaveText('');
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\//);
  expect(await placements(request, A)).toHaveLength(1);
  expect(await placements(request, B)).toHaveLength(1);
  await expectNoCrossAccountSend(request);
});

test('M1: the session ending while a request is in flight keeps it for the same account', async ({ page, request }) => {
  await openAs(page, A, 'A');
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  let first = true;
  await page.route(/\/rest\/v1\/rpc\/place_order_v09$/, async route => {
    if (route.request().method() !== 'POST' || !first) { await route.continue(); return; }
    first = false;
    await route.fetch();
    await released;
    await route.abort('connectionreset').catch(() => undefined);
  });
  await submit(page).click();
  await signOutElsewhere(page.context());
  release();
  await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true }).first()).toBeVisible();
  await signInElsewhere(page.context(), A);
  await expectAccount(page, A);
  await expect(submit(page)).toHaveText(RESEND);
  await placeUntilDone(page, 'A');
  expect(await placements(request, A)).toHaveLength(1);
  expect(new Set((await sentPlacements(request)).map(e => e.body.p_request)).size).toBe(1);
});

test('a new product added while the order is in flight stays in the cart', async ({ page, request }) => {
  await openAs(page, A, 'A');
  const held = await holdNextResponse(page);
  await submit(page).click();
  await held.processed;
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  await page.locator('.cartline-info a').first().click();
  await expect(page).toHaveURL(/\/sanpham\/1/);
  await page.locator('.sizes').getByRole('button', { name: 'S', exact: true }).click();
  await page.getByRole('button', { name: 'THÊM VÀO GIỎ', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Giỏ hàng', exact: true })).toContainText('2');
  await expect.poll(async () => sizes(await storedCart(request, A))).toEqual(['M', 'S']);
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  // The checkout that sent the order unmounted (the customer moved on to a product page): it settles the
  // cart but no longer navigates (round 5, invariant I4); the order is reported on the next checkout.
  await expect.poll(async () => (await placements(request, A)).length).toBe(1);
  await expect(page).toHaveURL(/\/sanpham\/1/);
  await expect(page.getByRole('button', { name: 'Giỏ hàng', exact: true })).toContainText('1');
  // The drawer opened by the add is still open (no navigation closed it).
  const drawer = page.getByRole('complementary', { name: 'Giỏ hàng' });
  await expect(drawer.getByText('Size: S')).toBeVisible();
  await expect(drawer.getByText('Size: M')).toHaveCount(0);
  await expect.poll(async () => sizes(await storedCart(request, A))).toEqual(['S']);
  expect(await placements(request, A)).toHaveLength(1);
});

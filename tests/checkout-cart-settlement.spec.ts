import { expect, test, type APIRequestContext, type BrowserContext, type Page, type Route } from '@playwright/test';
import { sessionFor, setSessionCookies } from './support/auth-fixture';

// Phase 1D round 5 (Q1, Q2, N3): completion effects and cart settlement must survive page remounts
// (the [[...slug]] page remounts on client navigation) and account switches, and the cart must only be
// considered settled once the backend stored it. Request and response order is controlled with routes;
// backend state is read back from the isolated fixture, never inferred from timing.
test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local fixture backend.');
const api = 'http://127.0.0.1:3101';
const A = '00000000-0000-4000-8000-000000000001';
const B = '00000000-0000-4000-8000-000000000002';
test.beforeEach(async ({ request }) => { await request.get(api + '/__reset'); });

type Line = { id: number; size: string; qty: number };
type Logged = { method: string; path: string; body: Record<string, unknown>; uid?: string };
const placements = async (request: APIRequestContext, uid: string) =>
  ((await (await request.get(api + '/__checkout_ledger')).json()).placements as { key: string }[]).filter(p => p.key.startsWith(uid + ':'));
const logged = async (request: APIRequestContext) => (await (await request.get(api + '/__requests')).json()) as Logged[];
/** The cart the backend stores for an account, read with that account's own token. */
const storedCart = async (request: APIRequestContext, id: string): Promise<Line[]> => {
  const rows = await (await request.get(api + '/rest/v1/customer_state?select=*&user_id=eq.' + id, { headers: { Authorization: 'Bearer ' + sessionFor(id).access_token } })).json();
  return (Array.isArray(rows) ? rows[0] : rows).cart;
};
const summary = (cart: Line[]) => cart.map(line => line.id + line.size + 'x' + line.qty).sort();
const expectStored = (request: APIRequestContext, id: string, expected: string[]) =>
  expect.poll(async () => summary(await storedCart(request, id)), { timeout: 20000 }).toEqual(expected);

const submit = (page: Page) => page.locator('.checkout-form button.solid');
const calculate = (page: Page) => page.getByRole('button', { name: 'Tính tổng thanh toán', exact: true });
const cartButton = (page: Page) => page.getByRole('button', { name: 'Giỏ hàng', exact: true });
const drawer = (page: Page) => page.getByRole('complementary', { name: 'Giỏ hàng' });
const accountLink = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Tài khoản', exact: true });

/** The cart shown by the page, read from the drawer. */
async function shownCart(page: Page) {
  await cartButton(page).click();
  const lines = await drawer(page).locator('.cartline').evaluateAll(nodes => nodes.map(node => ({
    size: (node.querySelector('.cartline-meta span')?.textContent || '').replace('Size: ', ''),
    qty: Number(node.querySelector('.quantity span')?.textContent || 0),
  })));
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
  return lines.map(line => line.size + 'x' + line.qty).sort();
}
async function openAs(page: Page, id: string, coupon = '') {
  await setSessionCookies(page.context(), id);
  await page.goto('/thanhtoan');
  await expect(page.locator('.checkout-form')).toBeVisible();
  await fillAndQuote(page, id, coupon);
}
async function fillAndQuote(page: Page, id: string, coupon = '') {
  await page.getByPlaceholder('Họ và tên').fill('Fixture ' + id.slice(-1));
  await page.getByPlaceholder('Số điện thoại').fill('090000000' + id.slice(-1));
  await page.getByPlaceholder('Số nhà, đường, phường/xã, tỉnh/thành').fill('Address of ' + id.slice(-1));
  await page.getByPlaceholder('Nhập mã nếu có').fill(coupon);
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
}
/** Client-side navigation to the product page of the first cart line: the page (and its hooks) remount. */
async function toProductInApp(page: Page) {
  await cartButton(page).click();
  await drawer(page).locator('.cartline-info a').first().click();
  await expect(page).toHaveURL(/\/sanpham\//);
}
/** Client-side navigation to checkout through the cart page. */
async function toCheckoutInApp(page: Page) {
  await cartButton(page).click();
  await page.getByRole('link', { name: 'XEM GIỎ HÀNG', exact: true }).click();
  await expect(page).toHaveURL(/\/giohang$/);
  await page.getByRole('link', { name: 'ĐẶT HÀNG', exact: true }).click();
  await expect(page).toHaveURL(/\/thanhtoan$/);
}
async function addSize(page: Page, size: string) {
  await page.locator('.sizes').getByRole('button', { name: size, exact: true }).click();
  await page.getByRole('button', { name: 'THÊM VÀO GIỎ', exact: true }).click();
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
}

async function signOutElsewhere(context: BrowserContext) {
  const other = await context.newPage();
  await other.goto('/customer/account');
  await other.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(other).toHaveURL(/\/customer\/login$/);
  await other.close();
}
async function signInElsewhere(context: BrowserContext, id: string) {
  const other = await context.newPage();
  await other.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({ json: sessionFor(id) }));
  // The helper tab lands on a blank page: a second storefront would load and re-save the account's cart in
  // parallel (multi-tab cart writes are last-writer-wins; a documented limitation outside these tests).
  await other.route('http://127.0.0.1:3100/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>signed in</title>' }));
  await other.goto('/customer/login');
  await other.getByLabel('Email', { exact: true }).fill('fixture@example.test');
  await other.getByLabel('Mật khẩu', { exact: true }).fill('fixture-password');
  await other.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(other).toHaveURL('http://127.0.0.1:3100/');
  await other.close();
}
/** Switches this tab's account without reloading it. */
async function switchTo(page: Page, id: string) {
  await signOutElsewhere(page.context());
  await expect(accountLink(page)).toHaveAttribute('href', '/customer/login');
  await signInElsewhere(page.context(), id);
  await expect(accountLink(page)).toHaveAttribute('href', '/customer/account');
}

/** The server processes the next order placement now; this tab receives the response only on release(). */
async function holdPlacement(page: Page) {
  let release!: () => void; let reached!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  const processed = new Promise<void>(resolve => { reached = resolve; });
  let used = false;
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
/** Fails the next `count` cart saves of this tab: 'error' answers 500 without storing; 'lost' stores, then drops the response. */
async function breakCartSaves(page: Page, count: number, mode: 'error' | 'lost') {
  let remaining = count;
  await page.route('**/rest/v1/customer_state*', async (route: Route) => {
    if (route.request().method() !== 'POST' || remaining <= 0) { await route.continue(); return; }
    remaining -= 1;
    if (mode === 'error') { await route.fulfill({ status: 500, json: { message: 'Synthetic save failure' } }); return; }
    await route.fetch();
    await route.abort('connectionreset');
  });
  return () => remaining;
}
/** Every cart write was sent under the session of the account whose cart it carries. */
async function expectNoCrossAccountCartWrite(request: APIRequestContext) {
  for (const entry of (await logged(request)).filter(e => e.method === 'POST' && e.path.endsWith('/customer_state')))
    expect(entry.body.user_id, 'cart of ' + entry.body.user_id + ' sent under ' + entry.uid).toBe(entry.uid);
}

test('Q1: a delayed success after unmount and an account switch never touches the other account', async ({ page, request }) => {
  await openAs(page, A);
  const held = await holdPlacement(page);
  await submit(page).click();
  await held.processed;
  await toProductInApp(page);
  await switchTo(page, B);
  const at = page.url();
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  expect(await placements(request, A)).toHaveLength(1);
  await expect(page.getByRole('button', { name: 'Đang đặt hàng…' })).toHaveCount(0);
  await expect(page).toHaveURL(at);
  expect(await shownCart(page)).toEqual(['Lx1']);
  await expectStored(request, B, ['2Lx1']);
  // A's order is settled in A's own cart and reported to A when A returns.
  await switchTo(page, A);
  await expectStored(request, A, []);
  expect(await shownCart(page)).toEqual([]);
  await addSize(page, 'S');
  await toCheckoutInApp(page);
  await expect(page.locator('.checkout-form').getByRole('alert')).toContainText('Đơn hàng bạn gửi trước đó đã được tạo thành công');
  expect(await placements(request, A)).toHaveLength(1);
  await expectNoCrossAccountCartWrite(request);
});

test('Q1: a delayed V2 success after a remount of the same account settles the cart without stale navigation', async ({ page, request }) => {
  await openAs(page, A, 'V2FIXTURE');
  const held = await holdPlacement(page);
  await submit(page).click();
  await held.processed;
  await toProductInApp(page);
  const at = page.url();
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  await expectStored(request, A, []);
  await expect(page).toHaveURL(at);
  expect(await shownCart(page)).toEqual([]);
  expect(await (await request.get(api + '/__checkout_ledger')).json()).toMatchObject({ redemptions: 1, stock: 4 });
  await addSize(page, 'S');
  await toCheckoutInApp(page);
  await expect(page.locator('.checkout-form').getByRole('alert')).toContainText('Đơn hàng bạn gửi trước đó đã được tạo thành công');
  await expectStored(request, A, ['1Sx1']);
});

test('Q2: a cart edit followed at once by navigation is kept in the UI and stored', async ({ page, request }) => {
  await page.clock.install();
  await setSessionCookies(page.context(), A);
  await page.goto('/thanhtoan');
  await expect(page.locator('.checkout-form')).toBeVisible();
  await expectStored(request, A, ['1Mx1']);
  // Freeze page timers: the 250 ms save debounce cannot fire until the page has navigated (remounted).
  await page.clock.pauseAt(Date.now() + 60_000);
  await cartButton(page).click();
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await drawer(page).locator('.cartline-info a').first().click();
  await expect(page).toHaveURL(/\/sanpham\//);
  const saves = async () => (await logged(request)).filter(e => e.method === 'POST' && e.path.endsWith('/customer_state')).length;
  expect(await saves(), 'no save before the checkout page unmounted').toBe(0);
  expect(summary(await storedCart(request, A))).toEqual(['1Mx1']);
  await page.clock.resume();
  expect(await shownCart(page)).toEqual(['Mx2']);
  await expectStored(request, A, ['1Mx2']);
});

test('Q2: a failed cart save is retried until the backend stores the cart', async ({ page, request }) => {
  await setSessionCookies(page.context(), A);
  await page.goto('/thanhtoan');
  await expect(page.locator('.checkout-form')).toBeVisible();
  const left = await breakCartSaves(page, 1, 'error');
  await cartButton(page).click();
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await expect.poll(left).toBe(0);
  await expectStored(request, A, ['1Mx2']);
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
  await toProductInApp(page);
  expect(await shownCart(page)).toEqual(['Mx2']);
});

test('Q2: a stored cart save whose response is lost is retried without letting an older snapshot win', async ({ page, request }) => {
  await setSessionCookies(page.context(), A);
  await page.goto('/thanhtoan');
  await expect(page.locator('.checkout-form')).toBeVisible();
  const left = await breakCartSaves(page, 1, 'lost');
  await cartButton(page).click();
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await expect.poll(left).toBe(0);
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await expectStored(request, A, ['1Mx3']);
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
  await toProductInApp(page);
  expect(await shownCart(page)).toEqual(['Mx3']);
  await expectStored(request, A, ['1Mx3']);
});

test('Q2: settlement is retried across repeated save failures and only then completes', async ({ page, request }) => {
  await openAs(page, A);
  const left = await breakCartSaves(page, 3, 'error');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\//);
  await expect.poll(left, { timeout: 20000 }).toBe(0);
  await expectStored(request, A, []);
  expect(await shownCart(page)).toEqual([]);
  expect(await placements(request, A)).toHaveLength(1);
});

test('N3: a variant deleted and added again while the order is in flight is kept', async ({ page, request }) => {
  await openAs(page, A);
  const held = await holdPlacement(page);
  await submit(page).click();
  await held.processed;
  await toProductInApp(page);
  await cartButton(page).click();
  await drawer(page).getByRole('button', { name: 'Xóa' }).click();
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
  await addSize(page, 'M');
  await expectStored(request, A, ['1Mx1']);
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  expect(await placements(request, A)).toHaveLength(1);
  await expect(page.getByText('Đang đặt hàng…')).toHaveCount(0);
  await toCheckoutInApp(page);
  await expect(page.locator('.checkout-form').getByRole('alert')).toContainText('Đơn hàng bạn gửi trước đó đã được tạo thành công');
  expect(await shownCart(page)).toEqual(['Mx1']);
  await expectStored(request, A, ['1Mx1']);
});

test('Q2: an account switch while a cart save is in flight never sends one account\'s cart under another', async ({ page, request }) => {
  await setSessionCookies(page.context(), A);
  await page.goto('/thanhtoan');
  await expect(page.locator('.checkout-form')).toBeVisible();
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  let held = false;
  await page.route('**/rest/v1/customer_state*', async route => {
    if (route.request().method() !== 'POST' || held) { await route.continue(); return; }
    held = true;
    const response = await route.fetch();
    await released;
    await route.fulfill({ response }).catch(() => undefined);
  });
  await cartButton(page).click();
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await expect.poll(() => held).toBe(true);
  await drawer(page).getByRole('button', { name: 'Tăng số lượng' }).click();
  await drawer(page).getByRole('button', { name: 'Đóng' }).click();
  await switchTo(page, B);
  release();
  expect(await shownCart(page)).toEqual(['Lx1']);
  await switchTo(page, A);
  await expectStored(request, A, ['1Mx3']);
  expect(await shownCart(page)).toEqual(['Mx3']);
  expect(summary(await storedCart(request, B))).toEqual(['2Lx1']);
  await expectNoCrossAccountCartWrite(request);
});

test('remounting many times around an order settles it exactly once', async ({ page, request }) => {
  await openAs(page, A);
  await toProductInApp(page);
  await addSize(page, 'S');
  await toCheckoutInApp(page);
  await fillAndQuote(page, A);
  const held = await holdPlacement(page);
  await submit(page).click();
  await held.processed;
  for (let round = 0; round < 3; round++) { await toProductInApp(page); await toCheckoutInApp(page); }
  const completion = await armCompletion(page);
  held.release();
  await completion.reached();
  await expectStored(request, A, []);
  expect(await shownCart(page)).toEqual([]);
  await expect(page).toHaveURL(/\/thanhtoan$/);
  expect(await placements(request, A)).toHaveLength(1);
  await expect.poll(async () => (await logged(request)).filter(e => e.method === 'POST' && /place_order/.test(e.path)).length).toBe(1);
});

// F1 (round 6): an order notice is acknowledged only once the order page displayed that very order for its
// own signed-in account; loading, failed, empty, foreign or late order reads keep the notice.
const notice = (page: Page) => page.locator('.checkout-form').getByRole('alert');
const NOTICE = 'Đơn hàng bạn gửi trước đó đã được tạo thành công';
/** From an order page, client-side: home → first product → add a size → checkout. */
async function toCheckoutWithItem(page: Page) {
  await page.getByRole('link', { name: 'Tiếp tục mua sắm', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:3100/');
  await page.locator('a.name').first().click();
  await expect(page).toHaveURL(/\/sanpham\//);
  await addSize(page, 'S');
  await toCheckoutInApp(page);
}
/**
 * Answers every order-list read of this tab with `answer` ('hold': each read is fetched, then held until
 * release()). Every read is controlled because development React runs effects twice.
 */
async function controlOrdersRead(page: Page, answer: 'error' | 'empty' | 'hold') {
  let release!: () => void; let reached!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  const arrived = new Promise<void>(resolve => { reached = resolve; });
  const pending: Promise<void>[] = [];
  await page.route('**/rest/v1/orders?*', route => {
    if (route.request().method() !== 'GET') return route.continue();
    reached();
    const handled = (async () => {
      if (answer === 'error') await route.fulfill({ status: 500, json: { message: 'Synthetic order read failure' } });
      else if (answer === 'empty') await route.fulfill({ json: [] });
      else { const response = await route.fetch(); await released; await route.fulfill({ response }).catch(() => undefined); }
    })();
    pending.push(handled);
    return handled;
  });
  /** Every read so far was answered. */
  const done = async () => { await Promise.all(pending); };
  return { release, arrived, done };
}

test('F1: a failed order read keeps the order notice', async ({ page }) => {
  await openAs(page, A);
  const read = await controlOrdersRead(page, 'error');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\//);
  await read.done();
  await expect(page.getByText('Không thể tải đơn hàng.')).toBeVisible();
  await toCheckoutWithItem(page);
  await expect(notice(page)).toContainText(NOTICE);
});

test('F1: an order read that finds no order keeps the order notice', async ({ page }) => {
  await openAs(page, A);
  const read = await controlOrdersRead(page, 'empty');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\//);
  await read.done();
  await expect(page.getByText('Không tìm thấy đơn hàng.')).toBeVisible();
  await toCheckoutWithItem(page);
  await expect(notice(page)).toContainText(NOTICE);
});

test('F1: leaving while the order is still loading keeps the notice, also after the late response', async ({ page }) => {
  await openAs(page, A);
  const read = await controlOrdersRead(page, 'hold');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\//);
  await read.arrived;
  await expect(page.getByText('Đang tải…')).toBeVisible();
  await toCheckoutWithItem(page);
  read.release();
  await read.done();
  await expect(notice(page)).toContainText(NOTICE);
  await calculate(page).click();
  await expect(notice(page)).toHaveText('');
});

test('F1: the V2 order displayed on its own order page is acknowledged', async ({ page }) => {
  await openAs(page, A, 'V2FIXTURE');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\/20000000-/);
  const id = page.url().split('/').pop()!;
  await expect(page.locator('.order-details')).toBeVisible();
  await expect(page.locator('.order-details')).toContainText(id);
  await toCheckoutWithItem(page);
  await expect(page.locator('.checkout-form')).toBeVisible();
  await expect(notice(page)).toHaveText('');
});

test('F1: an order read answered after an account switch acknowledges nothing for either account', async ({ page }) => {
  await openAs(page, A);
  const read = await controlOrdersRead(page, 'hold');
  await submit(page).click();
  await expect(page).toHaveURL(/\/donhang\//);
  await read.arrived;
  await switchTo(page, B);
  await expect(page.getByText('Đang tải…')).toBeVisible();
  read.release();
  await read.done();
  await expect(page.getByText('Không tìm thấy đơn hàng.')).toBeVisible();
  await toCheckoutWithItem(page);
  await expect(notice(page)).toHaveText('');
  await switchTo(page, A);
  await expect(notice(page)).toContainText(NOTICE);
});

test('R5-1: only catalog products show as favorites; the stored wishlist keeps unknown ids', async ({ page, request }) => {
  const token = { Authorization: 'Bearer ' + sessionFor(A).access_token };
  await request.post(api + '/rest/v1/customer_state', { headers: token, data: { user_id: A, cart: [], wishlist: [2, 999] } });
  const wishlist = async (id: string) => {
    const rows = await (await request.get(api + '/rest/v1/customer_state?select=*&user_id=eq.' + id, { headers: { Authorization: 'Bearer ' + sessionFor(id).access_token } })).json();
    return (Array.isArray(rows) ? rows[0] : rows).wishlist as number[];
  };
  await setSessionCookies(page.context(), A);
  await page.goto('/sanpham/2');
  const heart = page.locator('button.outline.inline[aria-label="Yêu thích"]');
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  // Remount (client navigation) and toggle another product: the unknown id stays stored, untouched.
  await page.getByRole('link', { name: 'SCARLET ROSE', exact: true }).first().click();
  await page.locator('a.name[href="/sanpham/1"]').first().click();
  await expect(page).toHaveURL(/\/sanpham\/1/);
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => wishlist(A)).toEqual([2, 999, 1]);
  // Another account sees only its own favorites.
  await switchTo(page, B);
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  expect(await wishlist(B)).toEqual([2]);
});

import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { setSessionCookies } from './support/auth-fixture';

// Phase 1D R1: an order whose outcome is unknown must be recovered with the original request
// (same key, payload and pricing revision), never replaced by a new order.
test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local fixture backend.');
const api = 'http://127.0.0.1:3101';
test.beforeEach(async ({ request }) => { await request.get(api + '/__reset'); });

type Ledger = { placements: { key: string; id: string; version: number }[]; redemptions: number; stock: number };
type Logged = { method: string; path: string; body: Record<string, unknown> };
const ledger = async (request: APIRequestContext): Promise<Ledger> => (await request.get(api + '/__checkout_ledger')).json();
const placementsSent = async (request: APIRequestContext, rpc: string) =>
  ((await (await request.get(api + '/__requests')).json()) as Logged[]).filter(entry => entry.method === 'POST' && entry.path.endsWith('/rpc/' + rpc)).map(entry => entry.body);

const submit = (page: Page) => page.locator('.checkout-form button.solid');
const calculate = (page: Page) => page.getByRole('button', { name: 'Tính tổng thanh toán', exact: true });
const alert = (page: Page) => page.locator('.checkout-form').getByRole('alert');

async function openCheckout(page: Page, coupon = 'V2FIXTURE') {
  await setSessionCookies(page.context(), '00000000-0000-4000-8000-000000000001');
  await page.goto('/thanhtoan');
  await page.getByPlaceholder('Họ và tên').fill('Fixture Customer');
  await page.getByPlaceholder('Số điện thoại').fill('0900000000');
  await page.getByPlaceholder('Số nhà, đường, phường/xã, tỉnh/thành').fill('Fixture address');
  await page.getByPlaceholder('Nhập mã nếu có').fill(coupon);
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
}

/** The server processes the first `count` placements, but the browser never receives the response. */
async function loseResponses(page: Page, rpc: string, count: number) {
  let remaining = count;
  await page.route('**/rest/v1/rpc/' + rpc, async route => {
    if (route.request().method() !== 'POST' || remaining <= 0) { await route.continue(); return; }
    remaining -= 1;
    await route.fetch();
    await route.abort('connectionreset');
  });
}

/** One submit, waiting until its placement request settles (response or lost response). */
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

/** A persistent customer: recalculate when the form demands it and submit until an order page opens. */
async function customerRetriesUntilPlaced(page: Page) {
  for (let attempt = 0; attempt < 4 && !/\/donhang\//.test(page.url()); attempt++) {
    if (await submit(page).isDisabled()) { await calculate(page).click(); await expect(submit(page)).toBeEnabled(); }
    await submitOnce(page);
    await page.waitForURL(/\/donhang\//, { timeout: 2000 }).catch(() => undefined);
  }
  await expect(page).toHaveURL(/\/donhang\//);
}

function expectOneImmutableRequest(bodies: Record<string, unknown>[], count: number) {
  expect(bodies).toHaveLength(count);
  for (const body of bodies) expect(body).toEqual(bodies[0]);
  expect(bodies[0].p_quote_revision).toMatch(/^[a-f0-9]{64}$/);
}

test('lost response, then Recalculate and resubmit recovers the original V2 order', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 1);
  await submitOnce(page);
  expect((await ledger(request)).placements).toHaveLength(1);
  // The committed order changed stock, so a new quote carries a different pricing revision.
  const quoted = page.waitForResponse(response => response.url().endsWith('/rpc/quote_checkout'));
  await calculate(page).click();
  const fresh = await (await quoted).json();
  expect(fresh.pricing_revision).not.toEqual((await placementsSent(request, 'place_order_v2'))[0].p_quote_revision);
  await customerRetriesUntilPlaced(page);
  expect((await ledger(request)).placements).toHaveLength(1);
  const sent = await placementsSent(request, 'place_order_v2');
  expectOneImmutableRequest(sent, sent.length);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
});

test('repeated lost responses keep retrying the same request until it resolves', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 2);
  await submitOnce(page);
  await submitOnce(page);
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
  expectOneImmutableRequest(await placementsSent(request, 'place_order_v2'), 3);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
  expect((await ledger(request)).placements).toHaveLength(1);
});

test('an expired pricing window after the first success still recovers the original order', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 1);
  await submitOnce(page);
  await request.get(api + '/__advance_pricing_window');
  await calculate(page).click();
  await customerRetriesUntilPlaced(page);
  const sent = await placementsSent(request, 'place_order_v2');
  expectOneImmutableRequest(sent, sent.length);
  expect((await ledger(request)).placements).toHaveLength(1);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
});

test('editing then restoring the cart does not replace an unresolved request', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 1);
  await submitOnce(page);
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  const drawer = page.getByRole('complementary', { name: 'Giỏ hàng' });
  await drawer.getByRole('button', { name: 'Tăng số lượng' }).click();
  await expect(drawer.getByText('2', { exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Giảm số lượng' }).click();
  await expect(drawer.getByText('1', { exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Đóng' }).click();
  await calculate(page).click();
  await customerRetriesUntilPlaced(page);
  const sent = await placementsSent(request, 'place_order_v2');
  expectOneImmutableRequest(sent, sent.length);
  expect((await ledger(request)).placements).toHaveLength(1);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
});

test('an unknown outcome is shown as unresolved and offers to resend the same request', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 1);
  await submitOnce(page);
  await expect(alert(page)).toContainText('Chưa xác định được kết quả');
  await expect(submit(page)).toHaveText('Gửi lại yêu cầu đặt hàng');
  await page.getByPlaceholder('Nhập mã nếu có').fill('');
  await expect(submit(page)).toBeEnabled();
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
  expectOneImmutableRequest(await placementsSent(request, 'place_order_v2'), 2);
  expect((await ledger(request)).placements).toHaveLength(1);
});

test('a payload mismatch is reported as an existing request', async ({ page, request }) => {
  await openCheckout(page);
  await request.get(api + '/__fail_next_placement?message=IDEMPOTENCY_PAYLOAD_MISMATCH');
  await submitOnce(page);
  await expect(alert(page)).toContainText('Đơn hàng của bạn');
  await expect(submit(page)).toHaveText('Gửi lại yêu cầu đặt hàng');
});

test('double submit of a V2 order sends one request', async ({ page, request }) => {
  await openCheckout(page);
  await page.locator('.checkout-form').evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page).toHaveURL(/\/donhang\//);
  expect(await placementsSent(request, 'place_order_v2')).toHaveLength(1);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
});

test('a server-confirmed business failure ends the attempt and a new quote gets a new request', async ({ page, request }) => {
  await openCheckout(page);
  await request.get(api + '/__fail_next_placement?message=QUOTE_CHANGED');
  await submitOnce(page);
  await expect(alert(page)).toContainText('Giá hoặc điều kiện ưu đãi đã thay đổi');
  await expect(submit(page)).toBeDisabled();
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
  const sent = await placementsSent(request, 'place_order_v2');
  expect(sent).toHaveLength(2);
  expect(sent[1].p_request).not.toEqual(sent[0].p_request);
  expect((await ledger(request)).placements).toHaveLength(1);
});

test('a payload mismatch for the same request key never switches to a new key', async ({ page, request }) => {
  await openCheckout(page);
  await request.get(api + '/__fail_next_placement?message=IDEMPOTENCY_PAYLOAD_MISMATCH');
  await submitOnce(page);
  await calculate(page).click();
  await customerRetriesUntilPlaced(page);
  const sent = await placementsSent(request, 'place_order_v2');
  expectOneImmutableRequest(sent, sent.length);
  expect((await ledger(request)).placements).toHaveLength(1);
});

test('legacy V1 checkout recovers a lost response with the same request', async ({ page, request }) => {
  await openCheckout(page, '');
  await loseResponses(page, 'place_order_v09', 1);
  await submitOnce(page);
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\/10000000-0000-4000-8000-000000000001$/);
  const sent = await placementsSent(request, 'place_order_v09');
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual(sent[0]);
  expect(sent[0]).not.toHaveProperty('p_quote_revision');
  expect((await ledger(request)).placements).toEqual([expect.objectContaining({ version: 1 })]);
  expect((await ledger(request)).stock).toBe(4);
});

test('a delayed original that commits after a rejected retry cannot produce a second order (N2)', async ({ page, request }) => {
  await openCheckout(page);
  // The first send never reaches the server yet: the browser sees a reset, the request is held "in transit".
  let held: { url: string; headers: Record<string, string>; body: string } | undefined;
  await page.route('**/rest/v1/rpc/place_order_v2', async route => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    if (!held) { held = { url: route.request().url(), headers: route.request().headers(), body: route.request().postData() || '' }; await route.abort('connectionreset'); return; }
    await route.continue();
  });
  await submitOnce(page);
  await expect(submit(page)).toHaveText('Gửi lại yêu cầu đặt hàng');
  // The identical retry is rejected after an empty key lookup (e.g. the quote moved on).
  await request.get(api + '/__fail_next_placement?message=QUOTE_CHANGED');
  await submitOnce(page);
  await expect(alert(page)).toContainText('Giá hoặc điều kiện ưu đãi đã thay đổi');
  // Now the delayed original arrives and commits.
  const delayed = await request.post(held!.url, { headers: held!.headers, data: held!.body });
  expect(delayed.ok()).toBe(true);
  expect((await ledger(request)).placements).toHaveLength(1);
  // The customer requotes and orders again: same key, new payload, so the server reports the existing order
  // (IDEMPOTENCY_PAYLOAD_MISMATCH). M2: the client then recovers that order by resending the payloads it
  // actually sent under the key, instead of leaving the customer stuck.
  await calculate(page).click();
  await expect(submit(page)).toBeEnabled();
  await submit(page).click();
  const delayedId = (await delayed.json()) as string;
  await expect(page).toHaveURL(new RegExp('/donhang/' + delayedId + '$'));
  const sent = await placementsSent(request, 'place_order_v2');
  const original = JSON.parse(held!.body);
  expect(new Set(sent.map(body => body.p_request))).toEqual(new Set([original.p_request]));
  expect(sent.at(-1)).toEqual(original);
  expect((await ledger(request)).placements).toHaveLength(1);
  expect(await ledger(request)).toMatchObject({ redemptions: 1, stock: 4 });
});

test('a pre-lookup authorization rejection after a lost response keeps the request unresolved (N1)', async ({ page, request }) => {
  await openCheckout(page);
  await loseResponses(page, 'place_order_v2', 1);
  await submitOnce(page);
  await request.get(api + '/__fail_next_placement?message=NOT_ELIGIBLE');
  await submitOnce(page);
  await expect(submit(page)).toHaveText('Gửi lại yêu cầu đặt hàng');
  await submitOnce(page);
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
  const sent = await placementsSent(request, 'place_order_v2');
  expect(new Set(sent.map(body => body.p_request)).size).toBe(1);
  expect((await ledger(request)).placements).toHaveLength(1);
});

test('cart edits made while an order is in flight survive its success (N3)', async ({ page, request }) => {
  await openCheckout(page);
  let release!: () => void;
  const released = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/rest/v1/rpc/place_order_v2', async route => {
    if (route.request().method() !== 'POST') { await route.continue(); return; }
    const response = await route.fetch();
    await released;
    await route.fulfill({ response });
  });
  await submit(page).click();
  await expect(submit(page)).toHaveText('Đang đặt hàng…');
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  const drawer = page.getByRole('complementary', { name: 'Giỏ hàng' });
  await drawer.getByRole('button', { name: 'Tăng số lượng' }).click();
  await expect(drawer.getByText('2', { exact: true })).toBeVisible();
  await drawer.getByRole('button', { name: 'Đóng' }).click();
  release();
  await expect(page).toHaveURL(/\/donhang\/20000000-0000-4000-8000-000000000001$/);
  await expect(page.getByRole('button', { name: 'Giỏ hàng', exact: true })).toContainText('2');
  expect((await ledger(request)).placements).toHaveLength(1);
});

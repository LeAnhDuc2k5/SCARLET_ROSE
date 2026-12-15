// Client side of the order-request idempotency contract (place_order_v09 / place_order_v2).
// The database resolves a request key under its advisory lock BEFORE any pricing, stock or voucher check:
// an existing order is returned only for the identical payload (and, for V2, the identical pricing revision),
// and public.orders is UNIQUE(user_id, request_id), so one key can never own more than one order per account.
//
// Rules derived from that contract:
// 1. While a send's outcome is unknown, only that exact request (key, payload, revision) is resent.
// 2. Once any send of a key had an unknown outcome, that key stays reserved: a send of it may still be delayed
//    in transit and commit later, so a later order must reuse the key, never a fresh one. A confirmed failure
//    of the last payload then allows a NEW payload, but only under the SAME key.
// 3. IDEMPOTENCY_PAYLOAD_MISMATCH proves an order exists for the key. It was created by one of the payloads
//    this page actually sent under the key, so resending those payloads recovers its id; a resend can never
//    create an order because the key already owns one. Only that success ends the attempt.
// 4. Attempts belong to the account that sent them (one per uid). Another account's sends, successes or
//    failures can never read, replace or end them, and a payload is only ever sent under its own account.
import type { CartLine } from '../cart/types';
import type { CheckoutFailure, CheckoutReason } from '../commerce/pricing-contract';

export type PlaceOrderParams = {
  p_request: string; p_recipient: string; p_phone: string; p_address: string; p_note: string;
  p_lines: CartLine[]; p_coupon: string; p_expected_total: number; p_quote_revision?: string;
};
type Payload = Readonly<PlaceOrderParams>;

/**
 * The order attempt of one account. No attempt = idle.
 * - sending: a send of `params` is in flight.
 * - unknown: the outcome of `params` is unknown; it is the only request that may be sent.
 * - reserved: a send of `key` was ambiguous and `params` was confirmed to fail; the next order is a new
 *   payload under the same `key`.
 * - existing: the server reported an order for `key`; only resending payloads from `sent` may follow.
 * - succeeded: an order was created. Its cart settlement and its notice are tracked outside the attempt
 *   (cart-sync.ts, CheckoutAttempts notices); the attempt is removed once that settlement is acknowledged.
 */
export type CheckoutAttempt = Readonly<{
  uid: string;
  key: string;
  status: 'sending' | 'unknown' | 'reserved' | 'existing' | 'succeeded';
  /** Some send of `key` had an unknown outcome. */
  ambiguous: boolean;
  /** An order is known to exist for `key` (IDEMPOTENCY_PAYLOAD_MISMATCH was seen). */
  exists: boolean;
  /** The payload of the latest send. */
  params: Payload;
  /** Every distinct payload actually sent under `key`, oldest first. */
  sent: readonly Payload[];
  /** The created order (succeeded only). */
  order: string | null;
}>;

export type PlacementOutcome =
  | { kind: 'success'; order: string }
  | { kind: 'confirmed_failure' } // This send proved its payload creates no order now.
  | { kind: 'unknown' } // Transport or server state unknown: an order may exist for this key.
  | { kind: 'existing_request' }; // An order exists for this key with a different payload/revision.

// Raised only after the request key was looked up under lock and had no order, or by validating the
// identical immutable payload. Authorization checks that run before the lookup (Admin role, missing
// session) are excluded because they can change after an earlier send committed.
const CONFIRMED_REASONS = new Set<CheckoutReason>([
  'INVALID_CODE', 'V2_DISABLED', 'NOT_PUBLISHED', 'DISABLED', 'ARCHIVED', 'NOT_STARTED', 'EXPIRED',
  'FIRST_ORDER_ONLY', 'PRODUCT_NOT_ELIGIBLE', 'SALE_NOT_ELIGIBLE', 'MIN_SPEND_NOT_MET', 'MIN_QUANTITY_NOT_MET',
  'INVALID_CART', 'OUT_OF_STOCK', 'NO_BENEFIT', 'QUOTA_NOT_AVAILABLE', 'BUDGET_NOT_AVAILABLE', 'QUOTE_CHANGED',
  'TOTAL_CHANGED', 'FREE_SHIPPING_NOT_READY', 'STACKING_NOT_READY', 'INVALID_ADDRESS',
  'SHIPPING_NOT_CONFIGURED', 'MONEY_OUT_OF_RANGE',
]);
const CONFIRMED_LEGACY_MESSAGES = new Set([
  'Không đủ tồn kho', 'Số lượng không hợp lệ', 'Giỏ hàng không hợp lệ',
  'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu', 'Mã giảm giá này đã được sử dụng',
  'Mã ưu đãi cộng đồng này đã được sử dụng.', 'Vui lòng đăng nhập bằng tài khoản đã xác thực đúng email nhận mã ưu đãi.',
  'Tổng tiền thay đổi, vui lòng tính lại', 'Thông tin giao hàng không hợp lệ',
]);

/**
 * Classifies a failed send. `legacy` marks a send to place_order_v09: there QUOTE_REVISION_REQUIRED is raised
 * only when the key already owns a V2 order (Phase 1D patch), so it proves an existing order. For V2 sends it
 * stays unknown.
 */
export function placementOutcome(error: CheckoutFailure, legacy = false): PlacementOutcome {
  if (error.reason === 'IDEMPOTENCY_PAYLOAD_MISMATCH') return { kind: 'existing_request' };
  if (legacy && error.reason === 'QUOTE_REVISION_REQUIRED') return { kind: 'existing_request' };
  // Transaction conflicts roll back this send only; an earlier send of the same key may still have committed.
  if (error.reason === 'TRANSACTION_CONFLICT') return { kind: 'unknown' };
  if (CONFIRMED_REASONS.has(error.reason) || CONFIRMED_LEGACY_MESSAGES.has(error.message)) return { kind: 'confirmed_failure' };
  return { kind: 'unknown' };
}

/** Payloads to send for this click, in order. Several only while recovering an existing order. */
export function nextSends(own: CheckoutAttempt | null, build: (key: string) => PlaceOrderParams, newKey: () => string): Payload[] {
  if (own?.status === 'existing') return recoveryOrder(own);
  if (own?.status === 'unknown') return [own.params];
  return [freezePlacement(build(own?.status === 'reserved' ? own.key : newKey()))];
}

/** All payloads sent under the key, latest first, without the one just reported as mismatched. */
export function recoveryOrder(attempt: CheckoutAttempt, except?: Payload): Payload[] {
  return [...attempt.sent].reverse().filter(payload => payload !== except);
}

/** The attempt while `params` is in flight. Records `params` as sent before it leaves the page. */
export function beginSend(own: CheckoutAttempt | null, uid: string, params: Payload): CheckoutAttempt {
  const same = own !== null && own.uid === uid && own.key === params.p_request && own.status !== 'succeeded';
  const sent = same ? (own.sent.includes(params) ? own.sent : [...own.sent, params]) : [params];
  return {
    uid, key: params.p_request, status: 'sending', ambiguous: same ? own.ambiguous : false, exists: same ? own.exists : false,
    params, sent, order: null,
  };
}

/** The attempt after the send of `params` ended with `result`; null when nothing remains to protect. */
export function afterPlacement(attempt: CheckoutAttempt, params: Payload, result: PlacementOutcome): CheckoutAttempt | null {
  if (result.kind === 'success') return { ...attempt, status: 'succeeded', params, order: result.order };
  if (result.kind === 'existing_request' || attempt.exists) return { ...attempt, status: 'existing', exists: true, ambiguous: true };
  if (result.kind === 'confirmed_failure') return attempt.ambiguous ? { ...attempt, status: 'reserved' } : null;
  return { ...attempt, status: 'unknown', params, ambiguous: true };
}

/**
 * Attempts of this page, one per account. Kept at module level so account switches and remounts inside
 * the page keep them; a reload, closed tab or restarted browser loses them (see PHASE-01D-REVIEW.md).
 * Only request keys, payloads and order ids are held, in memory, and nothing is logged.
 */
const NO_NOTICES: readonly string[] = [];

/**
 * The notice an order page may acknowledge, or null. Only the order of the page's route, read for the
 * signed-in owner (the read finished for that very account and returned it as that account's row), whose
 * notice is still open. Loading, failed or empty reads, other orders, other accounts and a changed or
 * unknown session acknowledge nothing. This records that the order was displayed, not that it was read.
 */
export function displayedNotice(input: {
  uid: string | undefined; observedUid: string | null | undefined; routeOrder: string | null;
  state: string; readFor: string | undefined; rows: readonly { id: string; user_id?: string }[]; notices: readonly string[];
}): string | null {
  const { uid, observedUid, routeOrder, state, readFor, rows, notices } = input;
  if (!uid || observedUid !== uid || !routeOrder || state !== 'ready' || readFor !== uid) return null;
  if (!notices.includes(routeOrder)) return null;
  return rows.some(row => row.id === routeOrder && row.user_id === uid) ? routeOrder : null;
}
export class CheckoutAttempts {
  private readonly attempts = new Map<string, CheckoutAttempt>();
  private readonly busy = new Set<string>();
  /** Orders created for an account that its owner has not seen yet, per account. */
  private readonly notices = new Map<string, readonly string[]>();
  private readonly listeners = new Set<() => void>();
  get(uid: string | undefined): CheckoutAttempt | null { return uid ? this.attempts.get(uid) ?? null : null; }
  isBusy(uid: string | undefined) { return Boolean(uid && this.busy.has(uid)); }
  /** Reserves the account for one click; false while it already has one in progress. */
  lock(uid: string) { if (this.busy.has(uid)) return false; this.busy.add(uid); this.emit(); return true; }
  unlock(uid: string) { this.busy.delete(uid); this.emit(); }
  /** Changes only this account's attempt. */
  update(uid: string, change: (attempt: CheckoutAttempt | null) => CheckoutAttempt | null) {
    const next = change(this.get(uid));
    if (next && next.uid !== uid) throw new Error('A checkout attempt can only be stored for its own account.');
    if (next) this.attempts.set(uid, next); else this.attempts.delete(uid);
    this.emit();
  }
  /** Orders of this account still to be reported to it (stable array per change). */
  noticesFor(uid: string | undefined): readonly string[] { return (uid && this.notices.get(uid)) || NO_NOTICES; }
  addNotice(uid: string, order: string) { const list = this.noticesFor(uid); if (!list.includes(order)) { this.notices.set(uid, [...list, order]); this.emit(); } }
  /** Called only once the owner saw the order (its order page or the notice on its own checkout). */
  clearNotices(uid: string, orders: readonly string[]) {
    const list = this.noticesFor(uid).filter(order => !orders.includes(order));
    if (list.length === this.noticesFor(uid).length) return;
    if (list.length) this.notices.set(uid, list); else this.notices.delete(uid);
    this.emit();
  }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emit() { for (const listener of this.listeners) listener(); }
}
export const checkoutAttempts = new CheckoutAttempts();

/** Dispatched on `document` when the handling of one checkout click has ended (no payload). */
export const CHECKOUT_COMPLETE_EVENT = 'scarlet-rose:checkout-complete';
export const UNKNOWN_OUTCOME_MESSAGE = 'Chưa xác định được kết quả đặt hàng. Nhấn “Gửi lại yêu cầu đặt hàng” để kiểm tra đúng yêu cầu vừa gửi; hệ thống sẽ không tạo thêm đơn mới.';
export const EXISTING_REQUEST_MESSAGE = 'Yêu cầu đặt hàng này đã được hệ thống ghi nhận. Nhấn “Gửi lại yêu cầu đặt hàng” để mở đơn đã tạo, hoặc kiểm tra Đơn hàng của bạn trước khi đặt đơn mới.';
export const PLACED_ELSEWHERE_MESSAGE = 'Đơn hàng bạn gửi trước đó đã được tạo thành công. Vui lòng kiểm tra Đơn hàng của bạn.';
export const SESSION_CHANGED_MESSAGE = 'Phiên đăng nhập vừa thay đổi nên yêu cầu chưa được gửi. Vui lòng kiểm tra tài khoản và thử lại.';

/** Deep-frozen copy so later cart, coupon, form or quote changes can never alter an in-flight or unknown request. */
export function freezePlacement(params: PlaceOrderParams): Payload {
  return Object.freeze({ ...params, p_lines: Object.freeze(params.p_lines.map(line => Object.freeze({ ...line }))) as CartLine[] });
}

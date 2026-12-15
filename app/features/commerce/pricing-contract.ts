// Database pricing contract. This parser checks consistency; PostgreSQL remains the pricing authority.
import type { CheckoutQuote } from '../checkout/types';

export type PricingLine = {
  product_id: number; variant_id: string; size: string; color: string; quantity: number;
  base_price: number; unit_price: number; line_subtotal: number; eligible: boolean;
  discount: number; line_total: number;
};
export type AuthoritativeQuote = {
  quote_version: 2; currency: 'VND'; subtotal: number; eligible_subtotal: number; eligible_quantity: number;
  discount: number; merchandise_total: number; shipping_fee: number; total: number; lines: PricingLine[];
  voucher_status: 'APPLIED'; reason: 'ELIGIBLE'; quota_status: 'AVAILABLE' | 'NOT_CONFIGURED';
  budget_status: 'AVAILABLE' | 'NOT_CONFIGURED'; rules_revision: string; pricing_revision: string;
  evaluated_at: string; expires_at: string;
};
const money = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const invalid = () => new Error('Không thể xác nhận giá lúc này. Vui lòng tính lại.');
export function parseCheckoutQuote(value: unknown): CheckoutQuote {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  const row = value as Record<string, unknown>;
  if (![row.subtotal, row.discount, row.shipping_fee, row.total].every(money) ||
    Number(row.discount) > Number(row.subtotal) || row.total !== Number(row.subtotal) - Number(row.discount) + Number(row.shipping_fee)) throw invalid();
  const totals = { subtotal: Number(row.subtotal), discount: Number(row.discount), shipping_fee: Number(row.shipping_fee), total: Number(row.total) };
  if (row.quote_version === undefined || row.quote_version === 1) return totals;
  if (row.quote_version !== 2 || row.currency !== 'VND' || row.voucher_status !== 'APPLIED' || row.reason !== 'ELIGIBLE' ||
    !money(row.eligible_subtotal) || !money(row.eligible_quantity) || row.eligible_quantity > 5000 ||
    !money(row.merchandise_total) || row.merchandise_total !== totals.subtotal - totals.discount || totals.discount <= 0 ||
    !['AVAILABLE', 'NOT_CONFIGURED'].includes(String(row.quota_status)) || !['AVAILABLE', 'NOT_CONFIGURED'].includes(String(row.budget_status)) ||
    !hash(row.rules_revision) || !hash(row.pricing_revision) || typeof row.evaluated_at !== 'string' || typeof row.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(row.evaluated_at)) || !Number.isFinite(Date.parse(row.expires_at)) || Date.parse(row.expires_at) <= Date.parse(row.evaluated_at) ||
    !Array.isArray(row.lines) || row.lines.length < 1 || row.lines.length > 50) throw invalid();
  const seen = new Set<string>();
  const lines: PricingLine[] = row.lines.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw invalid();
    const line = item as Record<string, unknown>;
    if (!Number.isSafeInteger(line.product_id) || Number(line.product_id) <= 0 || typeof line.variant_id !== 'string' ||
      !/^[1-9]\d{0,18}$/.test(line.variant_id) || (line.variant_id.length === 19 && line.variant_id > '9223372036854775807') || seen.has(line.variant_id) ||
      typeof line.size !== 'string' || typeof line.color !== 'string' || !money(line.quantity) || line.quantity < 1 || line.quantity > 100 ||
      typeof line.eligible !== 'boolean' || ![line.base_price, line.unit_price, line.line_subtotal, line.discount, line.line_total].every(money) ||
      line.line_subtotal !== Number(line.unit_price) * line.quantity || Number(line.discount) > Number(line.line_subtotal) ||
      line.line_total !== Number(line.line_subtotal) - Number(line.discount) || (!line.eligible && line.discount !== 0)) throw invalid();
    seen.add(line.variant_id);
    return { product_id: Number(line.product_id), variant_id: line.variant_id, size: line.size, color: line.color,
      quantity: line.quantity, base_price: Number(line.base_price), unit_price: Number(line.unit_price),
      line_subtotal: Number(line.line_subtotal), eligible: line.eligible, discount: Number(line.discount), line_total: Number(line.line_total) };
  });
  if (lines.reduce((sum, line) => sum + line.line_subtotal, 0) !== totals.subtotal ||
    lines.reduce((sum, line) => sum + line.discount, 0) !== totals.discount ||
    lines.filter(line => line.eligible).reduce((sum, line) => sum + line.line_subtotal, 0) !== row.eligible_subtotal ||
    lines.filter(line => line.eligible).reduce((sum, line) => sum + line.quantity, 0) !== row.eligible_quantity) throw invalid();
  return { ...totals, quote_version: 2, currency: 'VND', eligible_subtotal: row.eligible_subtotal, eligible_quantity: row.eligible_quantity,
    merchandise_total: row.merchandise_total, lines, voucher_status: 'APPLIED', reason: 'ELIGIBLE',
    quota_status: row.quota_status as AuthoritativeQuote['quota_status'], budget_status: row.budget_status as AuthoritativeQuote['budget_status'],
    rules_revision: row.rules_revision, pricing_revision: row.pricing_revision, evaluated_at: row.evaluated_at, expires_at: row.expires_at };
}
const messages = {
  INVALID_CODE: 'Mã giảm giá không hợp lệ.', NOT_ELIGIBLE: 'Tài khoản chưa đủ điều kiện áp dụng ưu đãi.',
  V2_DISABLED: 'Ưu đãi này chưa được mở sử dụng.', NOT_PUBLISHED: 'Ưu đãi này chưa được mở sử dụng.',
  DISABLED: 'Ưu đãi không còn khả dụng.', ARCHIVED: 'Ưu đãi không còn khả dụng.', NOT_STARTED: 'Ưu đãi chưa bắt đầu.', EXPIRED: 'Ưu đãi đã hết hạn.',
  FIRST_ORDER_ONLY: 'Ưu đãi chỉ dành cho đơn hàng đầu tiên.', PRODUCT_NOT_ELIGIBLE: 'Sản phẩm không thuộc phạm vi ưu đãi.',
  SALE_NOT_ELIGIBLE: 'Ưu đãi không áp dụng cho sản phẩm đang giảm giá.', MIN_SPEND_NOT_MET: 'Chưa đạt giá trị tối thiểu của ưu đãi.',
  MIN_QUANTITY_NOT_MET: 'Chưa đạt số lượng tối thiểu của ưu đãi.', INVALID_CART: 'Giỏ hàng không hợp lệ.',
  OUT_OF_STOCK: 'Sản phẩm không đủ tồn kho. Vui lòng kiểm tra giỏ hàng.', NO_BENEFIT: 'Mã này không tạo thêm mức giảm cho giỏ hàng.',
  QUOTA_NOT_AVAILABLE: 'Ưu đãi đã hết lượt sử dụng.', BUDGET_NOT_AVAILABLE: 'Ưu đãi không còn đủ ngân sách áp dụng.',
  QUOTE_CHANGED: 'Giá hoặc điều kiện ưu đãi đã thay đổi. Vui lòng tính lại và xác nhận.',
  TOTAL_CHANGED: 'Tổng tiền đã thay đổi. Vui lòng tính lại và xác nhận.', QUOTE_REVISION_REQUIRED: 'Vui lòng tính lại giá trước khi đặt hàng.',
  IDEMPOTENCY_PAYLOAD_MISMATCH: 'Thông tin đặt hàng đã thay đổi. Vui lòng tính lại trước khi gửi đơn mới.',
  FREE_SHIPPING_NOT_READY: 'Mã miễn phí vận chuyển chưa được hỗ trợ.', STACKING_NOT_READY: 'Chưa hỗ trợ cộng dồn mã ưu đãi.',
  INVALID_ADDRESS: 'Thông tin giao hàng không hợp lệ.', SHIPPING_NOT_CONFIGURED: 'Chưa thể xác nhận phí vận chuyển.',
  MONEY_OUT_OF_RANGE: 'Giá trị giỏ hàng chưa được hỗ trợ.', TRANSACTION_CONFLICT: 'Giao dịch đang được xử lý. Vui lòng thử lại.',
  CHECKOUT_UNAVAILABLE: 'Không thể xử lý thanh toán lúc này. Vui lòng thử lại.',
} as const;
export type CheckoutReason = keyof typeof messages;
export type CheckoutFailure = { code: string; reason: CheckoutReason; message: string; refreshQuote: boolean };
export function checkoutFailure(value: unknown): CheckoutFailure {
  const error = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const code = typeof error.code === 'string' && /^(?:[A-Z0-9]{5}|PGRST\d{3})$/.test(error.code) ? error.code : '';
  const message = typeof error.message === 'string' ? error.message : '';
  const legacyReason: CheckoutReason = message === 'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu' ? 'INVALID_CODE' :
    message === 'Tổng tiền thay đổi, vui lòng tính lại' ? 'TOTAL_CHANGED' : message === 'Không đủ tồn kho' ? 'OUT_OF_STOCK' : 'CHECKOUT_UNAVAILABLE';
  const reason: CheckoutReason = ['40001', '40P01', '55P03', '25000'].includes(code) ? 'TRANSACTION_CONFLICT' :
    Object.hasOwn(messages, message) ? message as CheckoutReason : legacyReason;
  // Preserve only known legacy strings, never arbitrary RPC/transport details or private metadata.
  const legacy = ['Vui lòng đăng nhập', 'Không đủ tồn kho', 'Số lượng không hợp lệ', 'Giỏ hàng không hợp lệ',
    'Mã giảm giá không hợp lệ hoặc chưa đạt giá trị tối thiểu', 'Mã giảm giá này đã được sử dụng', 'Mã ưu đãi cộng đồng này đã được sử dụng.',
    'Vui lòng đăng nhập bằng tài khoản đã xác thực đúng email nhận mã ưu đãi.',
    'Tài khoản quản trị không dùng để mua hàng.',
    'Tổng tiền thay đổi, vui lòng tính lại', 'Thông tin giao hàng không hợp lệ'];
  return { code, reason, message: legacy.includes(message) ? message : messages[reason],
    refreshQuote: reason !== 'CHECKOUT_UNAVAILABLE' || legacy.includes(message) };
}

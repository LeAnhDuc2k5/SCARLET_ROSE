// Backend eligibility contract; pricing/ownership/quota decisions remain in PostgreSQL.
export const PROMOTION_ADMIN_TIME_ZONE = 'Asia/Ho_Chi_Minh';
export const VOUCHER_RULE_CODES = [
  'ELIGIBLE', 'INVALID_CODE', 'DISABLED', 'ARCHIVED', 'NOT_STARTED', 'EXPIRED',
  'NOT_ELIGIBLE', 'FIRST_ORDER_ONLY', 'PRODUCT_NOT_ELIGIBLE', 'SALE_NOT_ELIGIBLE',
  'MIN_SPEND_NOT_MET', 'MIN_QUANTITY_NOT_MET', 'INVALID_CART', 'OUT_OF_STOCK',
] as const;
export type VoucherRuleCode = typeof VOUCHER_RULE_CODES[number];
export type VoucherRules = {
  rules_version: 2;
  lifecycle: 'draft' | 'published' | 'archived'; // Publication requires the trusted database activation/maintenance gate.
  kind: 'percent' | 'fixed' | 'free_shipping';
  amount: number;
  min_subtotal: number;
  max_discount: number | null;
  min_quantity: number;
  currency: 'VND';
  total_usage_limit: number | null;
  per_customer_usage_limit: number | null;
  budget_limit: number | null;
  scope: 'ALL_PRODUCTS' | 'CATEGORY' | 'PRODUCT' | 'VARIANT';
  allow_sale_items: boolean;
  visibility: 'public' | 'private';
  owner_user_id: string | null;
  first_order_only: boolean;
  allow_shipping_voucher: boolean;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};
export type VoucherRuleResult = {
  code: VoucherRuleCode;
  can_apply: boolean;
  eligible_subtotal: number;
  eligible_quantity: number;
  eligible_variant_ids: string[];
  currency: 'VND';
  quota_status: 'NOT_EVALUATED' | 'NOT_CONFIGURED' | 'UNVERIFIED';
  budget_status: 'NOT_EVALUATED' | 'NOT_CONFIGURED' | 'UNVERIFIED';
  // Backend: V1 → null; V2 → limit/feature code, otherwise upper(lifecycle). PUBLISHED never implies can_apply here;
  // whether a published V2 voucher applies is decided only by the authoritative pricing engine.
  activation_code: null | 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'QUOTA_NOT_AVAILABLE' | 'BUDGET_NOT_AVAILABLE' | 'FREE_SHIPPING_NOT_READY' | 'STACKING_NOT_READY';
};
export function parseVoucherRuleResult(value: unknown): VoucherRuleResult {
  if (!value || typeof value !== 'object') throw new Error('Không thể kiểm tra mã ưu đãi lúc này.');
  const row = value as Record<string, unknown>;
  const states = ['NOT_EVALUATED', 'NOT_CONFIGURED', 'UNVERIFIED'];
  const activation = [null, 'DRAFT', 'PUBLISHED', 'ARCHIVED', 'QUOTA_NOT_AVAILABLE', 'BUDGET_NOT_AVAILABLE', 'FREE_SHIPPING_NOT_READY', 'STACKING_NOT_READY'];
  if (!VOUCHER_RULE_CODES.includes(row.code as VoucherRuleCode) || typeof row.can_apply !== 'boolean' ||
    row.currency !== 'VND' || !Number.isSafeInteger(row.eligible_subtotal) || Number(row.eligible_subtotal) < 0 ||
    !Number.isSafeInteger(row.eligible_quantity) || Number(row.eligible_quantity) < 0 || Number(row.eligible_quantity) > 5000 ||
    !Array.isArray(row.eligible_variant_ids) || !row.eligible_variant_ids.every(id => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id)) ||
    !states.includes(String(row.quota_status)) || !states.includes(String(row.budget_status)) ||
    !activation.includes(row.activation_code as VoucherRuleResult['activation_code']) ||
    (row.can_apply && (row.code !== 'ELIGIBLE' || row.activation_code !== null ||
      row.quota_status !== 'NOT_CONFIGURED' || row.budget_status !== 'NOT_CONFIGURED')) ||
    // The backend reports PUBLISHED only when no quota/budget is configured and never with can_apply=true.
    (row.activation_code === 'PUBLISHED' && (row.can_apply || row.quota_status !== 'NOT_CONFIGURED' || row.budget_status !== 'NOT_CONFIGURED'))) {
    throw new Error('Không thể kiểm tra mã ưu đãi lúc này.');
  }
  // Return only the public contract, never additional backend fields such as code/owner configuration.
  return {
    code: row.code as VoucherRuleCode, can_apply: row.can_apply,
    eligible_subtotal: Number(row.eligible_subtotal), eligible_quantity: Number(row.eligible_quantity),
    eligible_variant_ids: row.eligible_variant_ids,
    currency: 'VND', quota_status: row.quota_status as VoucherRuleResult['quota_status'],
    budget_status: row.budget_status as VoucherRuleResult['budget_status'],
    activation_code: row.activation_code as VoucherRuleResult['activation_code'],
  };
}

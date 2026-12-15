import { supabase } from '../../lib/auth';
import type { Coupon } from './types';
import type { CartLine } from '../cart/types';
import { parseVoucherRuleResult } from './voucher-rules';

export function listCoupons() {
  return supabase.from('coupons').select('*').order('code');
}

export function getShipping() {
  return supabase.from('store_settings').select('shipping_fee,free_shipping_min').eq('id', 1).single();
}

export function saveCoupon(row: Coupon) {
  return supabase.from('coupons').upsert(row).select('code').single();
}

export function updateShipping(form: FormData) {
  return supabase
    .from('store_settings')
    .update({
      shipping_fee: Number(form.get('fee')),
      free_shipping_min: Number(form.get('threshold')),
    })
    .eq('id', 1)
    .select('id')
    .single();
}

export function setCouponActive(code: string, active: boolean) {
  return supabase
    .from('coupons')
    .update({ active })
    .eq('code', code)
    .select('code')
    .single();
}

// Preview only. It neither reserves usage nor replaces quote_checkout/place_order.
export async function validateVoucherRules(code: string, lines: CartLine[]) {
  let response;
  try { response = await supabase.rpc('validate_voucher_rules', { p_code: code.trim(), p_lines: lines }); }
  catch { throw new Error('Không thể kiểm tra mã ưu đãi lúc này.'); }
  if (response.error) throw new Error('Không thể kiểm tra mã ưu đãi lúc này.');
  return parseVoucherRuleResult(response.data);
}

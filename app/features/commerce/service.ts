import { supabase } from '../../lib/auth';
import type { Coupon } from './types';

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

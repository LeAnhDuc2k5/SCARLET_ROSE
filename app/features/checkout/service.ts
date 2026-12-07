import { supabase } from '../../lib/auth';
import type { CartLine } from '../cart/types';

export function quoteCheckout(parameters: { p_lines: CartLine[]; p_coupon: string }) { return supabase.rpc('quote_checkout', parameters); }
export function placeOrder(parameters: { p_request: string; p_recipient: string; p_phone: string; p_address: string; p_note: string; p_lines: CartLine[]; p_coupon: string; p_expected_total: number }) { return supabase.rpc('place_order_v09', parameters); }

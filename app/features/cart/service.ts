import { supabase } from '../../lib/auth';
import type { CartLine } from './types';

export function loadCustomerState(uid: string) {
  return supabase
    .from('customer_state')
    .select('cart,wishlist')
    .eq('user_id', uid)
    .maybeSingle();
}

export function saveCustomerState(uid: string, cart: CartLine[], favorites: number[]) {
  return supabase
    .from('customer_state')
    .upsert({ user_id: uid, cart, wishlist: favorites });
}

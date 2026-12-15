import { supabase } from '../../lib/auth';
import { CustomerCarts, type CartSnapshot } from './cart-sync';
import type { CartLine } from './types';

/** The access token of the signed-in session, only if that session belongs to `uid`. */
async function tokenFor(uid: string) {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id === uid ? data.session.access_token : null;
  } catch { return null; }
}

// Reads and writes are authorized by a token verified to belong to the cart's account, so a session
// change in another tab can never make one account's cart travel under another account's session.
async function loadCustomerState(uid: string, token: string) {
  const { data, error } = await supabase.from('customer_state').select('cart,wishlist').eq('user_id', uid).maybeSingle()
    .setHeader('Authorization', 'Bearer ' + token);
  if (error) throw new Error('Customer cart could not be loaded.');
  return (data as { cart: CartLine[]; wishlist: number[] } | null) ?? { cart: [], wishlist: [] };
}
async function saveCustomerState(uid: string, snapshot: CartSnapshot, token: string) {
  const { error } = await supabase.from('customer_state').upsert({ user_id: uid, cart: snapshot.cart, wishlist: snapshot.wishlist })
    .setHeader('Authorization', 'Bearer ' + token);
  return !error;
}

export const customerCarts = new CustomerCarts({
  tokenFor,
  load: loadCustomerState,
  save: saveCustomerState,
  schedule(run, ms) { const timer = setTimeout(run, ms); return () => clearTimeout(timer); },
});

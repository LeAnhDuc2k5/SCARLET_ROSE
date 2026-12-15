import { supabase } from '../../lib/auth';
import type { CartLine } from '../cart/types';
import { checkoutFailure, parseCheckoutQuote } from '../commerce/pricing-contract';

export async function quoteCheckout(parameters: { p_lines: CartLine[]; p_coupon: string }) {
  try {
    const response = await supabase.rpc('quote_checkout', parameters);
    if (response.error) return { data: null, error: checkoutFailure(response.error) };
    return { data: parseCheckoutQuote(response.data), error: null };
  } catch { return { data: null, error: checkoutFailure(null) }; }
}
/** The access token of the signed-in session, only if that session belongs to `uid`. */
export async function accessTokenFor(uid: string) {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id === uid ? data.session.access_token : null;
  } catch { return null; }
}
/** With `accessToken`, the request is authorized by that token even if the stored session changes meanwhile. */
export async function placeOrder(parameters: { p_request: string; p_recipient: string; p_phone: string; p_address: string; p_note: string; p_lines: CartLine[]; p_coupon: string; p_expected_total: number; p_quote_revision?: string }, accessToken?: string) {
  try {
    const { p_quote_revision, ...legacy } = parameters;
    const call = p_quote_revision === undefined ? supabase.rpc('place_order_v09', legacy) :
      supabase.rpc('place_order_v2', { ...legacy, p_quote_revision });
    const response = await (accessToken ? call.setHeader('Authorization', 'Bearer ' + accessToken) : call);
    return { data: response.data as string | null, error: response.error ? checkoutFailure(response.error) : null };
  } catch { return { data: null, error: checkoutFailure(null) }; }
}

import { supabase } from '../../lib/auth';
import { orderFields } from './constants';

export function setOrderStatus(id: string, status: string) {
  return supabase.rpc('set_order_status', {
    p_order: id,
    p_status: status,
  });
}

export function updateCODOrder(orderSelected: string, form: FormData) {
  return supabase.rpc('update_cod_order', {
    p_order: orderSelected,
    p_tracking: String(form.get('tracking') || ''),
    p_paid: form.get('paid') === 'on',
  });
}

export function listCustomerOrders(uid: string) {
  return supabase
    .from('orders')
    .select(orderFields)
    .eq('user_id', uid)
    .order('created_at', { ascending: false });
}

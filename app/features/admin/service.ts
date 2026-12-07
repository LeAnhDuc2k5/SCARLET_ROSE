import { supabase } from '../../lib/auth';
import type { AdminProduct, Variant } from '../catalog/types';
import { orderFields } from '../orders/constants';

type ProductValues = Omit<AdminProduct, 'id'>;

export function saveAdminProduct(values: ProductValues, id: number | null, sizes: string[]) {
  return supabase.rpc('save_admin_product', { p_product: values, p_id: id, p_sizes: sizes });
}

export function setProductsActive(ids: number[], active: boolean) {
  return supabase.from('products').update({ active }).in('id', ids).select('id');
}

export function listProducts() {
  return supabase.from('products').select('*').eq('category', 'Nữ').order('id');
}

export function listVariants() {
  return supabase.from('product_variants').select('*').order('id');
}

export function listProfiles() {
  return supabase.from('profiles').select('user_id,full_name,phone');
}

export function listOrders() {
  return supabase.from('orders').select(orderFields).order('created_at', { ascending: false });
}

export function listStockHistory() {
  return supabase
    .from('stock_history')
    .select('id,variant_id,previous_stock,new_stock,created_at')
    .order('created_at', { ascending: false })
    .limit(100);
}

export function updateProduct(values: ProductValues, id: number) {
  return supabase.from('products').update(values).eq('id', id).select('id').single();
}

export function createProduct(values: ProductValues) {
  return supabase.from('products').insert(values).select('id').single();
}

export function createVariants(missing: Omit<Variant, 'id'>[]) {
  return supabase.from('product_variants').insert(missing);
}

export function setProductActive(id: number, active: boolean) {
  return supabase
    .from('products')
    .update({ active })
    .eq('id', id)
    .select('id')
    .single();
}

export function updateStock(id: number, stock: number) {
  return supabase
    .from('product_variants')
    .update({ stock: stock })
    .eq('id', id)
    .select('id')
    .single();
}

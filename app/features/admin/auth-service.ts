import { supabase } from '../../lib/auth';
export async function hasAdminAccess(): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_access');
  if (error) throw new Error('Không thể kết nối khu vực quản trị. Vui lòng thử lại.');
  return data === true;
}

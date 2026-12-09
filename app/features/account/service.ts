import { supabase } from '../../lib/auth';

export function getProfile(uid: string) {
  return supabase.from('profiles').select('full_name,phone').eq('user_id', uid).maybeSingle();
}

export function getAddresses(uid: string) {
  return supabase.from('addresses').select('id,recipient,phone,address').eq('user_id', uid);
}

export function getUserRole(uid: string) {
  return supabase.from('user_roles').select('role').eq('user_id', uid).maybeSingle();
}

export function updatePassword(password: string) {
  return supabase.auth.updateUser({ password });
}

export function requestPasswordReset(...args: Parameters<typeof supabase.auth.resetPasswordForEmail>) { return supabase.auth.resetPasswordForEmail(...args); }

export function registerAccount(...args: Parameters<typeof supabase.auth.signUp>) { return supabase.auth.signUp(...args); }

export function loginAccount(...args: Parameters<typeof supabase.auth.signInWithPassword>) { return supabase.auth.signInWithPassword(...args); }

export function saveProfile(uid: string | undefined, name: string, phone: string) {
  return supabase.from('profiles').upsert({ user_id: uid, full_name: name, phone });
}

export function deleteAddress(id: string) {
  return supabase.from('addresses').delete().eq('id', id);
}

export function addAddress(uid: string | undefined, form: FormData) {
  return supabase
    .from('addresses')
    .insert({
      user_id: uid,
      recipient: String(form.get('recipient')),
      phone: String(form.get('phone')),
      address: String(form.get('address')),
    })
    .select('id,recipient,phone,address')
    .single();
}

export async function googleSignInUrl(origin: string, destination: '/customer/login' | '/login' | '/admin/login' = '/customer/login') {
  const response = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1/settings', {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  }).catch(() => { throw new Error('Không thể kết nối Google lúc này. Vui lòng thử lại hoặc dùng email.'); });
  if (!response.ok) throw new Error('Không thể kết nối Google lúc này. Vui lòng thử lại hoặc dùng email.');
  const settings = await response.json();
  if (!settings.external?.google) throw new Error('Đăng nhập Google chưa được bật. Vui lòng dùng email hoặc thử lại sau.');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: new URL(destination, origin).href,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error || !data.url) throw new Error('Không thể mở đăng nhập Google. Vui lòng thử lại.');
  return data.url;
}


export async function verifiedAccountRole(expectedId?: string): Promise<'admin' | 'customer'> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || (expectedId && data.user.id !== expectedId)) throw new Error('Không thể xác minh tài khoản. Vui lòng đăng nhập lại.');
  const result = await getUserRole(data.user.id);
  if (result.error) throw new Error('Không thể kiểm tra quyền truy cập. Vui lòng thử lại.');
  return result.data?.role === 'admin' ? 'admin' : 'customer';
}

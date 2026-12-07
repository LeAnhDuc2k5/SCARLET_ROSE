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

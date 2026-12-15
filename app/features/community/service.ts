import { supabase } from '../../lib/auth';
export type CommunityOffer = { code: string; discount_percent: number; used: boolean };
export type CommunityResult = CommunityOffer | { status: 'verification_required' | 'consent_required' };
export type CommunitySubscriber = { id: string; email: string; coupon_code: string; created_at: string; consented_at: string; subscribed: boolean; redeemed_order_id: string | null };
export async function subscribeCommunity(email: string, consent: boolean): Promise<CommunityResult> {
  let response;
  try { response = await supabase.rpc('subscribe_community', { p_email: email.trim(), p_consent: consent }); }
  catch { throw new Error('Không thể đăng ký lúc này. Vui lòng thử lại.'); }
  const { data, error } = response;
  if (error) {
    if (error.code === 'PGRST202') throw new Error('Đăng ký cộng đồng đang được cập nhật. Vui lòng thử lại sau.');
    throw new Error('Không thể đăng ký lúc này. Vui lòng thử lại.');
  }
  if (data?.status === 'verification_required' || data?.status === 'consent_required') return { status: data.status };
  if (!data || !/^SR5-[A-F0-9]{20}$/.test(data.code) || data.discount_percent !== 5 || typeof data.used !== 'boolean') {
    throw new Error('Chưa nhận được mã ưu đãi. Vui lòng thử lại.');
  }
  return data as CommunityOffer;
}
export function listCommunitySubscribers() {
  return supabase.from('community_subscribers').select('id,email,coupon_code,created_at,consented_at,subscribed,redeemed_order_id').order('created_at', { ascending: false }).limit(1000);
}
export function setCommunitySubscribed(id: string, subscribed: boolean) {
  return supabase.from('community_subscribers').update({ subscribed }).eq('id', id).select('id').single();
}

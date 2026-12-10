import type { Settings } from '../cms/types';
export const POLICY_PROFILES = { standard: 'Sản phẩm thông thường', made_to_order: 'Sản phẩm may đo' } as const;
export type ProfileKey = keyof typeof POLICY_PROFILES;
export const SHIPPING_PATH = '/about/chinh-sach-giao-nhan';
export const RETURNS_PATH = '/about/chinh-sach-doi-tra';
export const WEEK_DAYS = { Monday: 'Thứ hai', Tuesday: 'Thứ ba', Wednesday: 'Thứ tư', Thursday: 'Thứ năm', Friday: 'Thứ sáu', Saturday: 'Thứ bảy', Sunday: 'Chủ nhật' } as const;
export type ShippingPolicy = { handling_days?: string[]; transit_days?: string[]; confirmed?: boolean; countries?: string[]; handling_min?: number; handling_max?: number; transit_min?: number; transit_max?: number; description?: string };
export type ReturnPolicy = { confirmed?: boolean; countries?: string[]; category?: 'finite' | 'unlimited' | 'not_permitted'; days?: number; method?: 'mail' | 'store'; fees?: 'free' | 'fixed' | 'customer'; fee?: number; description?: string };
export type CommercePolicies = Partial<Record<ProfileKey, { shipping?: ShippingPolicy; returns?: ReturnPolicy }>>;
const integer = (n: unknown, max = 3650): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max;
const ISO_COUNTRIES = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
export const validCountries = (c: unknown): c is string[] => Array.isArray(c) && c.length > 0 && c.length <= 50 && c.every(v => typeof v === 'string' && ISO_COUNTRIES.has(v)) && new Set(c).size === c.length;
export const validDays = (days: unknown): days is string[] => Array.isArray(days) && days.length > 0 && days.length <= 7 && new Set(days).size === days.length && days.every(day => Object.hasOwn(WEEK_DAYS, day));
export function validShipping(p?: ShippingPolicy): p is ShippingPolicy & Required<Pick<ShippingPolicy, 'countries' | 'handling_min' | 'handling_max' | 'transit_min' | 'transit_max'>> {
  return Boolean(p?.confirmed === true && validDays(p.handling_days) && validDays(p.transit_days) && validCountries(p.countries) && integer(p.handling_min) && integer(p.handling_max) && p.handling_min! <= p.handling_max! && integer(p.transit_min) && integer(p.transit_max) && p.transit_min! <= p.transit_max! && typeof p.description === 'string' && p.description.trim() && p.description.length <= 5000);
}
export function validReturns(p?: ReturnPolicy): p is ReturnPolicy & { countries: string[] } {
  if (p?.confirmed !== true || !validCountries(p.countries) || typeof p.description !== 'string' || !p.description.trim() || p.description.length > 5000) return false;
  if (p.category === 'not_permitted') return true;
  return ['finite', 'unlimited'].includes(p.category || '') && (p.category !== 'finite' || (integer(p.days) && p.days! > 0)) && ['mail', 'store'].includes(p.method || '') && ['free', 'fixed', 'customer'].includes(p.fees || '') && (p.fees !== 'fixed' || integer(p.fee, 2147483647));
}
export function policyError(p: CommercePolicies): string | undefined {
  for (const key of Object.keys(POLICY_PROFILES) as ProfileKey[]) {
    const profile = p[key];
    if (profile?.shipping?.confirmed && !validShipping(profile.shipping)) return POLICY_PROFILES[key] + ': điền quốc gia, thời gian, ngày làm việc xử lý/vận chuyển và mô tả trước khi xác nhận.';
    if (profile?.returns?.confirmed && !validReturns(profile.returns)) return POLICY_PROFILES[key] + ': hoàn thiện điều kiện, phương thức, phí và mô tả đổi trả trước khi xác nhận.';
  }
}
export function shippingRates(settings: Settings): { fee: number; threshold: number } | undefined {
  if (!integer(settings.shipping_fee, 2147483647) || !integer(settings.free_shipping_min, 2147483647)) return;
  return { fee: settings.shipping_fee, threshold: settings.free_shipping_min };
}

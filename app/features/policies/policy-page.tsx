import Link from 'next/link';
import { STORE_CONTACT } from '../cms/content';
import type { CMS } from '../cms/types';
import { money } from '../../lib/format';
import { POLICY_PROFILES, WEEK_DAYS, SHIPPING_PATH, RETURNS_PATH, shippingRates, validShipping, validReturns, type ProfileKey } from './policies';
import '../legal/legal-page.css';
const countryName = (code: string) => new Intl.DisplayNames(['vi'], { type: 'region' }).of(code) || code;
export function PolicyPage({ path, cms }: { path: string; cms: CMS }) {
  const shipping = path === SHIPPING_PATH;
  const rates = shippingRates(cms.settings);
  return <article className="legal-page">
    <nav className="legal-breadcrumb" aria-label="Đường dẫn trang"><Link href="/">Trang chủ</Link><span>/</span><span>Chính sách</span></nav>
    <header className="legal-hero"><span className="eyebrow">SCARLET ROSE · THÔNG TIN & HỖ TRỢ</span><h1>{shipping ? 'Chính sách giao nhận' : 'Chính sách đổi trả'}</h1></header>
    <nav className="legal-page-links" aria-label="Chính sách mua sắm">
      <Link href={SHIPPING_PATH} aria-current={shipping ? 'page' : undefined}>Giao nhận</Link>
      <Link href={RETURNS_PATH} aria-current={!shipping ? 'page' : undefined}>Đổi trả</Link>
    </nav>
    <div className="legal-sections">{(Object.keys(POLICY_PROFILES) as ProfileKey[]).map(key => {
      const profile = cms.settings.commerce_policies?.[key];
      const s = profile?.shipping, r = profile?.returns;
      return <section key={key} id={key} className="legal-section"><h2>{POLICY_PROFILES[key]}</h2>
        {shipping ? validShipping(s) && rates ? <>
          <p>Khu vực giao hàng: {s.countries.map(countryName).join(', ')}.</p>
          <p>Thời gian xử lý: {s.handling_min}–{s.handling_max} ngày làm việc. Vận chuyển: {s.transit_min}–{s.transit_max} ngày làm việc.</p><p>Ngày xử lý: {s.handling_days!.map(day => WEEK_DAYS[day as keyof typeof WEEK_DAYS]).join(', ')}. Ngày vận chuyển: {s.transit_days!.map(day => WEEK_DAYS[day as keyof typeof WEEK_DAYS]).join(', ')}.</p>
          <p>Phí vận chuyển mỗi đơn: {money(rates.fee)}.{rates.threshold > 0 ? ' Miễn phí khi tổng giá sản phẩm trước giảm giá đạt ' + money(rates.threshold) + '.' : ''}</p>
          <p style={{ whiteSpace: 'pre-line' }}>{s.description}</p>
        </> : <p className="legal-draft-note">Cần chủ website bổ sung và xác nhận khu vực, thời gian và điều kiện giao nhận.</p>
        : validReturns(r) ? <>
          <p>Áp dụng tại: {r.countries.map(countryName).join(', ')}.</p>
          <p>{r.category === 'not_permitted' ? 'Không áp dụng đổi trả theo chính sách này.' : r.category === 'finite' ? 'Thời hạn yêu cầu đổi trả: ' + r.days + ' ngày từ ngày nhận hàng.' : 'Không giới hạn thời hạn yêu cầu đổi trả theo chính sách này.'}</p>
          {r.category !== 'not_permitted' && <><p>Phương thức: {r.method === 'mail' ? 'Gửi hàng về cửa hàng' : 'Trả trực tiếp tại cửa hàng'}.</p><p>{r.fees === 'free' ? 'Miễn phí gửi trả.' : r.fees === 'fixed' ? 'Phí gửi trả: ' + money(r.fee!) + '.' : 'Khách hàng chịu chi phí gửi trả thực tế.'}</p></>}
          <p style={{ whiteSpace: 'pre-line' }}>{r.description}</p>
        </> : <p className="legal-draft-note">Cần chủ website bổ sung và xác nhận điều kiện đổi trả, hoàn tiền, thời hạn và chi phí áp dụng.</p>}
      </section>;
    })}<section className="legal-section"><h2>Liên hệ</h2><a href={'mailto:' + STORE_CONTACT.email}>{STORE_CONTACT.email}</a>{cms.settings.hotline && <p>{cms.settings.hotline}</p>}</section></div>
  </article>;
}

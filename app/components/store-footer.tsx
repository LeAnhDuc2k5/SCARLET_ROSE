import { Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { STORE_CONTACT, policies } from '../features/cms/content';
import type { CMS } from '../features/cms/types';
import { BrandLogo } from './brand-logo';
import { LEGAL_PAGES } from '../features/legal/pages';

export function StoreFooter({ cms, onOpenCommunity }: { cms: CMS; onOpenCommunity?: () => void }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <BrandLogo brand={cms.settings.brand} logoUrl={cms.settings.logo_url} />
          <p className="footer-tagline">
            {cms.settings.about || 'Thời trang nữ thiết kế — Thanh lịch, chuẩn mực và tinh tế trong từng đường cắt may.'}
          </p>
          <div className="footer-contact-list">
            <p>
              <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>{STORE_CONTACT.address}</span>
            </p>
            <p>
              <Mail size={14} strokeWidth={1.7} aria-hidden="true" />
              <a href={`mailto:${STORE_CONTACT.email}`}>{STORE_CONTACT.email}</a>
            </p>
            {cms.settings.hotline && (
              <p>
                <Phone size={14} strokeWidth={1.7} aria-hidden="true" />
                <span>Hotline: {cms.settings.hotline}</span>
              </p>
            )}
          </div>
        </div>

        <div className="footer-col">
          <h3>Thương hiệu</h3>
          <Link href="/about">Về chúng tôi</Link>
          <Link href="/lookbook">Bộ sưu tập</Link>
          {onOpenCommunity && <button type="button" className="community-footer-link" onClick={onOpenCommunity}>Cộng đồng · Ưu đãi 5%</button>}
          <Link href="/lifestyle">Lifestyle</Link>
          <Link href="/lien-he">Liên hệ</Link>
        </div>

        <div className="footer-col">
          <h3>Dịch vụ khách hàng</h3>
          {policies.map((p) => (
            <Link key={p.slug} href={`/about/${p.slug}`}>
              {p.title}
            </Link>
          ))}
          {Object.entries(LEGAL_PAGES).map(([href, page]) => <Link key={href} href={href}>{page.title}</Link>)}
          <Link href="/customer/login">Tài khoản</Link>
          <Link href="/page/order_find">Tra cứu đơn hàng</Link>
        </div>

        <div className="footer-col">
          <h3>Khám phá thời trang</h3>
          <Link href="/danh-muc/nu">Thời trang nữ</Link>
          <Link href="/danh-muc/nu/new">New Arrival</Link>
          <Link href="/danh-muc/nu/sale">Ưu đãi đặc biệt</Link>
          <Link href="/yeuthich">Sản phẩm yêu thích</Link>
        </div>
      </div>

      <div className="copyright">
        <div className="copyright-inner">
          <span>© {new Date().getFullYear()} SCARLET ROSE · BESPOKE · MADE JUST FOR YOU</span>
          <span className="copyright-tagline">SCARLET ROSE ATELIER</span>
        </div>
      </div>
    </footer>
  );
}

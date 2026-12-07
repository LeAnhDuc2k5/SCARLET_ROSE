import Link from 'next/link';
import { policies } from '../features/cms/content';
import type { CMS } from '../features/cms/types';
import { BrandLogo } from './brand-logo';

export function StoreFooter({ cms }: { cms: CMS }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <BrandLogo brand={cms.settings.brand} logoUrl={cms.settings.logo_url} />
          <p className="footer-tagline">
            {cms.settings.about || 'Thời trang nữ thiết kế — Thanh lịch, chuẩn mực và tinh tế trong từng đường cắt may.'}
          </p>
          {cms.settings.hotline && (
            <p className="footer-tagline">
              <strong>Hotline:</strong> {cms.settings.hotline}
            </p>
          )}
        </div>

        <div className="footer-col">
          <h3>Thương hiệu</h3>
          <Link href="/about">Về chúng tôi</Link>
          <Link href="/lookbook">Bộ sưu tập</Link>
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
        © {new Date().getFullYear()} SCARLET ROSE · BESPOKE . MADE JUST FOR YOU
      </div>
    </footer>
  );
}

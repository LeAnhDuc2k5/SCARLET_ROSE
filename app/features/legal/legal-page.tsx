import Link from 'next/link';
import { ArrowRight, Mail } from 'lucide-react';
import { STORE_CONTACT } from '../cms/content';
import type { CMS } from '../cms/types';
import { LEGAL_PAGES, type LegalPath } from './pages';
import { OwnerNote, policySections, type LegalSection } from './policy-content';
import './legal-page.css';

export function LegalPage({ path, cms }: { path: LegalPath; cms: CMS }) {
  const page = LEGAL_PAGES[path];
  const sections: LegalSection[] = [...policySections(path), {
    id: 'lien-he', title: 'Thông tin liên hệ', body: <>
      <p>Để được hỗ trợ về đơn hàng, tài khoản hoặc dữ liệu cá nhân, bạn có thể sử dụng thông tin liên hệ đang công bố trên website:</p>
      <address className="legal-contact">
        <strong>SCARLET ROSE</strong>
        <a href={'mailto:' + STORE_CONTACT.email}><Mail size={16} aria-hidden="true" />{STORE_CONTACT.email}</a>
        <span>{STORE_CONTACT.address}</span>
        {cms.settings.hotline && <span>Hotline: {cms.settings.hotline}</span>}
      </address>
      <OwnerNote>Tên pháp nhân hoặc cá nhân vận hành, mã số đăng ký kinh doanh/mã số thuế nếu có, địa chỉ đăng ký, đầu mối phụ trách và thời gian tiếp nhận yêu cầu. Địa chỉ liên hệ bên trên không được mặc định là địa chỉ đăng ký pháp lý.</OwnerNote>
    </>,
  }];
  return <article className="legal-page" aria-labelledby="legal-title">
    <nav className="legal-breadcrumb" aria-label="Đường dẫn trang">
      <Link href="/">Trang chủ</Link><span aria-hidden="true">/</span><span>{page.title}</span>
    </nav>
    <header className="legal-hero">
      <span className="eyebrow">SCARLET ROSE · THÔNG TIN & HỖ TRỢ</span>
      <h1 id="legal-title">{page.title}</h1>
      <p>{path === '/privacy-policy' ? 'Hiểu rõ thông tin bạn chia sẻ và cách quản lý dữ liệu của mình.' : 'Những thông tin cần biết khi khám phá và mua sắm tại SCARLET ROSE.'}</p>
      <div className="legal-version"><span>Cập nhật nội dung: <time dateTime="2026-12-09">09/12/2026</time></span><span>Ngày hiệu lực: chờ chủ website xác nhận</span></div>
    </header>
    <nav className="legal-page-links" aria-label="Chính sách của SCARLET ROSE">
      {Object.entries(LEGAL_PAGES).map(([href, item]) => <Link key={href} href={href} aria-current={href === path ? 'page' : undefined}>{item.title}<ArrowRight size={15} aria-hidden="true" /></Link>)}
    </nav>
    <div className="legal-draft-note">
      <strong>Nội dung chờ chủ website xác nhận</strong>
      <p>Trang này mô tả các chức năng hiện có của website. Những mục “Cần chủ website bổ sung” là thông tin chưa được xác nhận và cần hoàn thiện trước khi ban hành chính sách chính thức.</p>
    </div>
    <div className="legal-layout">
      <aside className="legal-index">
        <nav aria-label="Mục lục">
          <h2>Trong trang này</h2>
          <ol>{sections.map((section, index) => <li key={section.id}><a href={'#' + section.id}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{section.title}</a></li>)}</ol>
        </nav>
      </aside>
      <div className="legal-sections">
        {sections.map((section, index) => <section className="legal-section" id={section.id} key={section.id} aria-labelledby={'heading-' + section.id}>
          <h2 id={'heading-' + section.id}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>
          {section.body}
        </section>)}
        <div className="legal-closing"><p>Cần trao đổi thêm với chúng tôi?</p><Link className="outline" href="/lien-he">Liên hệ SCARLET ROSE <ArrowRight size={15} aria-hidden="true" /></Link></div>
      </div>
    </div>
  </article>;
}

'use client';

import { ArrowRight, Scissors, Sparkles, Truck } from 'lucide-react';
import Link from 'next/link';
import { type Product } from '../catalog/types';
import { promo } from '../cms/media';
import { HeroCarousel } from './hero-carousel';

type Props = {
  banners: string[];
  products: Product[];
  renderCard: (p: Product) => React.JSX.Element;
};

export function HomePage({ banners, products, renderCard }: Props) {
  return ((
    <>
      <HeroCarousel banners={banners} />

      <section className="section">
        <div className="section-header">
          <span className="eyebrow">SEASON EDIT</span>
          <h1 className="section-brand-title">NEW ARRIVAL</h1>
          <div className="tabs">
            <span>Thời trang nữ</span>
          </div>
        </div>
        <div className="product-carousel">
          <div className="grid home-products" role="region" aria-label="Thời trang nữ" tabIndex={0}>{products.slice(0, 10).map(renderCard)}</div>
        </div>
        <div className="section-footer">
          <Link className="outline" href="/danh-muc/nu">
            <span>Xem tất cả</span>
            <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="atelier-strip" aria-label="Triết lý thiết kế">
        <div className="atelier-lead">
          <span className="eyebrow">ATELIER PHILOSOPHY</span>
          <h2 className="atelier-strip-title">BESPOKE · MADE JUST FOR YOU</h2>
          <p>
            Mỗi thiết kế tại SCARLET ROSE đề cao đường cắt may tinh gọn, chất liệu chọn lọc
            và phom dáng tôn nét thanh lịch riêng của người mặc.
          </p>
        </div>
        <div className="atelier-pillars">
          <div className="atelier-pillar">
            <div className="atelier-pillar-top">
              <span className="atelier-pillar-icon" aria-hidden="true"><Scissors size={16} strokeWidth={1.6} /></span>
              <span className="atelier-pillar-num" aria-hidden="true">01</span>
            </div>
            <strong>Phom dáng</strong>
            <span>Cắt may chuẩn mực, tôn dáng tự nhiên.</span>
          </div>
          <div className="atelier-pillar">
            <div className="atelier-pillar-top">
              <span className="atelier-pillar-icon" aria-hidden="true"><Sparkles size={16} strokeWidth={1.6} /></span>
              <span className="atelier-pillar-num" aria-hidden="true">02</span>
            </div>
            <strong>Chất liệu</strong>
            <span>Tuytsi, lụa và tweed chọn lọc kỹ lưỡng.</span>
          </div>
          <div className="atelier-pillar">
            <div className="atelier-pillar-top">
              <span className="atelier-pillar-icon" aria-hidden="true"><Truck size={16} strokeWidth={1.6} /></span>
              <span className="atelier-pillar-num" aria-hidden="true">03</span>
            </div>
            <strong>Dịch vụ COD</strong>
            <span>Kiểm tra đơn và giao hàng toàn quốc.</span>
          </div>
        </div>
      </section>

      <Link className="promo-wrap" href="/danh-muc/nu">
        <img
          className="promo"
          src={promo}
          alt="Khuyến mãi Giáng Sinh SCARLET ROSE"
          loading="lazy"
          width={1672}
          height={941}
        />
      </Link>

      <section className="section">
        <div className="section-header">
          <span className="eyebrow">EXCLUSIVE SELECTION</span>
          <h2 className="section-vn-title">ƯU ĐÃI ĐẶC BIỆT | BST ĐỘC QUYỀN ONLINE</h2>
        </div>
        <div className="grid">{products.slice(1, 5).map(renderCard)}</div>
        <div className="section-footer">
          <Link className="outline" href="/danh-muc/nu">
            <span>Xem tất cả</span>
            <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  ));
}

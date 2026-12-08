'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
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
          <button
            type="button"
            className="carousel-arrow left"
            aria-label="Sản phẩm trước"
            onClick={() =>
              document.querySelector('.home-products')?.scrollBy({ left: -500, behavior: 'smooth' })
            }
          >
            <ChevronLeft size={18} strokeWidth={1.6} />
          </button>
          <button
            type="button"
            className="carousel-arrow right"
            aria-label="Sản phẩm sau"
            onClick={() =>
              document.querySelector('.home-products')?.scrollBy({ left: 500, behavior: 'smooth' })
            }
          >
            <ChevronRight size={18} strokeWidth={1.6} />
          </button>
          <div className="grid home-products">{products.slice(0, 10).map(renderCard)}</div>
        </div>
        <div className="section-footer">
          <Link className="outline" href="/danh-muc/nu">
            Xem tất cả
          </Link>
        </div>
      </section>

      <section className="atelier-strip" aria-label="Triết lý thiết kế">
        <div>
          <span className="eyebrow">ATELIER PHILOSOPHY</span>
          <h2 className="atelier-strip-title">BESPOKE · MADE JUST FOR YOU</h2>
          <p>
            Mỗi thiết kế tại SCARLET ROSE đề cao đường cắt may tinh gọn, chất liệu chọn lọc
            và phom dáng tôn nét thanh lịch riêng của người mặc.
          </p>
        </div>
        <div className="atelier-pillars">
          <div className="atelier-pillar">
            <strong>Phom dáng</strong>
            <span>Cắt may chuẩn mực, tôn dáng tự nhiên.</span>
          </div>
          <div className="atelier-pillar">
            <strong>Chất liệu</strong>
            <span>Tuytsi, lụa và tweed chọn lọc kỹ lưỡng.</span>
          </div>
          <div className="atelier-pillar">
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
            Xem tất cả
          </Link>
        </div>
      </section>
    </>
  ));
}

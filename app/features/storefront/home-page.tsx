'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { type Product } from '../catalog/types';
import { promo } from '../cms/media';

type Props = {
  setPaused: React.Dispatch<React.SetStateAction<boolean>>;
  banners: string[];
  slide: number;
  setSlide: React.Dispatch<React.SetStateAction<number>>;
  products: Product[];
  renderCard: (p: Product) => React.JSX.Element;
};

export function HomePage({ setPaused, banners, slide, setSlide, products, renderCard }: Props) {
  return ((
    <>
      <section
        className="hero"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
        }}
      >
        <Link className="hero-link" href="/danh-muc/nu">
          <img
            className="hero-img"
            fetchPriority="high"
            src={banners[slide % banners.length]}
            alt="Bộ sưu tập thời trang SCARLET ROSE"
          />
        </Link>
        <button
          type="button"
          className="prev"
          onClick={() => setSlide((slide + banners.length - 1) % banners.length)}
          aria-label="Trước"
        >
          <ChevronLeft size={18} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          className="next"
          onClick={() => setSlide((slide + 1) % banners.length)}
          aria-label="Sau"
        >
          <ChevronRight size={18} strokeWidth={1.6} />
        </button>
        <div className="dots">
          {banners.map((_, i) => (
            <button
              type="button"
              key={i}
              aria-label={`Banner ${i + 1}`}
              className={i === slide ? 'active' : ''}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>
      </section>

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

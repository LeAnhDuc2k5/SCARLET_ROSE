'use client';

import { useEffect, useRef, useState } from 'react';
import { Heart, Minus, Plus, Play, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { colorName } from './colors';
import { money } from '../../lib/format';
import { type Product } from './types';
import { colorInStock, variantStock } from './stock';

type Props = {
  product: Product;
  activeImage: number;
  setActiveImage: React.Dispatch<React.SetStateAction<number>>;
  hydrated: boolean;
  setZoom: React.Dispatch<React.SetStateAction<boolean>>;
  color: string;
  setColor: React.Dispatch<React.SetStateAction<string>>;
  sizes: string[];
  size: string;
  setSize: React.Dispatch<React.SetStateAction<string>>;
  setSizeGuide: React.Dispatch<React.SetStateAction<boolean>>;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  quantity: number;
  error: string;
  cartReady: boolean;
  addToCart: (p: Product, s: string, c: string, n?: number) => void;
  toggleFavorite: (id: number) => void;
  favorites: number[];
  products: Product[];
  renderCard: (p: Product) => React.JSX.Element;
};

export function ProductDetail({
  product,
  activeImage,
  setActiveImage,
  hydrated,
  setZoom,
  color,
  setColor,
  sizes,
  size,
  setSize,
  setSizeGuide,
  setQuantity,
  quantity,
  error,
  cartReady,
  addToCart,
  toggleFavorite,
  favorites,
  products,
  renderCard
}: Props) {
  const selectedColor = color || product.colors[0];
  const stock = variantStock(product, size, selectedColor);
  const available = colorInStock(product, selectedColor);
  const mediaCount = product.images.length + (product.video_urls?.length || 0);
  const [activeVideo, setActiveVideo] = useState<number | null>(null);
  const [videoError, setVideoError] = useState(false);
  const mediaTrack = useRef<HTMLDivElement>(null);
  const trackWidth = useRef(0);
  const scrolledMedia = useRef(0);
  const currentMedia = activeVideo === null ? activeImage : product.images.length + activeVideo;

  function selectMedia(index: number) {
    if (index === currentMedia || index < 0 || index >= mediaCount) return;
    setVideoError(false);
    if (index < product.images.length) {
      setActiveVideo(null);
      setActiveImage(index);
    } else {
      setActiveVideo(index - product.images.length);
    }
  }

  useEffect(() => {
    setActiveVideo(null);
    setVideoError(false);
    scrolledMedia.current = 0;
    if (mediaTrack.current) mediaTrack.current.scrollLeft = 0;
  }, [product.id, product.images]);

  useEffect(() => {
    const track = mediaTrack.current;
    if (!track) return;
    if (window.matchMedia('(max-width: 900px)').matches && scrolledMedia.current !== currentMedia) {
      track.scrollLeft = currentMedia * track.clientWidth;
      scrolledMedia.current = currentMedia;
    }
    const observer = new ResizeObserver(() => {
      if (trackWidth.current === track.clientWidth) return;
      trackWidth.current = track.clientWidth;
      if (window.matchMedia('(max-width: 900px)').matches) {
        track.scrollLeft = currentMedia * track.clientWidth;
      }
    });
    observer.observe(track);
    track.querySelectorAll('video').forEach(video => {
      if (Number(video.dataset.mediaIndex) !== currentMedia) video.pause();
    });
    return () => observer.disconnect();
  }, [currentMedia]);
  useEffect(() => {
    const track = mediaTrack.current;
    if (!track) return;
    let startX = 0;
    let startY = 0;
    const start = (event: TouchEvent) => {
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    };
    const move = (event: TouchEvent) => {
      if (event.touches.length !== 1 || !window.matchMedia('(max-width: 900px)').matches) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      const outward = (track.scrollLeft <= 1 && dx > 0)
        || (track.scrollLeft >= track.scrollWidth - track.clientWidth - 1 && dx < 0);
      if (outward && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) && event.cancelable) {
        event.preventDefault();
      }
    };
    // Keep outward swipes at the ends of the gallery from triggering browser history.
    track.addEventListener('touchstart', start, { passive: true });
    track.addEventListener('touchmove', move, { passive: false });
    return () => {
      track.removeEventListener('touchstart', start);
      track.removeEventListener('touchmove', move);
    };
  }, [product.id]);
  const isSale = product.original_price !== undefined && product.original_price > product.price;
  const discountPct = isSale && product.original_price
    ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
    : 0;

  return ((
    <>
      <nav className="store-breadcrumb" aria-label="Đường dẫn sản phẩm">
        <Link href="/">Trang chủ</Link>
        <span aria-hidden="true">/</span>
        <Link href="/danh-muc/nu">Sản phẩm</Link>
        <span aria-hidden="true">/</span>
        <span className="breadcrumb-current">{product.name}</span>
      </nav>

      <div className="detail">
        <div className="gallery detail-gallery">
          <div className="thumbs">
            {product.images.map((url, index) => (
              <button type="button" key={url} className={currentMedia === index ? 'active-thumb' : ''}
                onClick={() => selectMedia(index)} aria-label={`Ảnh ${index + 1}`} aria-pressed={currentMedia === index}>
                <img loading="lazy" decoding="async" src={url} alt={product.name} />
              </button>
            ))}
            {(product.video_urls || []).map((url, index) => (
              <button type="button" key={url} className={`video-thumb ${activeVideo === index ? 'active-thumb' : ''}`}
                aria-label={`Video sản phẩm ${index + 1}`} aria-pressed={activeVideo === index}
                onClick={() => selectMedia(product.images.length + index)}>
                <Play size={22} /><span>Video {index + 1}</span>
              </button>
            ))}
          </div>
          <div className="detail-stage">
            <div className="detail-media-track" ref={mediaTrack} role="region" aria-label="Ảnh và video sản phẩm" tabIndex={0}
              onScroll={(event) => {
                const track = event.currentTarget;
                if (track.clientWidth && window.matchMedia('(max-width: 900px)').matches) {
                  const index = Math.round(track.scrollLeft / track.clientWidth);
                  scrolledMedia.current = index;
                  selectMedia(index);
                }
              }}
              onKeyDown={(event) => {
                if (mediaCount < 2 || (event.target as HTMLElement).closest('video')) return;
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const direction = event.key === 'ArrowLeft' ? -1 : 1;
                if (window.matchMedia('(max-width: 900px)').matches) {
                  const track = event.currentTarget;
                  track.scrollBy({ left: direction * track.clientWidth, behavior: 'smooth' });
                } else {
                  selectMedia((currentMedia + direction + mediaCount) % mediaCount);
                }
              }}>
              {product.images.map((url, index) => (
                <button type="button" key={url}
                  className={`zoom-trigger detail-media-slide ${currentMedia === index ? 'is-active' : ''}`}
                  aria-hidden={currentMedia !== index} tabIndex={currentMedia === index ? 0 : -1}
                  disabled={!hydrated} aria-label="Phóng to ảnh"
                  onClick={() => { if (activeVideo === null) setZoom(true); }}>
                  <img className={currentMedia === index ? 'main-photo' : 'gallery-photo'} draggable={false}
                    decoding="async" loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'auto'}
                    src={url} alt={product.name} />
                </button>
              ))}
              {(product.video_urls || []).map((url, index) => (
                <div key={url} className={`product-video-player detail-media-slide ${activeVideo === index ? 'is-active' : ''}`}
                  aria-hidden={activeVideo !== index}>
                  <video controls playsInline preload={activeVideo === index ? 'metadata' : 'none'} src={url}
                    data-media-index={product.images.length + index} aria-label={`Video ${product.name}`}
                    tabIndex={activeVideo === index ? 0 : -1}
                    onError={() => { if (activeVideo === index) setVideoError(true); }} />
                  {videoError && activeVideo === index && <p role="status">Không thể phát video này. Vui lòng thử lại sau.</p>}
                </div>
              ))}
            </div>
            {mediaCount > 1 && (
              <span className="detail-media-count" aria-live="polite" aria-atomic="true">
                {currentMedia + 1} / {mediaCount}
              </span>
            )}
          </div>
        </div>

        <div className="info">
          <div className="detail-header-block">
            <span className="eyebrow">SCARLET ROSE · {product.category}</span>
            <h1>{product.name}</h1>
          </div>

          <h2 className="detail-price">
            <span>{money(product.price)}</span>
            {isSale && product.original_price !== undefined && (
              <>
                <del>{money(product.original_price)}</del>
                {discountPct > 0 && <span className="detail-discount-pill">-{discountPct}%</span>}
              </>
            )}
          </h2>

          <div className="detail-option-block">
            <p className="option-label" style={{ marginBottom: 10 }}>
              Màu sắc: <span className="option-value">{colorName(color || product.colors[0], product)}</span>
            </p>
            <div className="choices">
              {product.colors.map((c) => (
                <button
                  type="button"
                  key={c}
                  aria-label={`Màu ${colorName(c, product)}`}
                  title={colorName(c, product)}
                  aria-pressed={(color || product.colors[0]) === c}
                  className={(color || product.colors[0]) === c ? 'chosen' : ''}
                  style={{ background: c }}
                  onClick={() => { setColor(c); setQuantity(1); }}
                />
              ))}
            </div>
          </div>

          <div className="detail-option-block">
            <div className="detail-option-heading">
              <p className="option-label">Kích cỡ</p>
              <button type="button" className="size-guide-link" onClick={() => setSizeGuide(true)}>
                Kiểm tra size của bạn
              </button>
            </div>
            <div className="sizes">
              {sizes.map((s) => (
                <button
                  type="button"
                  key={s}
                  className={size === s ? 'selected' : ''}
                  disabled={variantStock(product, s, selectedColor) === 0}
                  title={variantStock(product, s, selectedColor) === 0 ? 'Size ' + s + ' đã hết hàng' : 'Size ' + s}
                  onClick={() => { setSize(s); setQuantity(1); }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <p
            className={`stock-status ${!available || (size && !stock) ? 'error stock-out' : size && stock ? 'stock-in' : 'stock-idle'}`}
            role="status"
          >
            {!available ? 'Màu này đã hết hàng.' : size ? (stock ? 'Còn ' + stock + ' sản phẩm' : 'Size này đã hết hàng.') : 'Chọn size để xem số lượng còn lại.'}
          </p>

          <div className="detail-quantity-row">
            <p className="option-label">Số lượng</p>
            <div className="quantity">
              <button type="button" aria-label="Giảm số lượng" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                <Minus size={14} aria-hidden="true" />
              </button>
              <span>{quantity}</span>
              <button type="button" aria-label="Tăng số lượng" disabled={!size || quantity >= Math.min(stock, 100)} onClick={() => setQuantity(Math.min(stock, 100, quantity + 1))}>
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {error && <p className="error detail-error-banner" role="alert">{error}</p>}

          <div className="detail-cta-row">
            <button
              type="button"
              className="solid"
              disabled={!cartReady || !available || Boolean(size && stock === 0)}
              onClick={() => addToCart(product, size, color || product.colors[0], quantity)}
            >
              THÊM VÀO GIỎ
            </button>
            <button
              type="button"
              className={`outline inline detail-fav-btn ${favorites.includes(product.id) ? 'is-favorited' : ''}`}
              aria-label="Yêu thích"
              aria-pressed={favorites.includes(product.id)}
              onClick={() => toggleFavorite(product.id)}
            >
              <Heart
                size={18}
                strokeWidth={1.6}
                fill={favorites.includes(product.id) ? '#061737' : 'none'}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="detail-service-strip" aria-label="Cam kết dịch vụ">
            <div>
              <Truck size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>Giao hàng toàn quốc</span>
            </div>
            <div>
              <ShieldCheck size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>Thanh toán COD</span>
            </div>
            <div>
              <RefreshCw size={15} strokeWidth={1.6} aria-hidden="true" />
              <span>Hỗ trợ đổi trả</span>
            </div>
          </div>

          <div className="detail-accordions">
            <details open>
              <summary>GIỚI THIỆU</summary>
              <p>{product.description || 'Thông tin chất liệu sẽ được cập nhật.'}</p>
            </details>
            <details>
              <summary>CHI TIẾT SẢN PHẨM</summary>
              <p>
                Danh mục: {product.category}.
              </p>
            </details>
            <details>
              <summary>BẢO QUẢN</summary>
              <p>Xem hướng dẫn trên nhãn sản phẩm.</p>
            </details>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-header">
          <span className="eyebrow">CURATED FOR YOU</span>
          <h2 className="section-vn-title">SẢN PHẨM LIÊN QUAN</h2>
        </div>
        <div className="grid">
          {products
            .filter((p) => p.category === product.category && p.id !== product.id)
            .slice(0, 4)
            .map(renderCard)}
        </div>
      </section>
    </>
  ));
}

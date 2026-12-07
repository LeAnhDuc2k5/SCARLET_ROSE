'use client';

import { useEffect, useState } from 'react';
import { Heart, Minus, Plus, Play } from 'lucide-react';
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
  const [activeVideo, setActiveVideo] = useState<number | null>(null);
  const [videoError, setVideoError] = useState(false);
  useEffect(() => { setActiveVideo(null); setVideoError(false); }, [product.id]);
  return ((
    <>
      <div className="detail">
        <div className="gallery detail-gallery">
          <div className="thumbs">
            {product.images.map((s, i) => (
              <button
                type="button"
                key={s}
                className={activeVideo === null && activeImage === i ? 'active-thumb' : ''}
                onClick={() => { setActiveVideo(null); setActiveImage(i); }}
                aria-label={`Ảnh ${i + 1}`}
              >
                <img loading="lazy" decoding="async" src={s} alt={product.name} />
              </button>
            ))}
            {(product.video_urls || []).map((url, index) => <button type="button" key={url} className={`video-thumb ${activeVideo === index ? 'active-thumb' : ''}`} aria-label={`Video sản phẩm ${index + 1}`} onClick={() => { setActiveVideo(index); setVideoError(false); }}><Play size={22} /><span>Video {index + 1}</span></button>)}
          </div>
          {activeVideo !== null && product.video_urls?.[activeVideo] ? <div className="product-video-player"><video key={product.video_urls[activeVideo]} controls playsInline preload="metadata" src={product.video_urls[activeVideo]} aria-label={`Video ${product.name}`} onError={() => setVideoError(true)} />{videoError && <p role="status">Không thể phát video này. Vui lòng thử lại sau.</p>}</div> : <button
            type="button"
            className="zoom-trigger"
            disabled={!hydrated}
            onClick={() => setZoom(true)}
            aria-label="Phóng to ảnh"
          >
            <img
              className="main-photo"
              decoding="async"
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
            />
          </button>}
        </div>

        <div className="info">
          <div>
            <span className="detail-sku">SKU: {product.sku || `DEMO-${product.id}`}</span>
            <h1>{product.name}</h1>
          </div>

          <h2 className="detail-price">
            {money(product.price)}{' '}
            {product.original_price !== undefined && product.original_price > product.price && (
              <del>{money(product.original_price)}</del>
            )}
          </h2>

          <div>
            <p className="option-label" style={{ marginBottom: 10 }}>
              Màu sắc: {colorName(color || product.colors[0], product)}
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
                  onClick={() => { setColor(c); setSize(''); setQuantity(1); }}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="option-label" style={{ marginBottom: 10 }}>
              Kích cỡ
            </p>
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

          <p className={available ? 'stock-status' : 'stock-status error'} role="status">
            {!available ? 'Màu này đã hết hàng.' : size ? (stock ? 'Còn ' + stock + ' sản phẩm' : 'Size này đã hết hàng.') : 'Chọn size để xem số lượng còn lại.'}
          </p>

          <button type="button" className="size-guide-link" onClick={() => setSizeGuide(true)}>
            Kiểm tra size của bạn
          </button>

          <div>
            <p className="option-label" style={{ marginBottom: 10 }}>
              Số lượng
            </p>
            <div className="quantity">
              <button type="button" aria-label="Giảm số lượng" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                <Minus size={14} />
              </button>
              <span>{quantity}</span>
              <button type="button" aria-label="Tăng số lượng" disabled={!size || quantity >= Math.min(stock, 100)} onClick={() => setQuantity(Math.min(stock, 100, quantity + 1))}>
                <Plus size={14} />
              </button>
            </div>
          </div>

          {error && <p className="error">{error}</p>}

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
              className="outline inline"
              aria-label="Yêu thích"
              onClick={() => toggleFavorite(product.id)}
            >
              <Heart
                size={18}
                strokeWidth={1.6}
                fill={favorites.includes(product.id) ? '#061737' : 'none'}
              />
            </button>
          </div>

          <details open>
            <summary>GIỚI THIỆU</summary>
            <p>{product.description || 'Thông tin chất liệu sẽ được cập nhật.'}</p>
          </details>
          <details>
            <summary>CHI TIẾT SẢN PHẨM</summary>
            <p>
              Mã: {product.sku || `DEMO-${product.id}`}. Danh mục: {product.category}.
            </p>
          </details>
          <details>
            <summary>BẢO QUẢN</summary>
            <p>Xem hướng dẫn trên nhãn sản phẩm.</p>
          </details>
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

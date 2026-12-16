'use client';

import { Heart, ShoppingBag, Video } from 'lucide-react';
import { colorName } from './colors';
import Link from 'next/link';
import { money } from '../../lib/format';
import { type Product } from './types';

type ProductCardProps = {
  product: Product;
  isFavorite: boolean;
  onToggleFavorite: (id: number) => void;
  onQuickAdd: (product: Product) => void;
};

export function ProductCard({
  product: p,
  isFavorite,
  onToggleFavorite,
  onQuickAdd,
}: ProductCardProps) {
  const isSale = p.original_price !== undefined && p.original_price > p.price;
  const discountPct = isSale && p.original_price
    ? Math.round(((p.original_price - p.price) / p.original_price) * 100)
    : 0;

  return (
    <article className="product">
      <Link className="photo" href={`/sanpham/${p.id}`}>
        <img loading="lazy" decoding="async" src={p.images[0]} alt={p.name} />
        {p.images[1] && (
          <img loading="lazy" decoding="async" className="alternate" src={p.images[1]} alt="" />
        )}
        <div className="badge-stack">
          <span className="new">NEW</span>
          {isSale && discountPct > 0 && <span className="sale-badge">-{discountPct}%</span>}
        </div>
        {!!p.video_urls?.length && <span className="product-video-badge"><Video size={13} aria-hidden="true" /> Video</span>}
      </Link>

      <div className="card-meta">
        <div className="swatches" aria-label="Màu sắc">
          {p.colors.map((c) => (
            <span key={c} style={{ background: c }} title={colorName(c, p)} />
          ))}
        </div>
        <button
          type="button"
          aria-label="Yêu thích"
          aria-pressed={isFavorite}
          className={`icon heart ${isFavorite ? 'is-favorited' : ''}`}
          onClick={() => onToggleFavorite(p.id)}
        >
          <Heart
            size={17}
            strokeWidth={1.6}
            fill={isFavorite ? '#061737' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      <Link className="name" href={`/sanpham/${p.id}`}>
        {p.name}
      </Link>

      <div className="price-row">
        <div className="price-group">
          <strong>{money(p.price)}</strong>
          {isSale && p.original_price !== undefined && (
            <del>{money(p.original_price)}</del>
          )}
        </div>
        <button
          type="button"
          className="bag"
          aria-label="Chọn size"
          onClick={() => onQuickAdd(p)}
        >
          <ShoppingBag size={16} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

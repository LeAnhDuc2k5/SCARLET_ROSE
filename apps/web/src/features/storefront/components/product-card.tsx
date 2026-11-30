"use client";
import { Plus } from "lucide-react";
import type { Product } from "@/features/catalog/model/product";
import { formatMoney } from "@/features/catalog/model/product";
import { ResponsiveImage } from "@/features/media/components/responsive-image";
export function ProductCard({
  product,
  onQuickView,
}: {
  product: Product;
  onQuickView: (product: Product) => void;
}) {
  return (
    <article className="product-card">
      <div className="product-card__media">
        <button
          className="product-card__image-button"
          onClick={() => onQuickView(product)}
          aria-label={"Xem " + product.name}
        >
          <ResponsiveImage
            src={product.image}
            alt={product.name}
            className="product-card__image"
            sizes="(max-width:600px) 46vw,(max-width:1024px) 30vw,23vw"
          />
        </button>
        {product.badge && (
          <span className="product-badge">{product.badge}</span>
        )}
        <button
          className="product-card__quick"
          onClick={() => onQuickView(product)}
          aria-label={"Chọn kích cỡ " + product.name}
        >
          <Plus size={19} />
          <span>Xem nhanh</span>
        </button>
      </div>
      <div className="product-card__details">
        <div className="color-swatches" aria-label="Màu sản phẩm">
          {product.colors.map((color) => (
            <button
              type="button"
              key={color.id}
              className="swatch swatch--small"
              style={{ "--swatch": color.hex } as React.CSSProperties}
              aria-label={"Xem màu " + color.name}
              onClick={() => onQuickView(product)}
            />
          ))}
        </div>
        <button className="product-name" onClick={() => onQuickView(product)}>
          {product.name}
        </button>
        <p className="product-price">
          {formatMoney(product.price)}
          {product.originalPrice && (
            <del>{formatMoney(product.originalPrice)}</del>
          )}
        </p>
      </div>
    </article>
  );
}

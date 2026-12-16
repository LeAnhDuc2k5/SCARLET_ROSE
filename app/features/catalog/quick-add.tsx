'use client';

import { X } from 'lucide-react';
import { money } from '../../lib/format';
import { type Product } from './types';
import { colorName } from './colors';
import { colorInStock, variantStock } from './stock';

type Props = {
  setQuickProduct: React.Dispatch<React.SetStateAction<Product | null>>;
  quickProduct: Product;
  color: string;
  setColor: React.Dispatch<React.SetStateAction<string>>;
  sizes: string[];
  size: string;
  setSize: React.Dispatch<React.SetStateAction<string>>;
  error: string;
  cartReady: boolean;
  addToCart: (p: Product, s: string, c: string, n?: number) => void;
};

export function QuickAdd({ setQuickProduct, quickProduct, color, setColor, sizes, size, setSize, error, cartReady, addToCart }: Props) {
  const selectedColor = color || quickProduct.colors[0];
  const available = colorInStock(quickProduct, selectedColor);
  const selectedStock = size ? variantStock(quickProduct, size, selectedColor) : null;
  const isSale = quickProduct.original_price !== undefined && quickProduct.original_price > quickProduct.price;
  return (<>
    <div className="shade" onClick={() => setQuickProduct(null)} />
    <div className="modal quick-add-modal" role="dialog" aria-modal="true" aria-label={quickProduct.name}>
      <button
        type="button"
        className="icon close"
        onClick={() => setQuickProduct(null)}
        aria-label="Đóng"
      >
        <X size={18} aria-hidden="true" />
      </button>
      <div className="quick-add-head">
        {quickProduct.images[0] && (
          <img className="quick-add-thumb" src={quickProduct.images[0]} alt={quickProduct.name} />
        )}
        <div className="quick-add-meta">
          <span className="eyebrow">CHỌN NHANH</span>
          <h2>{quickProduct.name}</h2>
          <div className="price-group quick-add-price">
            <strong>{money(quickProduct.price)}</strong>
            {isSale && quickProduct.original_price !== undefined && (
              <del>{money(quickProduct.original_price)}</del>
            )}
          </div>
        </div>
      </div>
      <div>
        <p className="option-label" style={{ marginBottom: 10 }}>
          Màu sắc: <span className="option-value">{colorName(color || quickProduct.colors[0], quickProduct)}</span>
        </p>
        <div className="choices">
          {quickProduct.colors.map((c) => (
            <button
              type="button"
              key={c}
              aria-label={`Màu ${colorName(c, quickProduct)}`}
              title={colorName(c, quickProduct)}
              aria-pressed={(color || quickProduct.colors[0]) === c}
              className={(color || quickProduct.colors[0]) === c ? 'chosen' : ''}
              style={{ background: c }}
              onClick={() => { setColor(c); }}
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
              className={size === s ? 'selected' : ''}
              disabled={variantStock(quickProduct, s, selectedColor) === 0}
              title={variantStock(quickProduct, s, selectedColor) === 0 ? 'Size ' + s + ' đã hết hàng' : 'Size ' + s}
              key={s}
              onClick={() => setSize(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      {!available ? (
        <p className="stock-status error stock-out" role="status">Màu này đã hết hàng.</p>
      ) : selectedStock !== null && (
        <p className={`stock-status ${selectedStock > 0 ? 'stock-in' : 'error stock-out'}`} role="status">
          {selectedStock > 0 ? `Còn ${selectedStock} sản phẩm` : 'Size này đã hết hàng.'}
        </p>
      )}
      {error && <p className="error detail-error-banner" role="alert">{error}</p>}
      <button
        type="button"
        className="solid"
        disabled={!cartReady || !available || Boolean(size && variantStock(quickProduct, size, selectedColor) === 0)}
        onClick={() => addToCart(quickProduct, size, color || quickProduct.colors[0])}
      >
        THÊM VÀO GIỎ
      </button>
    </div>
  </>);
}

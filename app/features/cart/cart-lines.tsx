'use client';

import { Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import { variantProduct, variantUrl } from '../catalog/variants';
import { money } from '../../lib/format';
import { variantStock } from '../catalog/stock';
import { type Product } from '../catalog/types';
import type { CartLine as Line } from './types';

type Props = {
  cartReady: boolean;
  cart: Line[];
  setDrawer: React.Dispatch<React.SetStateAction<boolean>>;
  products: Product[];
  changeCart: (update: (previous: Line[]) => Line[]) => void;
  total: number;
};

export function CartLines({ cartReady, cart, setDrawer, products, changeCart, total }: Props) {
  return (<>
    {!cartReady ? (
      <p role="status">Đang tải giỏ hàng…</p>
    ) : cart.length === 0 ? (
      <div className="empty-state">
        <p>Giỏ hàng của bạn đang trống.</p>
        <Link className="outline" href="/danh-muc/nu" onClick={() => setDrawer(false)}>
          Khám phá bộ sưu tập
        </Link>
      </div>
    ) : (
      cart.map((l, i) => {
        const base = products.find((item) => item.id === l.id);
        if (!base) return null;
        const p = variantProduct(base, l.size, l.color);
        const stock = variantStock(p, l.size, l.color);
        return (
          <div className="cartline" key={`${l.id}-${l.size}-${l.color}-${i}`}>
            <img loading="lazy" decoding="async" src={p.images[0]} alt={p.name} />
            <div className="cartline-info">
              <Link href={variantUrl(p, p.variants?.find(v => v.size === l.size && v.color === l.color) || { ...l, stock: 0 })} onClick={() => setDrawer(false)}>
                {p.name}
              </Link>
              <div className="cartline-meta">
                <span>Size: {l.size}</span>
                <span>·</span>
                <span className="color" style={{ background: l.color }} title={l.color} />
              </div>
              <strong>{money(p.price * l.qty)}</strong>
              {l.qty > stock && <p className="error" role="status">{stock === 0 ? 'Size này đã hết hàng. Vui lòng xóa hoặc chọn size khác.' : 'Chỉ còn ' + stock + ' sản phẩm cho size và màu này.'}</p>}
              <div className="cartline-actions">
                <div className="quantity">
                  <button
                    type="button"
                    aria-label="Giảm số lượng"
                    disabled={!cartReady}
                    onClick={() =>
                      changeCart((a) =>
                        a.map((x, j) => (j === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x))
                      )
                    }
                  >
                    <Minus size={14} />
                  </button>
                  <span>{l.qty}</span>
                  <button
                    type="button"
                    aria-label="Tăng số lượng"
                    disabled={!cartReady || l.qty >= Math.min(stock, 100)}
                    onClick={() =>
                      changeCart((a) =>
                        a.map((x, j) => (j === i ? { ...x, qty: Math.min(stock, 100, x.qty + 1) } : x))
                      )
                    }
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  className="remove-link"
                  disabled={!cartReady}
                  onClick={() => changeCart((a) => a.filter((_, j) => i !== j))}
                >
                  Xóa
                </button>
              </div>
            </div>
          </div>
        );
      })
    )}
    <div className="total">
      <span>Tổng cộng:</span>
      <strong>{money(total)}</strong>
    </div>
  </>);
}

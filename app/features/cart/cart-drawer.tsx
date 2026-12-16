'use client';

import { ShoppingBag, X } from 'lucide-react';
import Link from 'next/link';

type Props = {
  setDrawer: React.Dispatch<React.SetStateAction<boolean>>;
  count: number;
  cartList: React.JSX.Element;
};

export function CartDrawer({ setDrawer, count, cartList }: Props) {
  return (<>
    <div className="shade" onClick={() => setDrawer(false)} />
    <aside className="drawer" aria-label="Giỏ hàng">
      <div className="drawer-title">
        <div className="drawer-title-group">
          <ShoppingBag size={18} strokeWidth={1.6} aria-hidden="true" />
          <h2>Giỏ hàng</h2>
          <span className="drawer-count">{count}</span>
        </div>
        <button type="button" className="icon" onClick={() => setDrawer(false)} aria-label="Đóng">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="drawer-body">
        {cartList}
      </div>
      <div className="drawer-foot">
        <Link className="solid" href="/giohang" onClick={() => setDrawer(false)}>
          XEM GIỎ HÀNG
        </Link>
      </div>
    </aside>
  </>);
}

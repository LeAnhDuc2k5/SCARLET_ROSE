'use client';

import { X } from 'lucide-react';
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
        <h2>Giỏ hàng {count}</h2>
        <button type="button" className="icon" onClick={() => setDrawer(false)} aria-label="Đóng">
          <X size={18} />
        </button>
      </div>
      {cartList}
      <Link className="solid" href="/giohang" onClick={() => setDrawer(false)}>
        XEM GIỎ HÀNG
      </Link>
    </aside>
  </>);
}

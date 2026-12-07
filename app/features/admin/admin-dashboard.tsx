'use client';

import { money } from '../../lib/format';
import type { AdminProduct, Variant } from '../catalog/types';
import { type Order } from '../orders/types';
import type { Profile } from './types';
import { colorName } from '../catalog/colors';

type Props = {
  products: AdminProduct[];
  variants: Variant[];
  profiles: Profile[];
  orders: Order[];
};

export function AdminDashboard({ products, variants, profiles, orders }: Props) {
  return (<>
    <div className="admin-stats">
      {[
        ['Sản phẩm nữ', products.length],
        ['Đang hiển thị', products.filter((p) => p.active).length],
        ['Tổng tồn kho', variants.reduce((n, v) => n + v.stock, 0)],
        ['Hồ sơ khách hàng', profiles.length],
      ].map(([k, v]) => (
        <article key={String(k)}>
          <small>{k}</small>
          <strong>{v}</strong>
        </article>
      ))}
    </div>

    <div className="admin-stats">
      <article>
        <small>Đơn hàng</small>
        <strong>{orders.length}</strong>
      </article>
      <article>
        <small>COD đã thu</small>
        <strong>
          {money(
            orders
              .filter((o) => o.status === 'completed' && o.payment_status === 'paid')
              .reduce((n, o) => n + Number(o.total), 0)
          )}
        </strong>
      </article>
    </div>

    <h2>Biến thể sắp hết hàng (≤ 5)</h2>
    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>Sản phẩm</th>
            <th>Size</th>
            <th>Màu</th>
            <th>Tồn</th>
          </tr>
        </thead>
        <tbody>
          {variants
            .filter((v) => v.stock <= 5)
            .slice(0, 20)
            .map((v) => (
              <tr key={v.id}>
                <td>{products.find((p) => p.id === v.product_id)?.name}</td>
                <td>{v.size}</td>
                <td><span className="named-color"><span className="color-dot" style={{ background: v.color }} />{colorName(v.color, products.find(product => product.id === v.product_id))}</span></td>
                <td>{v.stock}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  </>);
}

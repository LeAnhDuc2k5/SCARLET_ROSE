'use client';
import type { StockHistoryEntry } from './types';
import type { AdminProduct, Variant } from '../catalog/types';
import { colorName } from '../catalog/colors';

type Props = {
  history: StockHistoryEntry[];
  variants: Variant[];
  products: AdminProduct[];
};

export function StockHistory({ history, variants, products }: Props) {
  return (<div className="admin-table">
    <table>
      <thead>
        <tr>
          <th>Thời điểm</th>
          <th>Biến thể</th>
          <th>Trước</th>
          <th>Sau</th>
          <th>Thay đổi</th>
        </tr>
      </thead>
      <tbody>
        {history.map((h) => (
          <tr key={h.id}>
            <td>{new Date(h.created_at).toLocaleString('vi-VN')}</td>
            <td>{(() => { const variant = variants.find(variant => variant.id === h.variant_id); const product = products.find(product => product.id === variant?.product_id); return variant ? `${product?.name || 'Sản phẩm'} · ${variant.size} · ${colorName(variant.color, product)}` : `Biến thể #${h.variant_id}`; })()}</td>
            <td>{h.previous_stock}</td>
            <td>{h.new_stock}</td>
            <td>{h.new_stock - h.previous_stock}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>);
}

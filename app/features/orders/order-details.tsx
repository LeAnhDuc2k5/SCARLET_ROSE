import { money } from '../../lib/format';
import { statusLabels } from './constants';
import type { Order } from './types';

export function OrderDetails({ order: o }: { order: Order }) {
  return (
    <div className="order-details">
      <p>
        Mã đơn: <strong>{o.id}</strong>
      </p>
      <p>
        {new Date(o.created_at).toLocaleString('vi-VN')} ·{' '}
        <strong>{statusLabels[o.status] || o.status}</strong>
      </p>
      <p>
        Người nhận: {o.recipient} · {o.phone}
      </p>
      <p>Địa chỉ: {o.address}</p>
      {o.note && <p>Ghi chú: {o.note}</p>}

      <div className="admin-table">
        <table>
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>Size / màu</th>
              <th>SL</th>
              <th>Đơn giá</th>
            </tr>
          </thead>
          <tbody>
            {o.order_items.map((i) => (
              <tr key={i.id}>
                <td>{i.product_name}</td>
                <td>
                  {i.size} / {i.color}
                </td>
                <td>{i.quantity}</td>
                <td>{money(i.unit_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p>
        Tiền hàng: {money(o.subtotal)} · Giảm giá: {money(o.discount)} · Phí ship:{' '}
        {money(o.shipping_fee)}
      </p>
      {o.coupon_code && <p>Mã giảm giá: {o.coupon_code}</p>}
      <p>
        <strong>Tổng thanh toán: {money(o.total)}</strong>
      </p>
      <p>
        COD · {o.payment_status === 'paid' ? 'Đã thu tiền' : 'Chưa thu tiền'}
      </p>
      <p>Mã vận đơn: {o.tracking_code || 'Chưa cập nhật'}</p>
    </div>
  );
}

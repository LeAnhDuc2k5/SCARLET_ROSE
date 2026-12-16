import { MapPin, Truck } from 'lucide-react';
import { money } from '../../lib/format';
import { colorName } from '../catalog/colors';
import { statusLabels } from './constants';
import type { Order } from './types';

export function OrderDetails({ order: o }: { order: Order }) {
  return (
    <div className="order-details">
      <div className="order-details-head">
        <div>
          <span className="order-details-label">Mã đơn hàng</span>
          <strong className="order-details-code">{o.id}</strong>
          <p className="order-details-date">
            Đặt lúc {new Date(o.created_at).toLocaleString('vi-VN')}
          </p>
        </div>
        <span className={`order-status-pill is-${o.status}`}>
          {statusLabels[o.status] || o.status}
        </span>
      </div>

      <div className="order-details-meta-grid">
        <div className="order-info-box">
          <div className="order-info-head">
            <MapPin size={15} strokeWidth={1.7} aria-hidden="true" />
            <span>Thông tin nhận hàng</span>
          </div>
          <p><strong>{o.recipient}</strong> · {o.phone}</p>
          <p>{o.address}</p>
          {o.note && <p className="order-note">Ghi chú: {o.note}</p>}
        </div>

        <div className="order-info-box">
          <div className="order-info-head">
            <Truck size={15} strokeWidth={1.7} aria-hidden="true" />
            <span>Thanh toán & Vận chuyển</span>
          </div>
          <p>
            Phương thức: <strong>COD</strong> ·{' '}
            <span className={o.payment_status === 'paid' ? 'order-paid' : 'order-unpaid'}>
              {o.payment_status === 'paid' ? 'Đã thu tiền' : 'Chưa thu tiền'}
            </span>
          </p>
          <p>
            Mã vận đơn: <strong>{o.tracking_code || 'Chưa cập nhật'}</strong>
          </p>
        </div>
      </div>

      <div className="order-items-table">
        <table>
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>Phân loại</th>
              <th>SL</th>
              <th>Đơn giá</th>
            </tr>
          </thead>
          <tbody>
            {o.order_items.map((i) => (
              <tr key={i.id}>
                <td className="order-item-name">{i.product_name}</td>
                <td>
                  <span className="order-item-variant">
                    <span>Size {i.size}</span>
                    <span aria-hidden="true">·</span>
                    <span className="color" style={{ background: i.color }} title={colorName(i.color)} />
                    <span>{colorName(i.color)}</span>
                  </span>
                </td>
                <td>{i.quantity}</td>
                <td className="order-item-price">{money(i.unit_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="order-totals-box">
        <p>
          <span>Tiền hàng</span>
          <strong>{money(o.subtotal)}</strong>
        </p>
        <p>
          <span>Giảm giá{o.coupon_code ? ` (${o.coupon_code})` : ''}</span>
          <strong>{o.discount > 0 ? `-${money(o.discount)}` : money(0)}</strong>
        </p>
        <p>
          <span>Phí vận chuyển</span>
          <strong>{money(o.shipping_fee)}</strong>
        </p>
        <p className="order-totals-grand">
          <span>Tổng thanh toán</span>
          <strong>{money(o.total)}</strong>
        </p>
      </div>
    </div>
  );
}

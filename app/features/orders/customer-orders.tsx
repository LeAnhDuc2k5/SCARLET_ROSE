'use client';

import { AlertCircle, ArrowLeft, ChevronRight, Package, PackageOpen } from 'lucide-react';
import Link from 'next/link';
import { money } from '../../lib/format';
import { statusLabels } from './constants';
import { OrderDetails } from './order-details';
import { useCustomerOrders } from './use-customer-orders';

export default function CustomerOrders({
  uid,
  path,
  ready,
}: {
  uid: string | undefined;
  path: string;
  ready: boolean;
}) {
  const { rows, state } = useCustomerOrders(uid);

  if (!ready) return null;

  if (!uid) {
    return (
      <section className="narrow orders-page">
        <div className="state-card">
          <span className="empty-state-icon" aria-hidden="true">
            <Package size={24} strokeWidth={1.6} />
          </span>
          <span className="eyebrow">TRA CỨU ĐƠN HÀNG</span>
          <h1>ĐƠN HÀNG</h1>
          <p className="state-card-copy">
            Đăng nhập vào tài khoản SCARLET ROSE để xem lịch sử mua sắm, trạng thái giao hàng và mã vận đơn.
          </p>
          <div className="narrow-actions">
            <Link className="solid" href="/customer/login">
              Đăng nhập để xem đơn hàng
            </Link>
            <Link className="outline" href="/danh-muc/nu">
              Khám phá bộ sưu tập
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const id = path.startsWith('/donhang/') ? path.split('/').pop() : null;
  const shown = id ? rows.filter((r) => r.id === id) : rows;

  return (
    <section className="narrow orders-page">
      <div className="orders-header">
        <div>
          <span className="eyebrow">SCARLET ROSE ORDERS</span>
          <h1>{id ? 'CHI TIẾT ĐƠN HÀNG' : 'ĐƠN HÀNG CỦA TÔI'}</h1>
        </div>
        {!id && state === 'ready' && rows.length > 0 && (
          <span className="orders-count-pill">{rows.length} đơn hàng</span>
        )}
      </div>

      {state === 'loading' ? (
        <div className="orders-skeleton" role="status" aria-busy="true">
          <span className="sr-only">Đang tải…</span>
          <div className="skeleton-card" aria-hidden="true" />
          <div className="skeleton-card" aria-hidden="true" />
        </div>
      ) : state === 'error' ? (
        <div className="state-card state-card-error" role="alert">
          <span className="empty-state-icon is-error" aria-hidden="true">
            <AlertCircle size={22} strokeWidth={1.6} />
          </span>
          <p className="error">Không thể tải đơn hàng.</p>
          <p className="state-card-copy">Vui lòng tải lại trang hoặc thử lại sau ít phút.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="state-card">
          <span className="empty-state-icon" aria-hidden="true">
            <PackageOpen size={24} strokeWidth={1.6} />
          </span>
          <p className="empty-state-title">Không tìm thấy đơn hàng.</p>
          <p className="state-card-copy">
            {id
              ? 'Đơn hàng này không tồn tại hoặc không thuộc tài khoản đang đăng nhập.'
              : 'Bạn chưa có đơn hàng nào. Hãy khám phá các thiết kế mới nhất từ SCARLET ROSE.'}
          </p>
          <div className="narrow-actions">
            <Link className="solid" href="/danh-muc/nu">
              Khám phá bộ sưu tập
            </Link>
          </div>
        </div>
      ) : (
        <div className="orders-list">
          {shown.map((o) => (
            <article key={o.id}>
              {id ? (
                <OrderDetails order={o} />
              ) : (
                <Link className="order-card" href={`/donhang/${o.id}`}>
                  <div className="order-card-main">
                    <div className="order-card-top">
                      <strong className="order-id">#{o.id.slice(0, 8).toUpperCase()}</strong>
                      <span className={`order-status-pill is-${o.status}`}>
                        {statusLabels[o.status] || o.status}
                      </span>
                    </div>
                    <p className="order-card-meta">
                      <span>{new Date(o.created_at).toLocaleDateString('vi-VN')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{o.order_items.reduce((sum, item) => sum + item.quantity, 0)} sản phẩm</span>
                      <span aria-hidden="true">·</span>
                      <span className="order-full-id">{o.id}</span>
                    </p>
                  </div>
                  <div className="order-card-side">
                    <strong className="order-card-total">{money(o.total)}</strong>
                    <span className="order-card-cta">
                      <span>Xem chi tiết</span>
                      <ChevronRight size={15} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              )}
            </article>
          ))}
        </div>
      )}

      <div className="narrow-actions">
        {id && (
          <Link className="outline" href="/customer/orders">
            <ArrowLeft size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>Danh sách đơn hàng</span>
          </Link>
        )}
        {!id && (
          <Link className="outline" href="/customer/account">
            <ArrowLeft size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>Tài khoản của tôi</span>
          </Link>
        )}
        <Link className="outline" href="/">
          Tiếp tục mua sắm
        </Link>
      </div>
    </section>
  );
}

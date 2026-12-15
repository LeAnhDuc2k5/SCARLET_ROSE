'use client';

import Link from 'next/link';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { signedInUid } from '../../lib/auth';
import { checkoutAttempts, displayedNotice } from '../checkout/request-lifecycle';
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
  const { rows, state, readFor } = useCustomerOrders(uid);
  const id = path.startsWith('/donhang/') ? path.split('/').pop() || null : null;
  // Order notices (orders placed while their checkout was not shown) end once this page displayed the
  // order to its own signed-in account; see displayedNotice. Idempotent; touches no request or cart state.
  const notices = useSyncExternalStore(checkoutAttempts.subscribe, () => checkoutAttempts.noticesFor(uid), () => checkoutAttempts.noticesFor(undefined));
  const shownOrder = useRef<HTMLElement | null>(null);
  const acknowledged = ready ? displayedNotice({ uid, observedUid: signedInUid(), routeOrder: id, state, readFor, rows, notices }) : null;
  useEffect(() => {
    // After commit: the order's details are in the document and the session is still its owner.
    if (!uid || !acknowledged || !shownOrder.current?.isConnected || signedInUid() !== uid) return;
    checkoutAttempts.clearNotices(uid, [acknowledged]);
  }, [uid, acknowledged]);

  if (!ready) return null;

  if (!uid) {
    return (
      <section className="narrow">
        <span className="eyebrow">TRA CỨU ĐƠN HÀNG</span>
        <h1>ĐƠN HÀNG</h1>
        <div className="narrow-actions">
          <Link className="solid" href="/customer/login">
            Đăng nhập để xem đơn hàng
          </Link>
        </div>
      </section>
    );
  }

  const shown = id ? rows.filter((r) => r.id === id) : rows;

  return (
    <section className="narrow">
      <span className="eyebrow">SCARLET ROSE ORDERS</span>
      <h1>{id ? 'CHI TIẾT ĐƠN HÀNG' : 'ĐƠN HÀNG CỦA TÔI'}</h1>

      {state === 'loading' ? (
        <p>Đang tải…</p>
      ) : state === 'error' ? (
        <p className="error">Không thể tải đơn hàng.</p>
      ) : shown.length === 0 ? (
        <p>Không tìm thấy đơn hàng.</p>
      ) : (
        shown.map((o) => (
          <article key={o.id} ref={id ? shownOrder : undefined}>
            {id ? (
              <OrderDetails order={o} />
            ) : (
              <div className="order-card">
                <div>
                  <p>
                    <Link href={`/donhang/${o.id}`}>
                      <strong>{o.id}</strong>
                    </Link>
                  </p>
                  <p style={{ color: 'var(--sr-muted)', fontSize: 13 }}>
                    {new Date(o.created_at).toLocaleDateString('vi-VN')} ·{' '}
                    {statusLabels[o.status] || o.status}
                  </p>
                </div>
                <strong>{money(o.total)}</strong>
              </div>
            )}
          </article>
        ))
      )}

      <div className="narrow-actions">
        <Link className="outline" href="/customer/orders">
          Danh sách đơn hàng
        </Link>
        <Link className="outline" href="/">
          Tiếp tục mua sắm
        </Link>
      </div>
    </section>
  );
}

'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { normalizeSearch } from '../catalog/selectors';

import { money } from '../../lib/format';
import { statusLabels, transitions } from '../orders/constants';
import { OrderDetails } from '../orders/order-details';
import { setOrderStatus, updateCODOrder } from '../orders/service';
import { type Order } from '../orders/types';

type Props = {
  orders: Order[];
  setOrderSelected: React.Dispatch<React.SetStateAction<string | null>>;
  busy: boolean;
  run: (fn: () => Promise<void>) => Promise<void>;
  orderSelected: string | null;
};

export function AdminOrders({ orders, setOrderSelected, busy, run, orderSelected }: Props) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const visible = orders.filter(order => normalizeSearch(`${order.id} ${order.recipient} ${order.phone} ${order.tracking_code || ''}`).includes(normalizeSearch(query)) &&
    (!status || order.status === status) && (!from || Date.parse(order.created_at) >= Date.parse(`${from}T00:00:00`)) && (!until || Date.parse(order.created_at) <= Date.parse(`${until}T23:59:59.999`)));
  return (<>
    <div className="admin-list-tools"><div className="admin-search"><Search size={18} /><input aria-label="Tìm đơn hàng" placeholder="Mã đơn, người nhận, điện thoại, vận đơn…" value={query} onChange={e => setQuery(e.target.value)} /></div><span className="admin-count">{visible.length} đơn hàng</span></div>
    <div className="admin-filter-bar"><label>Trạng thái<select value={status} onChange={e => setStatus(e.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Từ ngày<input type="date" value={from} max={until || undefined} onChange={e => setFrom(e.target.value)} /></label><label>Đến ngày<input type="date" value={until} min={from || undefined} onChange={e => setUntil(e.target.value)} /></label></div>
    <p style={{ color: 'var(--sr-muted)' }}>
      Đơn hàng COD. Hủy đơn trước khi giao sẽ hoàn tồn kho.
    </p>
    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>Mã đơn</th>
            <th>Ngày</th>
            <th>Tổng</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((o) => (
            <tr key={o.id}>
              <td><strong>{o.id.slice(0, 8)}</strong><small className="table-subtext">{o.recipient} · {o.phone}</small></td>
              <td>{new Date(o.created_at).toLocaleDateString('vi-VN')}</td>
              <td>{money(o.total)}</td>
              <td>{statusLabels[o.status]}</td>
              <td>
                <div className="admin-toolbar">
                  <button onClick={() => setOrderSelected(o.id)}>Chi tiết</button>
                  {(transitions[o.status] || []).map((status) => (
                    <button
                      key={status}
                      disabled={busy}
                      onClick={() => {
                        if (
                          status === 'cancelled' &&
                          !window.confirm('Hủy đơn và hoàn tồn kho?')
                        ) {
                          return;
                        }
                        void run(async () => {
                          const { error } = await setOrderStatus(o.id, status);
                          if (error) throw error;
                        });
                      }}
                    >
                      {statusLabels[status]}
                    </button>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!visible.length && <div className="admin-empty">Không có đơn hàng phù hợp.</div>}
    </div>

    {orderSelected && orders.find((o) => o.id === orderSelected) && (
      <>
        <OrderDetails order={orders.find((o) => o.id === orderSelected)!} />
        {orders.find((o) => o.id === orderSelected)?.status !== 'cancelled' && (
          <form
            key={orderSelected + JSON.stringify(orders.find((o) => o.id === orderSelected))}
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void run(async () => {
                const { error } = await updateCODOrder(orderSelected, f);
                if (error) throw error;
              });
            }}
          >
            <label>
              Mã vận đơn
              <input
                name="tracking"
                maxLength={120}
                defaultValue={orders.find((o) => o.id === orderSelected)?.tracking_code}
              />
            </label>
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                name="paid"
                disabled={orders.find((o) => o.id === orderSelected)?.status !== 'completed'}
                defaultChecked={
                  orders.find((o) => o.id === orderSelected)?.payment_status === 'paid'
                }
              />
              Đã thu COD (chỉ đơn hoàn thành)
            </label>
            <button disabled={busy}>Lưu vận đơn / COD</button>
          </form>
        )}
      </>
    )}
  </>);
}

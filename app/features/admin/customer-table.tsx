'use client';

import { useState } from 'react';
import { Search, UserRound } from 'lucide-react';
import { money } from '../../lib/format';
import { normalizeSearch } from '../catalog/selectors';
import type { Order } from '../orders/types';
import { statusLabels } from '../orders/constants';
import { OrderDetails } from '../orders/order-details';
import type { Profile } from './types';

export function CustomerTable({ profiles, orders }: { profiles: Profile[]; orders: Order[] }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [orderId, setOrderId] = useState('');
  const visible = profiles.filter(profile => normalizeSearch(`${profile.full_name} ${profile.phone}`).includes(normalizeSearch(query)));
  const customer = profiles.find(profile => profile.user_id === selected);
  const purchases = orders.filter(order => order.user_id === selected);
  return <>
    <div className="admin-list-tools"><div className="admin-search"><Search size={18} /><input aria-label="Tìm khách hàng" placeholder="Tìm tên hoặc số điện thoại…" value={query} onChange={e => setQuery(e.target.value)} /></div><span className="admin-count">{visible.length} hồ sơ</span></div>
    <p className="admin-hint">Danh sách gồm các khách đã lưu hồ sơ. Lịch sử mua được đối chiếu theo tài khoản khách hàng.</p>
    <div className="admin-table"><table><thead><tr><th>Khách hàng</th><th>Điện thoại</th><th>Số đơn</th><th>Đã thanh toán</th><th>Thao tác</th></tr></thead><tbody>{visible.map(profile => {
      const history = orders.filter(order => order.user_id === profile.user_id);
      const spent = history.filter(order => order.status === 'completed' && order.payment_status === 'paid').reduce((total, order) => total + order.total, 0);
      return <tr key={profile.user_id}><td><div className="customer-name"><span className="customer-avatar"><UserRound size={17} /></span><strong>{profile.full_name || 'Chưa có tên'}</strong></div></td><td>{profile.phone || 'Chưa cập nhật'}</td><td>{history.length}</td><td>{money(spent)}</td><td><button onClick={() => { setSelected(profile.user_id); setOrderId(''); }}>Xem lịch sử mua</button></td></tr>;
    })}</tbody></table>{!visible.length && <div className="admin-empty">Không tìm thấy hồ sơ phù hợp.</div>}</div>
    {customer && <section className="admin-card"><div className="admin-card-heading"><UserRound size={23} /><div><h2>{customer.full_name || 'Khách hàng'}</h2><p>{customer.phone} · {purchases.length} đơn hàng</p></div><button onClick={() => setSelected(null)}>Đóng</button></div>
      {purchases.length ? <div className="customer-orders-list">{purchases.map(order => <button key={order.id} onClick={() => setOrderId(order.id)}><span>{new Date(order.created_at).toLocaleDateString('vi-VN')} · {order.id.slice(0, 8)}</span><span>{statusLabels[order.status]} · {money(order.total)}</span></button>)}</div> : <p className="admin-hint">Khách hàng chưa có đơn hàng.</p>}
      {purchases.find(order => order.id === orderId) && <OrderDetails order={purchases.find(order => order.id === orderId)!} />}
    </section>}
  </>;
}

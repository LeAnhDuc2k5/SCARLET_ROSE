'use client';
import { useEffect, useState } from 'react';
import { Download, RefreshCw, Search } from 'lucide-react';
import { downloadCSV } from '../admin/export-csv';
import { listCommunitySubscribers, setCommunitySubscribed, type CommunitySubscriber } from './service';

export function CommunityAdmin() {
  const [rows, setRows] = useState<CommunitySubscriber[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const [query, setQuery] = useState('');
  const [onlySubscribed, setOnlySubscribed] = useState(true);
  async function load() {
    setBusy(true); setMessage('');
    try {
      const { data, error } = await listCommunitySubscribers();
      if (error) throw new Error(error.message);
      setRows(data || []);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không thể tải danh sách đăng ký.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  const visible = rows.filter(row => (!onlySubscribed || row.subscribed) && row.email.includes(query.trim().toLowerCase()));
  async function unsubscribe(row: CommunitySubscriber) {
    setBusy(true); setMessage('');
    try {
      const { error } = await setCommunitySubscribed(row.id, false);
      if (error) throw new Error(error.message);
      setRows(previous => previous.map(item => item.id === row.id ? { ...item, subscribed: false } : item));
      setMessage('Đã ngừng nhận tin cho email này.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không thể cập nhật.'); }
    finally { setBusy(false); }
  }
  return <>
    <div className="admin-list-tools"><div className="admin-search"><Search size={18} /><input aria-label="Tìm email cộng đồng" placeholder="Tìm email…" value={query} onChange={event => setQuery(event.target.value)} /></div>
      <button disabled={busy} onClick={() => void load()}><RefreshCw size={15} /> Làm mới</button>
      <button disabled={busy || !visible.length} onClick={() => downloadCSV('scarlet-rose-community.csv', [['Email','Ngày đồng ý nhận tin','Đang nhận tin','Mã 5%','Đã dùng mã'], ...visible.map(row => [row.email, row.consented_at, row.subscribed ? 'Có' : 'Không', row.coupon_code, row.redeemed_order_id ? 'Có' : 'Không'])])}><Download size={15} /> Xuất CSV</button>
    </div>
    <label className="admin-checkbox-label"><input type="checkbox" checked={onlySubscribed} onChange={event => setOnlySubscribed(event.target.checked)} /> Chỉ email đang nhận tin</label>
    <p className="admin-hint">{visible.length} email trong danh sách. Hiển thị tối đa 1.000 đăng ký gần nhất; CSV theo bộ lọc hiện tại. Chưa gửi bản tin tự động.</p>
    {message && <p role="status" className="admin-message">{message}</p>}
    {busy && <p role="status">Đang xử lý…</p>}
    <div className="admin-table"><table><thead><tr><th>Email</th><th>Ngày đăng ký</th><th>Ưu đãi 5%</th><th>Nhận tin</th><th>Thao tác</th></tr></thead><tbody>
      {visible.map(row => <tr key={row.id}><td>{row.email}</td><td>{new Date(row.created_at).toLocaleDateString('vi-VN')}</td><td>{row.redeemed_order_id ? 'Đã sử dụng' : 'Chưa sử dụng'}</td><td>{row.subscribed ? 'Đang nhận tin' : 'Đã ngừng'}</td><td>{row.subscribed && <button disabled={busy} onClick={() => void unsubscribe(row)}>Ngừng nhận tin</button>}</td></tr>)}
      {!busy && !visible.length && <tr><td colSpan={5}>Chưa có email đăng ký phù hợp.</td></tr>}
    </tbody></table></div>
  </>;
}

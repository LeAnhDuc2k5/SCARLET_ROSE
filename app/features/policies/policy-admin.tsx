'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/auth';
import { POLICY_PROFILES, WEEK_DAYS, policyError, type CommercePolicies, type ProfileKey, type ShippingPolicy, type ReturnPolicy } from './policies';
export function PolicyAdmin() {
  const [policies, setPolicies] = useState<CommercePolicies | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { let alive = true; void supabase.from('store_settings').select('*').eq('id', 1).single().then(({ data, error }) => {
    if (!alive) return; if (error) setMessage(error.message); else setPolicies(data?.commerce_policies || {});
  }); return () => { alive = false; }; }, []);
  function edit(key: ProfileKey, kind: 'shipping' | 'returns', field: string, value: unknown) {
    setPolicies(previous => ({ ...previous, [key]: { ...previous?.[key], [kind]: { ...previous?.[key]?.[kind], [field]: value } } }));
  }
  async function save() {
    if (!policies) return; const invalid = policyError(policies); if (invalid) { setMessage(invalid); return; }
    setBusy(true); setMessage('');
    try { const { error } = await supabase.rpc('save_store_policies', { p_policies: policies }); if (error) throw error; setMessage('Đã lưu chính sách. Nội dung đã xác nhận được công bố và dùng cho schema.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : String((error as { message?: string }).message || error)); }
    finally { setBusy(false); }
  }
  return <section><h2>Chính sách giao nhận & đổi trả</h2><p className="admin-hint">Chỉ bật “Xác nhận” sau khi điền điều kiện thực tế. Phí giao hàng và ngưỡng miễn phí dùng cấu hình COD phía trên, không tạo mức phí khác. Chính sách may đo phải xác nhận riêng.</p>
    {message && <p role="status" className="admin-message">{message}</p>}
    {policies && <form onSubmit={e => { e.preventDefault(); void save(); }} className="admin-form">
    {(Object.keys(POLICY_PROFILES) as ProfileKey[]).map(key => <fieldset key={key} disabled={busy}><legend>{POLICY_PROFILES[key]}</legend>
      {(['shipping', 'returns'] as const).map(kind => { const policy = policies[key]?.[kind]; const s = policy as ShippingPolicy | undefined, r = policy as ReturnPolicy | undefined;
        const text = (field: string, label: string) => <label key={field}>{label}<textarea value={(policy as Record<string, string>)?.[field] || ''} onChange={e => edit(key, kind, field, e.target.value)} maxLength={5000} /></label>;
        const number = (field: string, label: string, max = 3650) => <label key={field}>{label}<input type="number" min="0" max={max} step="1" value={(policy as Record<string, number>)?.[field] ?? ''} onChange={e => edit(key, kind, field, e.target.value === '' ? undefined : Number(e.target.value))} /></label>;
        const select = (field: string, label: string, options: [string, string][]) => <label>{label}<select value={(policy as Record<string, string>)?.[field] || ''} onChange={e => edit(key, kind, field, e.target.value)}><option value="">Chưa chọn</option>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>;
        return <details key={kind} open><summary>{kind === 'shipping' ? 'Giao nhận' : 'Đổi trả & hoàn tiền'}</summary>
          <label>Mã quốc gia ISO 2 ký tự (cách nhau bằng dấu phẩy)<input placeholder="Nhập khu vực thực tế" defaultValue={policy?.countries?.join(', ') || ''} onBlur={e => edit(key, kind, 'countries', e.target.value.toUpperCase().split(',').map(v => v.trim()).filter(Boolean))} /></label>
          {kind === 'shipping' ? <div className="admin-fields">{number('handling_min', 'Xử lý tối thiểu (ngày)')}{number('handling_max', 'Xử lý tối đa (ngày)')}{number('transit_min', 'Giao hàng tối thiểu (ngày)')}{number('transit_max', 'Giao hàng tối đa (ngày)')}{(['handling_days', 'transit_days'] as const).map(field => <fieldset key={field}><legend>{field === 'handling_days' ? 'Ngày xử lý đơn' : 'Ngày vận chuyển'}</legend>{Object.entries(WEEK_DAYS).map(([day, label]) => <label key={day} className="admin-checkbox-label"><input type="checkbox" checked={s?.[field]?.includes(day) || false} onChange={e => edit(key, kind, field, e.target.checked ? [...(s?.[field] || []), day] : s?.[field]?.filter(v => v !== day))} />{label}</label>)}</fieldset>)}</div> : <>
            {select('category', 'Thời hạn', [['finite','Có thời hạn'],['unlimited','Không giới hạn'],['not_permitted','Không nhận đổi trả']])}
            {r?.category !== 'not_permitted' && <div className="admin-fields">{r?.category === 'finite' && number('days','Số ngày kể từ khi nhận hàng')}{select('method','Phương thức', [['mail','Gửi hàng về cửa hàng'],['store','Trả tại cửa hàng']])}{select('fees','Chi phí gửi trả', [['free','Miễn phí'],['fixed','Phí cố định'],['customer','Khách chịu phí thực tế']])}{r?.fees === 'fixed' && number('fee','Phí gửi trả (VNĐ)',2147483647)}</div>}
          </>}
          {text('description', kind === 'shipping' ? 'Điều kiện, lịch giao hàng và cách tính thời gian' : 'Điều kiện hàng, cách yêu cầu, địa chỉ gửi trả và quy trình hoàn tiền')}
          <label className="admin-checkbox-label"><input type="checkbox" checked={Boolean(policy?.confirmed)} onChange={e => edit(key, kind, 'confirmed', e.target.checked)} /> Xác nhận chính sách thực tế và công bố</label>
          {kind === 'shipping' && s?.confirmed && <p className="admin-hint">Phí và ngưỡng miễn phí được đồng bộ với checkout.</p>}
        </details>;
      })}
    </fieldset>)}<button disabled={busy}>Lưu chính sách</button></form>}
  </section>;
}

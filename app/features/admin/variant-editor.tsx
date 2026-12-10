'use client';
import { useState } from 'react';
import MediaUpload from '../../components/media-upload';
import { supabase } from '../../lib/auth';
import type { Variant } from '../catalog/types';
import { isHttpsUrl } from './media-utils';
export function VariantEditor({ variant: v, run, busy }: { variant: Variant; run: (fn: () => Promise<void>) => Promise<void>; busy: boolean }) {
  const [imageText, setImageText] = useState((v.images || []).join('\n'));
  const images = imageText.split(/\s+/).filter(Boolean);
  const [uploading, setUploading] = useState(false);
  const local = (value?: string | null) => value ? new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
  return <details className="variant-editor"><summary>{v.sku || 'Chi tiết biến thể'}</summary>
    <form className="admin-form" onSubmit={event => {
      event.preventDefault(); const f = new FormData(event.currentTarget);
      void run(async () => {
        const nullable = (key: string) => f.get(key) ? Number(f.get(key)) : null;
        const date = (key: string) => f.get(key) ? new Date(String(f.get(key))).toISOString() : null;
        const price = nullable('price'), sale = nullable('sale_price'), sku = String(f.get('sku') || '').trim();
        const start = date('sale_start'), end = date('sale_end');
        if (!sku || sku.length > 80 || /\s/.test(sku)) throw new Error('SKU cần từ 1–80 ký tự, không có khoảng trắng.');
        if ([price, sale].some(n => n != null && (!Number.isSafeInteger(n) || n < 0 || n > 2147483647)) || (sale != null && (price == null || sale >= price))) throw new Error('Nhập giá gốc riêng trước khi đặt giá khuyến mãi nhỏ hơn giá gốc.');
        if ((start || end) && sale == null || start && end && start >= end) throw new Error('Kiểm tra lịch khuyến mãi.');
        if (images.length > 20 || images.some(url => !isHttpsUrl(url))) throw new Error('Dùng tối đa 20 ảnh HTTPS.');
        const { error } = await supabase.rpc('save_variant_details', { p_variant: v.id, p_values: { sku, price, sale_price: sale, sale_starts_at: start, sale_ends_at: end, images: images.length ? images : null } });
        if (error) throw new Error(error.code === '23505' ? 'SKU này đã được dùng cho biến thể khác.' : error.message);
      });
    }}>
      <label>SKU duy nhất<input name="sku" required maxLength={80} defaultValue={v.sku || ''} /></label>
      <p className="admin-hint">Để trống giá gốc để kế thừa giá và lịch khuyến mãi của sản phẩm. Tồn kho được lưu riêng bằng ô bên cạnh.</p>
      <div className="admin-fields"><label>Giá gốc riêng (VNĐ)<input type="number" name="price" min="0" max="2147483647" step="1" defaultValue={v.price ?? ''} /></label>
      <label>Giá khuyến mãi riêng (VNĐ)<input type="number" name="sale_price" min="0" max="2147483647" step="1" defaultValue={v.sale_price ?? ''} /></label>
      <label>Bắt đầu<input type="datetime-local" name="sale_start" defaultValue={local(v.sale_starts_at)} /></label><label>Kết thúc<input type="datetime-local" name="sale_end" defaultValue={local(v.sale_ends_at)} /></label></div>
      <label>Ảnh riêng (mỗi dòng một URL; trống = dùng ảnh sản phẩm)<textarea value={imageText} onChange={e => setImageText(e.target.value)} /></label>
      <MediaUpload multiple imageSlots={20 - images.length} disabled={busy || uploading} onBusyChange={setUploading} onUpload={url => setImageText(old => [...new Set([...old.split(/\s+/).filter(Boolean), url])].join('\n'))} />
      <button disabled={busy || uploading}>Lưu chi tiết biến thể</button>
    </form></details>;
}

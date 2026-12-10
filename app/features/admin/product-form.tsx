'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Boxes, ImagePlus, Palette, Save, Tag } from 'lucide-react';
import type { AdminProduct, Variant } from '../catalog/types';
import type { Category } from '../cms/types';
import { PRODUCT_SIZES } from '../catalog/constants';
import { ColorPicker } from './color-picker';
import { MediaEditor } from './media-editor';

type Props = {
  editing: AdminProduct | null;
  variants: Variant[];
  save: (e: FormEvent<HTMLFormElement>) => void;
  localDate: (x?: string | null) => string;
  categories: Category[];
  busy: boolean;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
};

export function ProductForm({ editing, variants, save, localDate, categories, busy, onCancel, onDirtyChange }: Props) {
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const currentVariants = variants.filter(variant => variant.product_id === editing?.id);
  const existingSizes = [...new Set(currentVariants.map(variant => variant.size))];
  const [sizes, setSizes] = useState<string[]>(existingSizes.length ? existingSizes : [...PRODUCT_SIZES]);
  const [price, setPrice] = useState(editing?.price?.toString() || '');
  const [salePrice, setSalePrice] = useState(editing?.sale_price?.toString() || '');
  const [discount, setDiscount] = useState('');
  useEffect(() => { onDirtyChange(dirty || uploading); }, [dirty, uploading, onDirtyChange]);
  useEffect(() => {
    if (!dirty && !uploading) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, uploading]);
  const blocked = busy || uploading;
  return <form className="product-editor" onSubmit={e => { if (blocked) { e.preventDefault(); return; } save(e); }} onChange={() => setDirty(true)} onInput={() => setDirty(true)}>
    <div className="editor-main">
      <section className="admin-card">
        <div className="admin-card-heading"><span className="section-icon"><Tag size={19} /></span><div><h2>Thông tin sản phẩm</h2><p>Tên gọi, mô tả và cách sản phẩm xuất hiện trong cửa hàng.</p></div></div>
        <fieldset disabled={busy} className="admin-fields">
          <label className="span-full">Tên sản phẩm <span className="required-mark">*</span><input name="name" required maxLength={200} placeholder="Ví dụ: Áo sơ mi lụa tay dài" defaultValue={editing?.name} /></label>
          <label>Mã sản phẩm (SKU)<input name="sku" maxLength={80} placeholder="Ví dụ: SR-ASM-001" defaultValue={editing?.sku || ''} /></label>
          <label>Danh mục<select name="subcategory" defaultValue={editing?.subcategory_slug || ''}><option value="">Chưa phân loại</option>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}{category.active ? '' : ' (đang ẩn)'}</option>)}</select></label>
          <label className="span-full">Mô tả sản phẩm<textarea name="description" rows={5} placeholder="Chất liệu, phom dáng, cách phối đồ…" defaultValue={editing?.description || ''} /></label>
        </fieldset>
      </section>
      <section className="admin-card">
        <div className="admin-card-heading"><span className="section-icon"><ImagePlus size={19} /></span><div><h2>Ảnh & video</h2><p>Cho khách xem rõ chất liệu, phom dáng và chuyển động của trang phục.</p></div></div>
        <MediaEditor initialImages={editing?.images || []} initialVideos={editing?.video_urls || []} disabled={busy} onBusyChange={setUploading} onDirtyChange={() => setDirty(true)} />
      </section>
      <section className="admin-card" onClick={() => setDirty(true)}>
        <div className="admin-card-heading"><span className="section-icon"><Palette size={19} /></span><div><h2>Màu sắc</h2><p>Chọn bằng mắt, đặt tên theo bộ sưu tập của bạn.</p></div></div>
        <fieldset disabled={busy}><ColorPicker initialColors={editing?.colors || []} initialNames={editing?.color_names} lockedColors={[...new Set(currentVariants.map(variant => variant.color))]} /></fieldset>
      </section>
    </div>
    <aside className="editor-aside">
      <section className="admin-card">
        <div className="admin-card-heading"><span className="section-icon"><Tag size={19} /></span><div><h2>Giá bán</h2><p>Đơn vị: đồng (VNĐ).</p></div></div>
        <fieldset disabled={busy} className="admin-fields one-column">
          <label>Giá gốc <span className="required-mark">*</span><input name="price" type="number" min="0" max="2147483647" step="1" required value={price} onChange={e => setPrice(e.target.value)} placeholder="0" /></label>
          <label>Giá khuyến mãi<input name="sale_price" type="number" min="0" max="2147483647" step="1" value={salePrice} onChange={e => setSalePrice(e.target.value)} placeholder="Để trống nếu không giảm" /></label>
          <div className="discount-helper"><label>Hoặc giảm (%)<input aria-label="Phần trăm giảm giá" type="number" min="1" max="100" value={discount} onChange={e => setDiscount(e.target.value)} placeholder="30" /></label><button type="button" disabled={!price || Number(discount) < 1 || Number(discount) > 100} onClick={() => { setSalePrice(String(Math.round(Number(price) * (1 - Number(discount) / 100)))); setDirty(true); }}>Tính giá</button></div>
          <label>Bắt đầu giảm giá<input type="datetime-local" name="sale_start" defaultValue={localDate(editing?.sale_starts_at)} /></label>
          <label>Kết thúc giảm giá<input type="datetime-local" name="sale_end" defaultValue={localDate(editing?.sale_ends_at)} /></label>
          <p className="admin-hint">Giảm giá áp dụng riêng cho sản phẩm này. Nhãn phần trăm giảm hiện tự động khi chương trình có hiệu lực.</p>
        </fieldset>
      </section>
      <section className="admin-card">
        <div className="admin-card-heading"><span className="section-icon"><Boxes size={19} /></span><div><h2>Kích cỡ & hiển thị</h2><p>Tạo biến thể đúng với sản phẩm.</p></div></div>
        <fieldset disabled={busy} className="admin-fields one-column">
          <input type="hidden" name="sizes" value={sizes.join(',')} />
          <div className="size-picker">{[...new Set([...PRODUCT_SIZES, ...existingSizes])].map(size => <button key={size} type="button" aria-pressed={sizes.includes(size)} disabled={existingSizes.includes(size)} onClick={() => { setSizes(sizes.includes(size) ? sizes.filter(value => value !== size) : [...sizes, size]); setDirty(true); }}>{size}</button>)}</div>
          <p className="admin-hint">Biến thể mới có tồn kho 0. Size đã có trong kho được giữ nguyên.</p>
          <label className="admin-checkbox-label"><input name="made_to_order" type="checkbox" defaultChecked={editing?.made_to_order ?? false} /> Sản phẩm may đo (sử dụng chính sách riêng)</label>
          <label className="admin-checkbox-label"><input name="active" type="checkbox" defaultChecked={editing?.active ?? false} /> Hiển thị trên cửa hàng</label>
          <p className="admin-hint">Nên nhập đủ ảnh và tồn kho trước khi mở bán.</p>
        </fieldset>
      </section>
      <div className="editor-save-bar"><button className="admin-primary" type="submit" disabled={blocked}><Save size={17} />{uploading ? 'Đang tải tệp…' : busy ? 'Đang lưu…' : 'Lưu sản phẩm'}</button><button type="button" disabled={blocked} onClick={onCancel}>Hủy chỉnh sửa</button><small>{dirty ? 'Có thay đổi chưa lưu' : 'Sẵn sàng chỉnh sửa'}</small></div>
    </aside>
  </form>;
}

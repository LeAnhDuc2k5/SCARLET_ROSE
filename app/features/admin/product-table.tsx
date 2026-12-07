'use client';

import { useState } from 'react';
import { Copy, Download, Eye, EyeOff, Package, Plus, Search } from 'lucide-react';
import { money } from '../../lib/format';
import type { AdminProduct, Variant } from '../catalog/types';
import type { Category } from '../cms/types';
import { normalizeSearch } from '../catalog/selectors';
import { setProductActive, setProductsActive } from './service';
import { downloadCSV } from './export-csv';

type Props = {
  products: AdminProduct[];
  variants: Variant[];
  categories: Category[];
  busy: boolean;
  run: (fn: () => Promise<void>) => Promise<void>;
  openEditor: (product: AdminProduct | null) => void;
  openInventory: (id: number) => void;
};

export function ProductTable({ products, variants, categories, busy, run, openEditor, openInventory }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<number[]>([]);
  const visible = products.filter(product => normalizeSearch(`${product.name} ${product.sku || ''}`).includes(normalizeSearch(query)) &&
    (!category || product.subcategory_slug === category) && (!status || (status === 'active' ? product.active : !product.active)));
  const selection = selected.filter(id => visible.some(product => product.id === id));
  const allSelected = visible.length > 0 && selection.length === visible.length;
  function exportProducts() {
    downloadCSV('san-pham.csv', [['SKU', 'Sản phẩm', 'Giá gốc', 'Giá khuyến mãi', 'Danh mục', 'Tồn kho', 'Trạng thái'], ...visible.map(product => [product.sku, product.name, product.price, product.sale_price ?? '', categories.find(category => category.slug === product.subcategory_slug)?.name || '', variants.filter(variant => variant.product_id === product.id).reduce((total, variant) => total + variant.stock, 0), product.active ? 'Đang bán' : 'Đã ẩn'])]);
  }
  async function bulk(active: boolean) {
    if (!selection.length || !window.confirm(`${active ? 'Hiển thị' : 'Ẩn'} ${selection.length} sản phẩm đã chọn?`)) return;
    await run(async () => {
      const { data, error } = await setProductsActive(selection, active);
      if (error) throw new Error(error.message);
      if (data?.length !== selection.length) throw new Error('Chưa cập nhật đủ sản phẩm. Vui lòng làm mới và kiểm tra quyền truy cập.');
      setSelected([]);
    });
  }
  return <>
    <div className="admin-list-tools">
      <div className="admin-search"><Search size={18} /><input aria-label="Tìm sản phẩm" placeholder="Tìm tên sản phẩm hoặc SKU…" value={query} onChange={e => { setQuery(e.target.value); setSelected([]); }} /></div>
      <button onClick={exportProducts} disabled={!visible.length}><Download size={16} /> Xuất CSV</button>
      <button className="admin-primary" disabled={busy} onClick={() => openEditor(null)}><Plus size={17} /> Thêm sản phẩm</button>
    </div>
    <div className="admin-filter-bar"><label>Danh mục<select value={category} onChange={e => { setCategory(e.target.value); setSelected([]); }}><option value="">Tất cả danh mục</option>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
      <label>Hiển thị<select value={status} onChange={e => { setStatus(e.target.value); setSelected([]); }}><option value="">Tất cả trạng thái</option><option value="active">Đang bán</option><option value="hidden">Đã ẩn</option></select></label><span className="admin-count">{visible.length} sản phẩm</span></div>
    {selection.length > 0 && <div className="admin-bulk-bar"><strong>Đã chọn {selection.length} sản phẩm</strong><button disabled={busy} onClick={() => void bulk(true)}><Eye size={15} /> Hiển thị</button><button disabled={busy} onClick={() => void bulk(false)}><EyeOff size={15} /> Ẩn sản phẩm</button><button onClick={() => setSelected([])}>Bỏ chọn</button></div>}
    <div className="admin-table product-admin-table"><table><thead><tr>
      <th><input type="checkbox" aria-label="Chọn tất cả sản phẩm đang hiển thị" checked={allSelected} onChange={() => setSelected(allSelected ? [] : visible.map(product => product.id))} /></th><th>Sản phẩm</th><th>Giá bán</th><th>Tồn kho</th><th>Trạng thái</th><th>Thao tác</th>
    </tr></thead><tbody>{visible.map(product => {
      const stock = variants.filter(variant => variant.product_id === product.id).reduce((total, variant) => total + variant.stock, 0);
      return <tr key={product.id}>
        <td><input type="checkbox" aria-label={`Chọn ${product.name}`} checked={selection.includes(product.id)} onChange={() => setSelected(selection.includes(product.id) ? selection.filter(id => id !== product.id) : [...selection, product.id])} /></td>
        <td><div className="product-admin-name"><img src={product.images[0]} alt="" width={54} height={70} /><div><strong>{product.name}</strong><small>{product.sku || 'Chưa có SKU'} · {categories.find(category => category.slug === product.subcategory_slug)?.name || 'Chưa phân loại'}</small><small>{product.images.length} ảnh{product.video_urls?.length ? ` · ${product.video_urls.length} video` : ''}</small></div></div></td>
        <td><strong>{money(product.price)}</strong>{product.sale_price !== null && product.sale_price !== undefined && <small className="table-subtext">Giá ưu đãi: {money(product.sale_price)}</small>}</td>
        <td><span className={`stock-pill ${stock <= 5 ? 'low' : ''}`}>{stock} sản phẩm</span></td>
        <td><span className={`status-pill ${product.active ? 'live' : ''}`}>{product.active ? 'Đang bán' : 'Đã ẩn'}</span></td>
        <td><div className="admin-row-actions"><button disabled={busy} onClick={() => openEditor(product)}>Chỉnh sửa</button><button disabled={busy} title="Nhân bản thành sản phẩm mới, mặc định ẩn và tồn kho 0" aria-label={`Nhân bản ${product.name}`} onClick={() => openEditor({ ...product, id: 0, name: `${product.name} (bản sao)`, sku: '', active: false })}><Copy size={15} /></button>
          <button disabled={busy} aria-label={`${product.active ? 'Ẩn' : 'Hiện'} ${product.name}`} onClick={() => void run(async () => { const { error } = await setProductActive(product.id, !product.active); if (error) throw new Error(error.message); })}>{product.active ? <EyeOff size={15} /> : <Eye size={15} />}</button>
          <button disabled={busy} aria-label={`Tồn kho ${product.name}`} onClick={() => openInventory(product.id)}><Package size={15} /></button></div></td>
      </tr>;
    })}</tbody></table>{!visible.length && <div className="admin-empty"><Package size={28} /><h3>Chưa có sản phẩm phù hợp</h3><p>Thử thay đổi từ khóa hoặc bộ lọc.</p></div>}</div>
  </>;
}

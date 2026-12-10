'use client';

import { VariantEditor } from './variant-editor';
import type { AdminProduct, Variant } from '../catalog/types';
import { updateStock } from './service';
import { colorName } from '../catalog/colors';

type Props = {
  selected: number;
  setSelected: React.Dispatch<React.SetStateAction<number>>;
  products: AdminProduct[];
  current: Variant[];
  run: (fn: () => Promise<void>) => Promise<void>;
  busy: boolean;
};

export function InventoryPanel({ selected, setSelected, products, current, run, busy }: Props) {
  return (<>
    <select
      aria-label="Chọn sản phẩm"
      value={selected}
      onChange={(e) => setSelected(Number(e.target.value))}
      style={{ maxWidth: 420 }}
    >
      <option value={0}>Chọn sản phẩm</option>
      {products.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>

    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>Size</th>
            <th>Màu</th>
            <th>Tồn kho</th><th>SKU · Giá · Ảnh</th>
          </tr>
        </thead>
        <tbody>
          {current.map((v) => (
            <tr key={v.id}>
              <td>{v.size}</td>
              <td><span className="named-color"><span className="color-dot" style={{ background: v.color }} />{colorName(v.color, products.find(product => product.id === v.product_id))}</span></td>
              <td>
                <form
                  className="admin-toolbar"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = Number(new FormData(e.currentTarget).get('stock'));
                    if (!Number.isSafeInteger(n) || n < 0 || n > 2147483647) return;
                    void run(async () => {
                      const { error } = await updateStock(v.id, n);
                      if (error) throw error;
                    });
                  }}
                >
                  <input
                  aria-label={`Tồn kho ${v.size} ${colorName(v.color, products.find(product => product.id === v.product_id))}`}
                    name="stock"
                    type="number"
                    min="0"
                    max="2147483647"
                    step="1"
                    defaultValue={v.stock}
                    required
                  />
                  <button disabled={busy}>Lưu</button>
                </form>
              </td>
              <td><VariantEditor key={JSON.stringify(v)} variant={v} run={run} busy={busy} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>);
}

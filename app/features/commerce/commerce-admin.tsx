'use client';

import { PolicyAdmin } from '../policies/policy-admin';
import { money } from '../../lib/format';
import { CouponForm } from './coupon-form';
import { setCouponActive, updateShipping } from './service';
import { useCommerceAdmin } from './use-commerce-admin';

export default function CommerceAdmin() {
  const { rows, shipping, editing, setEditing, message, busy, run, save, local } = useCommerceAdmin();

  return (
    <>
      {message && (
        <p role="status" className="admin-message">
          {message}
        </p>
      )}

      <h2>Phí vận chuyển (COD)</h2>
      {shipping && (
        <form
          className="admin-form"
          key={JSON.stringify(shipping)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(() =>
              updateShipping(f)
            );
          }}
        >
          <label>
            Phí cố định (VNĐ)
            <input
              name="fee"
              type="number"
              min="0"
              max="2147483647"
              required
              defaultValue={shipping.shipping_fee}
            />
          </label>
          <label>
            Miễn phí từ (VNĐ; 0 = không áp dụng ngưỡng)
            <input
              name="threshold"
              type="number"
              min="0"
              max="2147483647"
              required
              defaultValue={shipping.free_shipping_min}
            />
          </label>
          <button disabled={busy}>Lưu phí vận chuyển</button>
        </form>
      )}

      <PolicyAdmin />
      <h2>Mã giảm giá</h2>
      <div className="admin-table">
        <table>
          <thead>
            <tr>
              <th>Mã</th>
              <th>Mức giảm</th>
              <th>Đơn tối thiểu</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.code}>
                <td>{c.code}</td>
                <td>{c.kind === 'percent' ? `${c.amount}%` : money(c.amount)}</td>
                <td>{money(c.min_subtotal)}</td>
                <td>{c.active ? 'Bật' : 'Tắt'}</td>
                <td>
                  <div className="admin-toolbar">
                    <button onClick={() => setEditing(c)}>Sửa</button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          setCouponActive(c.code, !c.active)
                        )
                      }
                    >
                      {c.active ? 'Tắt' : 'Bật'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>{editing ? 'Sửa mã' : 'Tạo mã giảm giá'}</h3>
      <CouponForm editing={editing} save={save} local={local} busy={busy} setEditing={setEditing} />
    </>
  );
}

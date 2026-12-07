'use client';

import { type FormEvent } from 'react';
import type { Coupon } from './types';

type Props = {
  editing: Coupon | null;
  save: (e: FormEvent<HTMLFormElement>) => void;
  local: (x: string | null | undefined) => string;
  busy: boolean;
  setEditing: React.Dispatch<React.SetStateAction<Coupon | null>>;
};

export function CouponForm({ editing, save, local, busy, setEditing }: Props) {
  return (<form className="admin-form" key={editing?.code || 'new'} onSubmit={save}>
    <label>
      Mã
      <input
        name="code"
        required
        pattern="[A-Za-z0-9_-]{3,32}"
        defaultValue={editing?.code}
        readOnly={!!editing}
      />
    </label>
    <label>
      Loại
      <select name="kind" defaultValue={editing?.kind || 'percent'}>
        <option value="percent">Phần trăm</option>
        <option value="fixed">Số tiền</option>
      </select>
    </label>
    <label>
      Mức giảm
      <input
        type="number"
        min="1"
        max="2147483647"
        name="amount"
        required
        defaultValue={editing?.amount}
      />
    </label>
    <label>
      Đơn tối thiểu
      <input
        type="number"
        min="0"
        max="2147483647"
        name="min"
        required
        defaultValue={editing?.min_subtotal || 0}
      />
    </label>
    <label>
      Giảm tối đa (để trống nếu không giới hạn)
      <input
        type="number"
        min="1"
        max="2147483647"
        name="max"
        defaultValue={editing?.max_discount ?? ''}
      />
    </label>
    <label>
      Bắt đầu
      <input type="datetime-local" name="start" defaultValue={local(editing?.starts_at)} />
    </label>
    <label>
      Kết thúc
      <input type="datetime-local" name="end" defaultValue={local(editing?.ends_at)} />
    </label>
    <label className="admin-checkbox-label">
      <input type="checkbox" name="active" defaultChecked={editing?.active || false} />
      Kích hoạt
    </label>
    <div className="admin-toolbar">
      <button disabled={busy}>Lưu mã</button>
      <button type="button" onClick={() => setEditing(null)}>
        Mã mới
      </button>
    </div>
  </form>);
}

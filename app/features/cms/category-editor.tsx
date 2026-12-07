'use client';

import { type FormEvent } from 'react';
import type { Category } from './types';

type Props = {
  categories: Category[];
  setCategoryEditing: React.Dispatch<React.SetStateAction<Category | null>>;
  categoryEditing: Category | null;
  saveCat: (e: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
};

export function CategoryEditor({ categories, setCategoryEditing, categoryEditing, saveCat, busy }: Props) {
  return (<>
    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>Tên</th>
            <th>Slug</th>
            <th>Trạng thái</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c.slug}>
              <td>{c.name}</td>
              <td>{c.slug}</td>
              <td>{c.active ? 'Hiện' : 'Ẩn'}</td>
              <td>
                <button onClick={() => setCategoryEditing(c)}>Sửa</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="admin-toolbar">
      <button onClick={() => setCategoryEditing(null)}>+ Thêm danh mục</button>
    </div>

    <form key={categoryEditing?.slug || 'new'} className="admin-form" onSubmit={saveCat}>
      <label>
        Tên
        <input name="name" required defaultValue={categoryEditing?.name} />
      </label>
      <label>
        Slug
        <input
          name="slug"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          readOnly={!!categoryEditing}
          defaultValue={categoryEditing?.slug}
        />
      </label>
      <label className="admin-checkbox-label">
        <input type="checkbox" name="active" defaultChecked={categoryEditing?.active ?? true} />
        Hiển thị
      </label>
      <button disabled={busy}>Lưu danh mục</button>
    </form>
  </>);
}

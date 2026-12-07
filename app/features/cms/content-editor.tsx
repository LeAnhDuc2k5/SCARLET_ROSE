'use client';

import { type FormEvent } from 'react';
import MediaUpload from '../../components/media-upload';
import type { Content } from './types';

type Props = {
  items: Content[];
  setEditing: React.Dispatch<React.SetStateAction<Content | null>>;
  setImage: React.Dispatch<React.SetStateAction<string>>;
  editing: Content | null;
  saveContent: (e: FormEvent<HTMLFormElement>) => void;
  image: string;
  busy: boolean;
};

export function ContentEditor({ items, setEditing, setImage, editing, saveContent, image, busy }: Props) {
  return (<>
    <div className="admin-table">
      <table>
        <thead>
          <tr>
            <th>Loại</th>
            <th>Tiêu đề</th>
            <th>Thứ tự</th>
            <th>Trạng thái</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((c) => (
            <tr key={c.id}>
              <td>{c.kind}</td>
              <td>{c.title}</td>
              <td>{c.position}</td>
              <td>{c.active ? 'Hiện' : 'Ẩn'}</td>
              <td>
                <button
                  onClick={() => {
                    setEditing(c);
                    setImage(c.image_url);
                  }}
                >
                  Sửa
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="admin-toolbar">
      <button
        onClick={() => {
          setEditing(null);
          setImage('');
        }}
      >
        + Thêm nội dung
      </button>
    </div>

    <form key={editing?.id || 'new'} className="admin-form" onSubmit={saveContent}>
      <label>
        Loại
        <select name="kind" defaultValue={editing?.kind || 'banner'}>
          <option value="banner">Banner</option>
          <option value="collection">Bộ sưu tập</option>
          <option value="article">Bài viết</option>
        </select>
      </label>
      <label>
        Tiêu đề
        <input name="title" required defaultValue={editing?.title} />
      </label>
      <label>
        Slug
        <input
          name="slug"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={editing?.slug}
        />
      </label>
      <label>
        Nội dung
        <textarea name="body" defaultValue={editing?.body} />
      </label>
      <label>
        Ảnh HTTPS
        <input type="url" required value={image} onChange={(e) => setImage(e.target.value)} />
      </label>
      <MediaUpload onUpload={setImage} />
      {image && <img src={image} alt="Xem trước" style={{ maxWidth: 240 }} />}
      <label>
        Thứ tự
        <input name="position" type="number" required defaultValue={editing?.position ?? 0} />
      </label>
      <label className="admin-checkbox-label">
        <input type="checkbox" name="active" defaultChecked={editing?.active ?? false} />
        Công khai
      </label>
      <button disabled={busy}>Lưu nội dung</button>
    </form>
  </>);
}

'use client';

import { useRef, useState } from 'react';
import { UploadCloud, LoaderCircle } from 'lucide-react';
import { supabase } from '../lib/auth';
import { describeMedia, IMAGE_LIMIT, prepareImage, type MediaKind } from '../features/admin/media-utils';

type Props = {
  onUpload: (url: string, kind: MediaKind) => void;
  multiple?: boolean;
  allowVideo?: boolean;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  imageSlots?: number;
  videoSlots?: number;
};

export default function MediaUpload({ onUpload, multiple = false, allowVideo = false, disabled = false, onBusyChange, imageSlots = 20, videoSlots = 3 }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const uploading = useRef(false);

  async function upload(files: File[]) {
    if (uploading.current || disabled || !files.length) return;
    uploading.current = true;
    setBusy(true); onBusyChange?.(true); setErrors([]);
    let remainingImages = imageSlots, remainingVideos = videoSlots, completed = 0;
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setMessage(`Đang xử lý ${index + 1}/${files.length}: ${file.name}`);
        try {
          const media = describeMedia(file, allowVideo);
          if (media.kind === 'image' ? remainingImages <= 0 : remainingVideos <= 0) throw new Error(media.kind === 'image' ? 'Đã đủ số ảnh cho sản phẩm.' : 'Đã đủ số video cho sản phẩm.');
          const body = media.kind === 'image' ? await prepareImage(file) : file;
          const extension = media.kind === 'image' ? (body.type === 'image/webp' ? 'webp' : 'png') : media.extension;
          const path = crypto.randomUUID() + '.' + extension;
          const { error } = await supabase.storage.from('store-media').upload(path, body, { upsert: false, contentType: body.type });
          if (error) throw error;
          onUpload(supabase.storage.from('store-media').getPublicUrl(path).data.publicUrl, media.kind);
          if (media.kind === 'image') remainingImages--; else remainingVideos--;
          completed++;
        } catch (error) { failures.push(`${file.name}: ${error instanceof Error ? error.message : 'Tải thất bại.'}`); }
      }
      setMessage(completed ? `Đã tải ${completed}/${files.length} tệp. Bấm lưu để áp dụng.` : 'Chưa tải được tệp nào.');
      setErrors(failures);
    } finally { uploading.current = false; setBusy(false); onBusyChange?.(false); }
  }

  return <div className={`upload-box media-dropzone ${busy ? 'is-uploading' : ''}`} onDragOver={e => e.preventDefault()} onDrop={e => {
    e.preventDefault(); void upload(Array.from(e.dataTransfer.files).slice(0, multiple ? 23 : 1));
  }}>
    <label>
      {busy ? <LoaderCircle className="spin" size={28} aria-hidden="true" /> : <UploadCloud size={30} aria-hidden="true" />}
      <strong>{busy ? 'Đang tải tệp…' : allowVideo ? 'Chọn hoặc kéo ảnh & video vào đây' : 'Chọn hoặc kéo ảnh vào đây'}</strong>
      <span>JPG/JPEG, PNG, WebP · tối đa {IMAGE_LIMIT / (1024 * 1024)} MB/ảnh</span>
      {allowVideo && <span>MP4, WebM · tối đa 50 MB/video</span>}
      <input aria-label={allowVideo ? 'Tải ảnh và video' : 'Tải ảnh'} type="file" multiple={multiple}
        accept={`image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp${allowVideo ? ',video/mp4,video/webm,.mp4,.webm' : ''}`}
        disabled={busy || disabled} onChange={e => { const files = Array.from(e.target.files || []); e.target.value = ''; void upload(files); }} />
    </label>
    <small>Ảnh được tự thu nhỏ và tối ưu trước khi tải.</small>
    {message && <p role="status">{message}</p>}
    {errors.length > 0 && <ul className="error" role="alert">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
  </div>;
}

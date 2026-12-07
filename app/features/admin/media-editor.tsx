'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, Star, Trash2, Video } from 'lucide-react';
import MediaUpload from '../../components/media-upload';
import { isHttpsUrl, MAX_IMAGES, MAX_VIDEOS, type MediaKind } from './media-utils';

type Props = { initialImages: string[]; initialVideos: string[]; onBusyChange: (busy: boolean) => void; onDirtyChange: () => void; disabled: boolean };

export function MediaEditor({ initialImages, initialVideos, onBusyChange, onDirtyChange, disabled }: Props) {
  const [images, setImages] = useState(initialImages);
  const [videos, setVideos] = useState(initialVideos);
  const [uploading, setUploading] = useState(false);
  const [link, setLink] = useState('');
  const [kind, setKind] = useState<MediaKind>('image');
  const [error, setError] = useState('');
  function add(url: string, mediaKind: MediaKind) {
    onDirtyChange();
    if (mediaKind === 'image') setImages(old => old.includes(url) ? old : [...old, url].slice(0, MAX_IMAGES));
    else setVideos(old => old.includes(url) ? old : [...old, url].slice(0, MAX_VIDEOS));
  }
  function move(index: number, direction: number) {
    onDirtyChange();
    const next = [...images];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    setImages(next);
  }
  return <div className="media-editor" onClick={onDirtyChange}>
    <input type="hidden" name="images" value={images.join('\n')} />
    <input type="hidden" name="video_urls" value={videos.join('\n')} />
    <MediaUpload multiple allowVideo disabled={disabled} imageSlots={MAX_IMAGES - images.length} videoSlots={MAX_VIDEOS - videos.length} onUpload={add}
      onBusyChange={value => { setUploading(value); onBusyChange(value); }} />
    <p className="admin-hint">Tối thiểu 2 ảnh, tối đa {MAX_IMAGES} ảnh và {MAX_VIDEOS} video. Ảnh đầu tiên là ảnh bìa. Video có nút phát trên trang sản phẩm.</p>
    <div className="media-section-label"><ImagePlus size={17} /> Hình ảnh <span>{images.length}/{MAX_IMAGES}</span></div>
    <div className="media-grid">
      {images.map((url, index) => <div className="media-tile" key={url}>
        <img src={url} alt={`Ảnh sản phẩm ${index + 1}`} />
        {index === 0 && <span className="cover-label"><Star size={11} /> Ảnh bìa</span>}
        <div className="media-tile-actions">
          <button type="button" disabled={disabled || uploading || index === 0} aria-label={`Đưa ảnh ${index + 1} sang trái`} onClick={() => move(index, -1)}><ChevronLeft size={14} /></button>
          <button type="button" disabled={disabled || uploading || index === images.length - 1} aria-label={`Đưa ảnh ${index + 1} sang phải`} onClick={() => move(index, 1)}><ChevronRight size={14} /></button>
          <button type="button" disabled={disabled || uploading || index === 0} aria-label={`Chọn ảnh ${index + 1} làm bìa`} onClick={() => setImages([url, ...images.filter(image => image !== url)])}><Star size={14} /></button>
          <button type="button" disabled={disabled || uploading} aria-label={`Gỡ ảnh ${index + 1}`} onClick={() => setImages(images.filter(image => image !== url))}><Trash2 size={14} /></button>
        </div>
      </div>)}
      {!images.length && <div className="media-empty"><ImagePlus size={25} /><span>Ảnh sản phẩm sẽ xuất hiện tại đây</span></div>}
    </div>
    <div className="media-section-label"><Video size={17} /> Video sản phẩm <span>{videos.length}/{MAX_VIDEOS}</span></div>
    <div className="media-video-grid">{videos.map((url, index) => <div className="media-video-tile" key={url}>
      <video controls playsInline preload="metadata" src={url} aria-label={`Xem trước video ${index + 1}`} />
      <button type="button" disabled={disabled || uploading} onClick={() => setVideos(videos.filter(video => video !== url))}><Trash2 size={14} /> Gỡ video {index + 1}</button>
    </div>)}</div>
    <details className="media-link-input"><summary>Thêm bằng đường dẫn có sẵn</summary>
      <div className="admin-fields"><label>Loại tệp<select value={kind} onChange={e => setKind(e.target.value as MediaKind)}><option value="image">Ảnh</option><option value="video">Video MP4 / WebM</option></select></label>
        <label>Đường dẫn HTTPS<input type="url" placeholder="https://…" value={link} onChange={e => setLink(e.target.value)} /></label></div>
      <button type="button" disabled={disabled || uploading} onClick={() => {
        const url = link.trim();
        if (!isHttpsUrl(url)) { setError('Vui lòng nhập đường dẫn HTTPS hợp lệ.'); return; }
        if (kind === 'video' && !/\.(mp4|webm)$/i.test(new URL(url).pathname)) { setError('Dùng đường dẫn trực tiếp đến tệp MP4 hoặc WebM.'); return; }
        if (kind === 'image' ? images.length >= MAX_IMAGES : videos.length >= MAX_VIDEOS) { setError('Đã đạt giới hạn số tệp.'); return; }
        add(url, kind); setLink(''); setError('');
      }}>Thêm đường dẫn</button>
      {error && <p role="alert" className="error">{error}</p>}
    </details>
  </div>;
}

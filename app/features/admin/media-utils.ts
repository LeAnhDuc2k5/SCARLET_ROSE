export type MediaKind = 'image' | 'video';
export const IMAGE_LIMIT = 50 * 1024 * 1024;
export const VIDEO_LIMIT = 50 * 1024 * 1024;
export const MAX_IMAGES = 20;
export const MAX_VIDEOS = 3;

const mediaTypes: Record<string, { kind: MediaKind; extension: string }> = {
  'image/jpeg': { kind: 'image', extension: 'jpg' },
  'image/png': { kind: 'image', extension: 'png' },
  'image/webp': { kind: 'image', extension: 'webp' },
  'video/mp4': { kind: 'video', extension: 'mp4' },
  'video/webm': { kind: 'video', extension: 'webm' },
};

export function describeMedia(file: Pick<File, 'type' | 'size'>, allowVideo: boolean) {
  const media = mediaTypes[file.type];
  if (!media || (media.kind === 'video' && !allowVideo)) throw new Error('Chọn ảnh JPG, PNG, WebP' + (allowVideo ? ' hoặc video MP4, WebM.' : '.'));
  const limit = media.kind === 'image' ? IMAGE_LIMIT : VIDEO_LIMIT;
  if (!file.size) throw new Error('Tệp trống, vui lòng chọn tệp khác.');
  if (file.size > limit) throw new Error(media.kind === 'image' ? `Ảnh vượt quá ${IMAGE_LIMIT / (1024 * 1024)} MB.` : 'Video vượt quá 50 MB.');
  return media;
}

export function isHttpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}

export async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 100_000_000) throw new Error('Ảnh có kích thước quá lớn. Vui lòng thu nhỏ trước khi tải.');
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Trình duyệt không thể xử lý ảnh này.');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (!blob) reject(new Error('Không thể nén ảnh. Vui lòng chọn lại ảnh.'));
      else resolve(blob);
    }, 'image/webp', 0.86));
  } finally { bitmap.close(); }
}

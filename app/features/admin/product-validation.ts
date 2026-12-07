import type { AdminProduct, Variant } from '../catalog/types';
import { colorName } from '../catalog/colors';
import { PRODUCT_SIZES } from '../catalog/constants';
import { isHttpsUrl, MAX_IMAGES, MAX_VIDEOS } from './media-utils';

export function readProductFields(form: FormData) {
  const colors = [...new Set(String(form.get('colors') || '').split(/[\s,]+/).filter(Boolean))];
  let names: Record<string, string> = {};
  try { names = JSON.parse(String(form.get('color_names') || '{}')); } catch { /* validation reports invalid color names */ }
  const validNames = names && typeof names === 'object' && !Array.isArray(names);
  return {
    name: String(form.get('name') || '').trim(),
    price: Number(form.get('price')),
    images: [...new Set(String(form.get('images') || '').split(/\s+/).filter(Boolean))],
    colors,
    color_names: Object.fromEntries(colors.map(color => [color, form.has('color_names') ? (validNames && typeof names[color] === 'string' ? names[color].trim() : '') : colorName(color)])),
    video_urls: [...new Set(String(form.get('video_urls') || '').split(/\s+/).filter(Boolean))],
    sizes: [...new Set(form.has('sizes') ? String(form.get('sizes')).split(',').filter(Boolean) : [...PRODUCT_SIZES])],
    sale_price: form.get('sale_price') ? Number(form.get('sale_price')) : null,
    sale_starts_at: String(form.get('sale_start') || ''),
    sale_ends_at: String(form.get('sale_end') || ''),
  };
}

export function validateProduct(fields: ReturnType<typeof readProductFields>, editing: AdminProduct | null, variants: Variant[]) {
  const { name, price, images, colors, video_urls, color_names, sizes, sale_price, sale_starts_at, sale_ends_at } = fields;
  if (!name || name.length > 200 || !Number.isSafeInteger(price) || price < 0 || price > 2147483647 || images.length < 2 || images.length > MAX_IMAGES ||
    images.some(image => !isHttpsUrl(image)) || !colors.length || colors.length > 20 || colors.some(color => !/^#[0-9a-f]{6}$/i.test(color))) {
    return 'Kiểm tra tên, giá bán, ít nhất 2 ảnh hợp lệ và chọn ít nhất một màu.';
  }
  if (Object.values(color_names).some(name => !name || name.length > 40)) return 'Mỗi màu cần có tên từ 1 đến 40 ký tự.';
  if (video_urls.length > MAX_VIDEOS || video_urls.some(url => !isHttpsUrl(url) || !/\.(mp4|webm)$/i.test(new URL(url).pathname))) return 'Chọn tối đa 3 video, dùng đường dẫn HTTPS trực tiếp đến MP4 hoặc WebM.';
  if (!sizes.length || sizes.some(size => !['S', 'M', 'L', 'XL', 'XXL'].includes(size) && !variants.some(variant => variant.product_id === editing?.id && variant.size === size))) return 'Chọn ít nhất một kích cỡ hợp lệ.';
  if (sale_price !== null && (!Number.isSafeInteger(sale_price) || sale_price < 0 || sale_price >= price)) return 'Giá khuyến mãi phải là số nguyên, từ 0 và nhỏ hơn giá gốc.';
  if ([sale_starts_at, sale_ends_at].some(date => date && !Number.isFinite(Date.parse(date)))) return 'Thời gian khuyến mãi không hợp lệ.';
  if ((sale_starts_at || sale_ends_at) && sale_price === null) return 'Nhập giá khuyến mãi trước khi đặt lịch giảm giá.';
  if (sale_starts_at && sale_ends_at && Date.parse(sale_starts_at) >= Date.parse(sale_ends_at)) return 'Ngày kết thúc giảm giá phải sau ngày bắt đầu.';
  if (editing && variants.some(variant => variant.product_id === editing.id && !colors.includes(variant.color))) return 'Không thể bỏ màu đang có biến thể.';
  if (editing && variants.some(variant => variant.product_id === editing.id && !sizes.includes(variant.size))) return 'Không thể bỏ size đang có biến thể.';
  return '';
}

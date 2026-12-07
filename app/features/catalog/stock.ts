import type { CartLine } from '../cart/types';
import type { Product } from './types';

export function variantStock(product: Product, size: string, color: string) {
  const stock = product.variants?.find(variant => variant.size === size && variant.color === color)?.stock;
  return typeof stock === 'number' && Number.isSafeInteger(stock) && stock > 0 ? stock : 0;
}

export function colorInStock(product: Product, color: string) {
  return product.variants?.some(variant => variant.color === color && variantStock(product, variant.size, color) > 0) ?? false;
}

export function cartStockError(lines: CartLine[], products: Product[]) {
  const quantities = new Map<string, number>();
  for (const line of lines) {
    const product = products.find(item => item.id === line.id);
    if (!product) return 'Sản phẩm không còn được bán. Vui lòng cập nhật giỏ hàng.';
    if (!Number.isSafeInteger(line.qty) || line.qty < 1) return 'Số lượng sản phẩm không hợp lệ.';
    const key = JSON.stringify([line.id, line.size, line.color]);
    const quantity = (quantities.get(key) || 0) + line.qty;
    quantities.set(key, quantity);
    const stock = variantStock(product, line.size, line.color);
    if (!stock) return 'Size ' + line.size + ' của ' + product.name + ' đã hết hàng. Vui lòng chọn size hoặc màu khác.';
    if (quantity > stock) return product.name + ' (size ' + line.size + ') chỉ còn ' + stock + ' sản phẩm cho màu đã chọn.';
    if (quantity > 100) return 'Mỗi size và màu chỉ được đặt tối đa 100 sản phẩm trong một đơn.';
  }
  return '';
}

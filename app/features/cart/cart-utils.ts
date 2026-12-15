import { variantProduct } from '../catalog/variants';
import type { Product } from '../catalog/types';
import type { CartLine } from './types';

export function appendCartLine(lines: CartLine[], productId: number, size: string, color: string, quantity: number) {
  const index = lines.findIndex(line => line.id === productId && line.size === size && line.color === color);
  return index < 0
    ? [...lines, { id: productId, size, color, qty: quantity }]
    : lines.map((line, lineIndex) => lineIndex === index ? { ...line, qty: line.qty + quantity } : line);
}

export const cartCount = (lines: CartLine[], products: Product[]) => lines
  .filter(line => products.some(product => product.id === line.id))
  .reduce((count, line) => count + line.qty, 0);

export const cartSubtotal = (lines: CartLine[], products: Product[]) => lines
  .reduce((total, line) => {
    const product = products.find(item => item.id === line.id);
    const price = product ? variantProduct(product, line.size, line.color).price : 0;
    return total + price * line.qty;
  }, 0);

/** Wishlist ids of products in the catalog (display only; the stored wishlist is left as it is). */
export const visibleWishlist = (ids: readonly number[], products: Product[]): number[] =>
  ids.filter(id => products.some(product => product.id === id));

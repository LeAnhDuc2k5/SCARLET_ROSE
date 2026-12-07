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
  .reduce((total, line) => total + (products.find(product => product.id === line.id)?.price || 0) * line.qty, 0);

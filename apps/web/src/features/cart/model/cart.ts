import { PRODUCTS } from "@/features/catalog/data/products";
import type { Product, Size } from "@/features/catalog/model/product";
export interface CartLine {
  readonly key: string;
  readonly productId: string;
  readonly colorId: string;
  readonly size: Size;
  readonly quantity: number;
}
export function findLineProduct(line: CartLine) {
  return PRODUCTS.find((product) => product.id === line.productId)!;
}
export function lineStock(product: Product, colorId: string, size: Size) {
  return product.colors.find((color) => color.id === colorId)?.stock[size] ?? 0;
}
export function readStoredCart(value: string | null): CartLine[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    const lines: CartLine[] = [];
    for (const raw of parsed.slice(0, 100)) {
      if (!raw || typeof raw !== "object") continue;
      const p = PRODUCTS.find((product) => product.id === raw.productId);
      const color = p?.colors.find((option) => option.id === raw.colorId);
      if (
        !p ||
        !color ||
        !["S", "M", "L", "XL"].includes(raw.size) ||
        !Number.isInteger(raw.quantity) ||
        raw.quantity < 1
      )
        continue;
      const size = raw.size as Size;
      const quantity = Math.min(raw.quantity, color.stock[size]);
      if (quantity < 1) continue;
      const key = [p.id, color.id, size].join(":");
      const existing = lines.findIndex((line) => line.key === key);
      if (existing >= 0)
        lines[existing] = {
          ...lines[existing],
          quantity: Math.min(
            lines[existing].quantity + quantity,
            color.stock[size],
          ),
        };
      else
        lines.push({ key, productId: p.id, colorId: color.id, size, quantity });
    }
    return lines;
  } catch {
    return [];
  }
}

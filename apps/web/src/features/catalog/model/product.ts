export type Size = "S" | "M" | "L" | "XL";
export type Category = "all" | "tops" | "dresses" | "trousers";
export interface ProductColor {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly image: string;
  readonly stock: Readonly<Record<Size, number>>;
}
export interface Product {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: Exclude<Category, "all">;
  readonly price: number;
  readonly originalPrice?: number;
  readonly badge?: string;
  readonly image: string;
  readonly colors: readonly ProductColor[];
  readonly material: string;
  readonly description: string;
}
export const SIZES: readonly Size[] = ["S", "M", "L", "XL"];
export const formatMoney = (amount: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
export const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

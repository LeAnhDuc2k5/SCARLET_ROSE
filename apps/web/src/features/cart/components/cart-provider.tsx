"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Product, Size } from "@/features/catalog/model/product";
import {
  findLineProduct,
  lineStock,
  readStoredCart,
  type CartLine,
} from "../model/cart";
interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (product: Product, colorId: string, size: Size) => void;
  change: (key: string, delta: number) => void;
  remove: (key: string) => void;
}
const Context = createContext<CartContextValue | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setLines(readStoredCart(localStorage.getItem("scarlet-rose-cart-v1")));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("scarlet-rose-cart-v1", JSON.stringify(lines));
      } catch {}
    }
  }, [lines, ready]);
  const add = (product: Product, colorId: string, size: Size) => {
    const stock = lineStock(product, colorId, size);
    if (stock < 1) return;
    const key = [product.id, colorId, size].join(":");
    setLines((current) => {
      const existing = current.find((line) => line.key === key);
      return existing
        ? current.map((line) =>
            line.key === key
              ? { ...line, quantity: Math.min(stock, line.quantity + 1) }
              : line,
          )
        : [
            ...current,
            { key, productId: product.id, colorId, size, quantity: 1 },
          ];
    });
  };
  const change = (key: string, delta: number) =>
    setLines((current) =>
      current.map((line) =>
        line.key === key
          ? {
              ...line,
              quantity: Math.min(
                lineStock(findLineProduct(line), line.colorId, line.size),
                Math.max(1, line.quantity + delta),
              ),
            }
          : line,
      ),
    );
  const remove = (key: string) =>
    setLines((current) => current.filter((line) => line.key !== key));
  return (
    <Context.Provider
      value={{
        lines,
        count: lines.reduce((sum, line) => sum + line.quantity, 0),
        subtotal: lines.reduce(
          (sum, line) => sum + findLineProduct(line).price * line.quantity,
          0,
        ),
        add,
        change,
        remove,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useCart() {
  const value = useContext(Context);
  if (!value) throw new Error("CartProvider is missing");
  return value;
}

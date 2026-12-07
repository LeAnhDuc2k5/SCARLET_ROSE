'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useCart } from '../cart/use-cart';
import { placeOrder, quoteCheckout } from './service';
import type { Product } from '../catalog/types';
import { cartStockError } from '../catalog/stock';
import type { CheckoutQuote as Quote } from './types';

export function useCheckout({ uid, cart, ready, scope, currentScope, setCart }: Pick<ReturnType<typeof useCart>, 'uid' | 'cart' | 'ready' | 'scope' | 'currentScope' | 'setCart'>, products: Product[]) {
  const router = useRouter();
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const quoteSeq = useRef(0);
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const request = useRef<string | null>(null);
  const submitting = useRef(false);
  useEffect(() => {
    request.current = null;
    setCheckoutError('');
    setQuote(null);
    quoteSeq.current++;
    setQuoteBusy(false);
  }, [uid, cart, coupon, products]);
  async function calculate() {
    if (!uid || !cart.length || !ready) return;
    const stockError = cartStockError(cart, products);
    if (stockError) { setQuote(null); setCheckoutError(stockError); return; }
    const seq = ++quoteSeq.current;
    setQuoteBusy(true);
    setQuote(null);
    setCheckoutError('');
    try {
      const { data, error } = await quoteCheckout({
        p_lines: cart,
        p_coupon: coupon,
      });
      if (error) throw new Error(error.message);
      if (seq === quoteSeq.current) setQuote(data as Quote);
    } catch (e) {
      if (seq === quoteSeq.current) setCheckoutError(e instanceof Error ? e.message : String(e));
    } finally {
      if (seq === quoteSeq.current) setQuoteBusy(false);
    }
  }
  async function checkout(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!uid || !cart.length || !quote || !ready || scope !== currentScope || submitting.current) return;
    const stockError = cartStockError(cart, products);
    if (stockError) { setQuote(null); setCheckoutError(stockError); return; }
    submitting.current = true;
    setPlacing(true);
    setCheckoutError('');
    const f = new FormData(e.currentTarget);
    request.current ??= crypto.randomUUID();
    try {
      const { data, error } = await placeOrder({
        p_request: request.current,
        p_recipient: String(f.get('recipient')),
        p_phone: String(f.get('phone')),
        p_address: String(f.get('address')),
        p_note: String(f.get('note') || ''),
        p_lines: cart,
        p_coupon: coupon,
        p_expected_total: quote.total,
      });
      if (error) throw new Error(error.message);
      setCart([]);
      router.push('/donhang/' + data);
      router.refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Không thể tạo đơn hàng.';
      if (/tồn kho|hết hàng/i.test(message)) setQuote(null);
      setCheckoutError(message);
    } finally {
      setPlacing(false);
      submitting.current = false;
    }
  }
  return { coupon, setCoupon, quote, quoteBusy, placing, checkoutError, calculate, checkout };
}

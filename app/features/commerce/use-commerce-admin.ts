'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { localDateTime as local } from '../../lib/format';
import { getShipping, listCoupons, saveCoupon } from './service';
import type { Coupon, Shipping } from './types';

export function useCommerceAdmin() {
  const [rows, setCoupons] = useState<Coupon[]>([]);
  const [shipping, setShipping] = useState<Shipping | null>(null);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    const [couponsResult, shippingResult] = await Promise.all([
      listCoupons(),
      getShipping(),
    ]);
    if (couponsResult.error || shippingResult.error) throw new Error(couponsResult.error?.message || shippingResult.error?.message);
    setCoupons(couponsResult.data || []);
    setShipping(shippingResult.data);
  }
  useEffect(() => {
    void load().catch((e) => setMessage(String(e)));
  }, []);
  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await fn();
      if (error) throw new Error(error.message);
      await load();
      setEditing(null);
      setMessage('Đã lưu.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const date = (k: string) => (f.get(k) ? new Date(String(f.get(k))).toISOString() : null);
    const row = {
      code: String(f.get('code')).trim().toUpperCase(),
      kind: String(f.get('kind')),
      amount: Number(f.get('amount')),
      min_subtotal: Number(f.get('min')),
      max_discount: f.get('max') ? Number(f.get('max')) : null,
      active: f.get('active') === 'on',
      starts_at: date('start'),
      ends_at: date('end'),
    };
    void run(() => saveCoupon(row));
  }

  return { rows, setCoupons, shipping, setShipping, editing, setEditing, message, setMessage, busy, setBusy, load, run, save, local };
}

'use client';

import type { Session } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { onReadyAuthStateChange } from '../../lib/auth';
import { type Product } from '../catalog/types';
import { cartCount, cartSubtotal, visibleWishlist } from './cart-utils';
import { customerCarts } from './service';
import type { CartLine as Line } from './types';

const noLines: Line[] = [];
const noFavorites: number[] = [];

export function useCart(products: Product[]) {
  // Guest cart: this device's localStorage, written synchronously.
  const [guestCart, setGuestCart] = useState<Line[]>([]);
  const [guestReady, setGuestReady] = useState(false);
  const [guestFavorites, setGuestFavorites] = useState<number[]>([]);
  const [guestError, setGuestError] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const uid = session?.user.id;
  // Customer cart: owned by the module-level store (see cart-sync.ts), so page remounts and account
  // switches neither lose changes nor cancel their persistence.
  const entry = useSyncExternalStore(customerCarts.subscribe, () => customerCarts.get(uid), () => null);
  const currentScope = uid || 'guest';
  const ready = uid ? entry?.status === 'ready' : authReady && guestReady;
  const scope = ready ? currentScope : null;
  const cart = uid ? ((entry?.cart as Line[] | undefined) ?? noLines) : guestCart;
  // As at HEAD, only catalog products count as favorites. Filtering is for display only: the stored
  // wishlist is never pruned here (an incomplete catalog must not delete customer data).
  const storedWishlist = (entry?.wishlist as number[] | undefined) ?? noFavorites;
  const customerFavorites = useMemo(() => visibleWishlist(storedWishlist, products), [storedWishlist, products]);
  const favorites = uid ? customerFavorites : guestFavorites;
  const syncError = uid
    ? entry?.status === 'error' ? 'Không thể tải giỏ hàng. Hãy tải lại trang.' : entry?.saveError ? 'Không thể đồng bộ giỏ hàng. Hệ thống đang thử lại.' : ''
    : guestError;
  const guestRef = useRef<Line[]>([]);
  const cartReady = ready && scope === currentScope;
  function changeCart(update: (previous: Line[]) => Line[]) {
    if (!cartReady) return;
    if (uid) {
      customerCarts.mutate(uid, current => ({ cart: update(current.cart as Line[]) }));
      return;
    }
    const next = update(guestRef.current);
    try {
      localStorage.setItem('fashion-cart', JSON.stringify(next));
      guestRef.current = next;
      setGuestCart(next);
      setGuestError('');
    } catch {
      setGuestError('Không thể lưu giỏ hàng trên thiết bị này.');
    }
  }
  useEffect(() => {
    const {
      data: { subscription },
    } = onReadyAuthStateChange((_event, next) => {
      setSession(next);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!authReady) return;
    const clean = (lines: Line[]) => lines.filter((l) => products.some((p) => p.id === l.id));
    if (uid) {
      customerCarts.open(uid, clean);
      return;
    }
    setGuestReady(false);
    guestRef.current = [];
    setGuestCart([]);
    setGuestFavorites([]);
    setGuestError('');
    try {
      const saved = JSON.parse(localStorage.getItem('fashion-cart') || '[]');
      guestRef.current = clean(Array.isArray(saved) ? saved : []);
      setGuestCart(guestRef.current);
      setGuestFavorites(
        (JSON.parse(localStorage.getItem('fashion-fav') || '[]') as number[]).filter((id) =>
          products.some((p) => p.id === id)
        )
      );
      setGuestReady(true);
    } catch {
      setGuestError('Không thể tải giỏ hàng. Hãy tải lại trang.');
    }
    // Loading follows the account only; product changes do not reload a cart.
  }, [authReady, uid]);
  useEffect(() => {
    if (uid || !guestReady) return;
    localStorage.setItem('fashion-fav', JSON.stringify(guestFavorites));
  }, [guestFavorites, guestReady, uid]);
  const count = cartCount(cart, products);
  const total = cartSubtotal(cart, products);
  function toggleFavorite(id: number) {
    if (!cartReady) return;
    if (uid) {
      customerCarts.mutate(uid, current => ({ wishlist: current.wishlist.includes(id) ? current.wishlist.filter(x => x !== id) : [...current.wishlist, id] }));
      return;
    }
    setGuestFavorites((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }
  return { cart, ready, favorites, session, authReady, scope, syncError, uid, currentScope, cartReady, changeCart, count, total, toggleFavorite };
}

'use client';

import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { onReadyAuthStateChange } from '../../lib/auth';
import { type Product } from '../catalog/types';
import { cartCount, cartSubtotal } from './cart-utils';
import { loadCustomerState, saveCustomerState } from './service';
import type { CartLine as Line } from './types';

export function useCart(products: Product[]) {
  const [cart, setCart] = useState<Line[]>([]);
  const [ready, setReady] = useState(false);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [scope, setScope] = useState<string | null>(null);
  const [syncError, setSyncError] = useState('');
  const uid = session?.user.id;
  const currentScope = uid || 'guest';
  const cartRef = useRef<Line[]>([]);
  const cartReady = ready && scope === currentScope;
  function changeCart(update: (previous: Line[]) => Line[]) {
    if (!cartReady) return;
    if (uid) {
      setCart(update);
      return;
    }
    const next = update(cartRef.current);
    try {
      localStorage.setItem('fashion-cart', JSON.stringify(next));
      cartRef.current = next;
      setCart(next);
      setSyncError('');
    } catch {
      setSyncError('Không thể lưu giỏ hàng trên thiết bị này.');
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
    let live = true;
    setReady(false);
    setScope(null);
    cartRef.current = [];
    setCart([]);
    setFavorites([]);
    setSyncError('');
    const clean = (lines: Line[]) => lines.filter((l) => products.some((p) => p.id === l.id));

    async function load() {
      try {
        if (uid) {
          const { data, error } = await loadCustomerState(uid);
          if (error) throw error;
          if (!live) return;
          setCart(clean(Array.isArray(data?.cart) ? data.cart : []));
          setFavorites(
            (Array.isArray(data?.wishlist) ? data.wishlist : []).filter((id: number) =>
              products.some((p) => p.id === id)
            )
          );
        } else {
          if (!live) return;
          const saved = JSON.parse(localStorage.getItem('fashion-cart') || '[]');
          cartRef.current = clean(Array.isArray(saved) ? saved : []);
          setCart(cartRef.current);
          setFavorites(
            (JSON.parse(localStorage.getItem('fashion-fav') || '[]') as number[]).filter((id) =>
              products.some((p) => p.id === id)
            )
          );
        }
        if (live) {
          setScope(currentScope);
          setReady(true);
        }
      } catch {
        if (live) setSyncError('Không thể tải giỏ hàng. Hãy tải lại trang.');
      }
    }

    void load();
    return () => {
      live = false;
    };
  }, [authReady, uid]);
  useEffect(() => {
    if (!ready || scope !== currentScope) return;
    if (uid) {
      const timer = setTimeout(() => {
        void saveCustomerState(uid, cart, favorites)
          .then(({ error }) => {
            if (error) setSyncError('Không thể đồng bộ giỏ hàng. Vui lòng thử lại.');
          });
      }, 250);
      return () => clearTimeout(timer);
    }
    localStorage.setItem('fashion-fav', JSON.stringify(favorites));
  }, [cart, favorites, ready, scope, currentScope, uid]);
  const count = cartCount(cart, products);
  const total = cartSubtotal(cart, products);
  function toggleFavorite(id: number) {
    if (!ready || scope !== currentScope) return;
    setFavorites((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }
  return { cart, setCart, ready, favorites, session, authReady, scope, syncError, uid, currentScope, cartReady, changeCart, count, total, toggleFavorite };
}

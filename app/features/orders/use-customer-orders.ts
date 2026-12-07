'use client';

import { useEffect, useState } from 'react';
import { listCustomerOrders } from './service';
import type { Order } from './types';

export function useCustomerOrders(uid: string | undefined) {
  const [rows, setRows] = useState<Order[]>([]);
  const [state, setState] = useState('loading');
  useEffect(() => {
    let live = true;
    setRows([]);
    setState('loading');
    if (!uid) return;
    void listCustomerOrders(uid)
      .then(({ data, error }) => {
        if (live) {
          setRows((data || []) as Order[]);
          setState(error ? 'error' : 'ready');
        }
      });
    return () => {
      live = false;
    };
  }, [uid]);
  return { rows, state };
}

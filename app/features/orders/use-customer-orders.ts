'use client';

import { useEffect, useState } from 'react';
import { listCustomerOrders } from './service';
import type { Order } from './types';

export function useCustomerOrders(uid: string | undefined) {
  const [rows, setRows] = useState<Order[]>([]);
  const [state, setState] = useState('loading');
  // The account the current rows were read for (a read is only trusted for that account).
  const [readFor, setReadFor] = useState<string | undefined>();
  useEffect(() => {
    let live = true;
    setRows([]);
    setReadFor(undefined);
    setState('loading');
    if (!uid) return;
    void listCustomerOrders(uid)
      .then(({ data, error }) => {
        if (live) {
          setRows((data || []) as Order[]);
          setReadFor(uid);
          setState(error ? 'error' : 'ready');
        }
      });
    return () => {
      live = false;
    };
  }, [uid]);
  return { rows, state, readFor };
}

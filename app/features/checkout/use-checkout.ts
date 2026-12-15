'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useCart } from '../cart/use-cart';
import { customerCarts } from '../cart/service';
import type { CartLine } from '../cart/types';
import { signedInUid } from '../../lib/auth';
import { accessTokenFor, placeOrder, quoteCheckout } from './service';
import type { Product } from '../catalog/types';
import { cartStockError } from '../catalog/stock';
import type { CheckoutQuote as Quote } from './types';
import {
  CHECKOUT_COMPLETE_EVENT, EXISTING_REQUEST_MESSAGE, PLACED_ELSEWHERE_MESSAGE, SESSION_CHANGED_MESSAGE, UNKNOWN_OUTCOME_MESSAGE,
  afterPlacement, beginSend, checkoutAttempts as attempts, nextSends, placementOutcome, recoveryOrder,
  type PlacementOutcome,
} from './request-lifecycle';

// The cart line objects each final (frozen) order payload was built from. Settlement removes exactly these
// objects, so lines edited, added or re-added after the payload was built stay in the cart.
const payloadLines = new WeakMap<object, readonly CartLine[]>();

export function useCheckout({ uid, cart, ready, scope, currentScope }: Pick<ReturnType<typeof useCart>, 'uid' | 'cart' | 'ready' | 'scope' | 'currentScope'>, products: Product[]) {
  const router = useRouter();
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const quoteSeq = useRef(0);
  const [checkoutError, setCheckoutError] = useState('');
  // Order attempts live per account in `attempts` (see request-lifecycle.ts): only the server's answer for
  // an account's own key can end its attempt; quote, cart, coupon, form and account changes cannot.
  const own = useSyncExternalStore(attempts.subscribe, () => attempts.get(uid), () => null);
  const busy = useSyncExternalStore(attempts.subscribe, () => attempts.isBusy(uid), () => false);
  const notices = useSyncExternalStore(attempts.subscribe, () => attempts.noticesFor(uid), () => attempts.noticesFor(undefined));
  const settled = useSyncExternalStore(customerCarts.subscribe,
    () => own?.status === 'succeeded' && own.order !== null && customerCarts.isSettled(own.order), () => false);
  const currentUid = useRef(uid);
  useEffect(() => { currentUid.current = uid; }, [uid]);
  // Completion effects (navigation, messages) belong to a mounted instance only; an unmounted instance
  // keeps no say over the page even though its request loop still finishes.
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  /** This instance is mounted and the page's observed session is still `account` (fails closed while unknown). */
  const presents = (account: string) => mounted.current && currentUid.current === account && signedInUid() === account;
  useEffect(() => {
    setCheckoutError('');
    setQuote(null);
    quoteSeq.current++;
    setQuoteBusy(false);
  }, [uid, cart, coupon, products]);
  // A succeeded attempt ends once the cart settlement of its order was acknowledged by the backend.
  useEffect(() => {
    if (uid && own?.status === 'succeeded' && settled) attempts.update(uid, attempt => (attempt === own ? null : attempt));
  }, [uid, own, settled]);
  const unresolved = own?.status === 'unknown' || own?.status === 'existing';
  const placing = busy || own?.status === 'sending';
  const noticeShown = !unresolved && notices.length > 0;
  const shownError = own?.status === 'unknown' ? UNKNOWN_OUTCOME_MESSAGE : own?.status === 'existing' ? EXISTING_REQUEST_MESSAGE
    : noticeShown ? PLACED_ELSEWHERE_MESSAGE : checkoutError;
  /** A notice shown on this account's own checkout ends with its next action there. */
  const acknowledge = (account: string) => { if (noticeShown) attempts.clearNotices(account, notices); };
  async function calculate() {
    if (!uid || !cart.length || !ready) return;
    acknowledge(uid);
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
      if (seq === quoteSeq.current) setQuote(data);
    } catch (e) {
      if (seq === quoteSeq.current) setCheckoutError(e instanceof Error ? e.message : String(e));
    } finally {
      if (seq === quoteSeq.current) setQuoteBusy(false);
    }
  }
  async function checkout(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!uid || !ready || scope !== currentScope) return;
    const account = uid;
    const before = attempts.get(account);
    const resend = before?.status === 'unknown' || before?.status === 'existing';
    const priced = quote;
    if (!resend) {
      if (!cart.length || !priced) return;
      const stockError = cartStockError(cart, products);
      if (stockError) { setQuote(null); setCheckoutError(stockError); return; }
    }
    if (!attempts.lock(account)) return;
    acknowledge(account);
    const f = new FormData(e.currentTarget);
    // A new payload is built only when nothing is unresolved; unresolved requests are resent unchanged.
    const builtFrom: { lines: readonly CartLine[] | null } = { lines: null };
    const queue = nextSends(attempts.get(account), key => {
      if (!priced) throw new Error('A new order payload requires a current quote.');
      builtFrom.lines = cart;
      return {
        p_request: key,
        p_recipient: String(f.get('recipient')),
        p_phone: String(f.get('phone')),
        p_address: String(f.get('address')),
        p_note: String(f.get('note') || ''),
        p_lines: cart,
        p_coupon: coupon,
        p_expected_total: priced.total,
        p_quote_revision: priced.quote_version === 2 ? priced.pricing_revision : undefined,
      };
    }, () => crypto.randomUUID());
    // Bind the final frozen payload (the object that is sent, recorded and recovered) to its cart lines.
    if (builtFrom.lines) payloadLines.set(queue[0], builtFrom.lines);
    setCheckoutError('');
    let message = '';
    let refresh = false;
    let notSent = false;
    let recovering = before?.status === 'existing';
    let last: PlacementOutcome = { kind: 'unknown' };
    try {
      while (queue.length) {
        const params = queue.shift()!;
        // Never send one account's request under another account's session: the token is taken from a
        // session verified to be this account and pinned to the request.
        const token = await accessTokenFor(account);
        if (!token) { notSent = true; break; }
        attempts.update(account, attempt => beginSend(attempt, account, params));
        let result: PlacementOutcome;
        try {
          const { data, error } = await placeOrder(params, token);
          result = !error && data ? { kind: 'success', order: data } : error ? placementOutcome(error, params.p_quote_revision === undefined) : { kind: 'unknown' };
          message = error?.message || '';
          refresh = Boolean(error?.refreshQuote);
        } catch {
          result = { kind: 'unknown' };
        }
        last = result;
        attempts.update(account, attempt => (attempt && attempt.key === params.p_request ? afterPlacement(attempt, params, result) : attempt));
        if (result.kind === 'success') {
          // Settle the cart and keep a notice for the owner whatever this page shows now: both are
          // per account and outlive this instance (module stores).
          customerCarts.settle(account, result.order, payloadLines.get(params) ?? []);
          attempts.addNotice(account, result.order);
          break;
        }
        const now = attempts.get(account);
        // An order exists for the key: try, once, the other payloads sent under it to recover that order.
        if (!recovering && now?.status === 'existing') { recovering = true; queue.push(...recoveryOrder(now, params)); }
      }
    } finally {
      attempts.unlock(account);
    }
    try {
      await complete();
    } finally {
      // A payload-free signal that this click's handling (request loop and completion effects) has ended,
      // also when this instance unmounted meanwhile; lets tests order assertions after it.
      document.dispatchEvent(new Event(CHECKOUT_COMPLETE_EVENT));
    }
    async function complete() {
      // Completion effects belong to a mounted instance of the account that is still signed in here. An
      // unmounted instance or another account gets nothing; the owner keeps its notice instead.
      if (!presents(account)) return;
      if (notSent) { setCheckoutError(SESSION_CHANGED_MESSAGE); return; }
      if (last.kind === 'success') {
        const order = last.order;
        // Re-read the stored session (another tab may have switched it before this page heard about it),
        // then re-check ownership after the await before navigating.
        const live = await accessTokenFor(account);
        if (!live || !presents(account)) return;
        router.push('/donhang/' + order);
        router.refresh();
        return;
      }
      if (last.kind === 'confirmed_failure') {
        setCheckoutError(message);
        if (refresh) setQuote(null);
      }
    }
  }
  return { coupon, setCoupon, quote, quoteBusy, placing, checkoutError: shownError, calculate, checkout, unresolved };
}

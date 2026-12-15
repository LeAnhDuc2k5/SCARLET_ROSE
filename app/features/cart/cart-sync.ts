// Customer (signed-in) carts of this page, one entry per account, kept outside React so that page remounts
// (the [[...slug]] page remounts on client navigation) and account switches never lose cart changes or
// order settlements. See docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md.
//
// Guarantees (within one page runtime; nothing here survives a reload):
// - An account's cart is only read or written with a token of a session that belongs to that account.
// - Every accepted change (rev) is either acknowledged by the backend or stays dirty and is retried.
// - Writes are serialized per account and always carry the newest snapshot, so this page never sends an
//   older snapshot after a newer one. Backend snapshots never replace dirty or concurrently changed data.
// - An order settles (removes the lines it ordered) at most once, and only lines that are still the very
//   objects captured when the order payload was built: edited, added or re-added lines are kept.
// "Acknowledged" means the backend answered a write that contained the state; customer_state has no
// server-side version, so other tabs or ambiguous writes can still overwrite it later (documented limit).
import type { CartLine } from './types';

export type CartSnapshot = Readonly<{ cart: readonly CartLine[]; wishlist: readonly number[] }>;
export type CartEntry = Readonly<{
  uid: string;
  status: 'loading' | 'ready' | 'error';
  cart: readonly CartLine[];
  wishlist: readonly number[];
  /** Local revision of the accepted state; increases with every change. */
  rev: number;
  /** Highest revision the backend acknowledged. */
  persistedRev: number;
  writing: boolean;
  /** The last write failed or its response was lost; a retry is pending. */
  saveError: boolean;
}>;
export type CartAdapters = {
  tokenFor(uid: string): Promise<string | null>;
  load(uid: string, token: string): Promise<{ cart: CartLine[]; wishlist: number[] } | null>;
  save(uid: string, snapshot: CartSnapshot, token: string): Promise<boolean>;
  schedule(run: () => void, ms: number): () => void;
};
type Settlement = { uid: string; refs: readonly CartLine[]; phase: 'pending' | 'applied'; appliedRev: number };

export const SAVE_DEBOUNCE_MS = 250;
const retryDelay = (failures: number) => Math.min(30000, 1000 * 2 ** Math.max(0, failures - 1));
const sameLine = (a: CartLine, b: CartLine) => a.id === b.id && a.size === b.size && a.color === b.color && a.qty === b.qty;

/** Keeps the previous object of every line whose value a change did not alter (index for index). */
export function keepUnchanged(previous: readonly CartLine[], next: readonly CartLine[]): readonly CartLine[] {
  if (next === previous) return previous;
  let changed = next.length !== previous.length;
  const kept = next.map((line, i) => {
    if (previous[i] && previous[i] !== line && sameLine(previous[i], line)) return previous[i];
    if (previous[i] !== line) changed = true;
    return line;
  });
  return changed ? kept : previous;
}
/** Merges a backend cart into the current one, reusing current line objects one for one where equal. */
export function mergeLoaded(current: readonly CartLine[], loaded: readonly CartLine[]): readonly CartLine[] {
  const unused = [...current];
  const merged = loaded.map(line => {
    const i = unused.findIndex(candidate => sameLine(candidate, line));
    return i < 0 ? line : unused.splice(i, 1)[0];
  });
  return merged.length === current.length && merged.every((line, i) => line === current[i]) ? current : merged;
}
/** Removes exactly the given line objects; returns the same array when none of them is still present. */
export function withoutLines(cart: readonly CartLine[], ordered: readonly CartLine[]): readonly CartLine[] {
  const next = cart.filter(line => !ordered.includes(line));
  return next.length === cart.length ? cart : next;
}

export class CustomerCarts {
  private readonly entries = new Map<string, CartEntry>();
  private readonly loads = new Map<string, number>();
  private readonly timers = new Map<string, () => void>();
  private readonly failures = new Map<string, number>();
  private readonly cleaners = new Map<string, (lines: CartLine[]) => CartLine[]>();
  /** Settlements not yet acknowledged; they keep the captured line objects they still need. */
  private readonly settlements = new Map<string, Settlement>();
  /** Orders whose settlement was acknowledged: only the id is kept, so settling them again is a no-op. */
  private readonly settled = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private loadSeq = 0;
  constructor(private readonly adapters: CartAdapters) {}

  get(uid: string | undefined): CartEntry | null { return uid ? this.entries.get(uid) ?? null : null; }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  /** The order's lines are removed from its account's cart and that change was acknowledged (or nothing needed saving). */
  isSettled(order: string) { return this.settled.has(order); }

  /**
   * Shows the account's cart: loads it once, refreshes it from the backend only while it has no local
   * changes, and resumes any pending write (for example after the account signed in again).
   */
  open(uid: string, clean: (lines: CartLine[]) => CartLine[]) {
    this.cleaners.set(uid, clean);
    const entry = this.entries.get(uid);
    if (!entry || entry.status === 'error') { void this.load(uid); return; }
    if (entry.rev > entry.persistedRev || entry.writing) { this.flushSoon(uid, 0); return; }
    if (entry.status === 'ready' && !this.loads.has(uid)) void this.load(uid);
  }

  /** Applies a change to a ready cart. Returns false when the cart is not ready or nothing changed. */
  mutate(uid: string, change: (current: { cart: readonly CartLine[]; wishlist: readonly number[] }) => { cart?: readonly CartLine[]; wishlist?: readonly number[] }) {
    const entry = this.entries.get(uid);
    if (!entry || entry.status !== 'ready') return false;
    const result = change({ cart: entry.cart, wishlist: entry.wishlist });
    const cart = result.cart ? keepUnchanged(entry.cart, result.cart) : entry.cart;
    const wishlist = result.wishlist ?? entry.wishlist;
    if (cart === entry.cart && wishlist === entry.wishlist) return false;
    this.set({ ...entry, cart, wishlist, rev: entry.rev + 1 });
    this.flushSoon(uid, SAVE_DEBOUNCE_MS);
    return true;
  }

  /** Records that `order` was created from the cart lines `refs`; idempotent per order. */
  settle(uid: string, order: string, refs: readonly CartLine[]) {
    if (this.settlements.has(order) || this.settled.has(order)) return;
    this.settlements.set(order, { uid, refs, phase: 'pending', appliedRev: 0 });
    this.applySettlements(uid);
  }

  private applySettlements(uid: string) {
    for (const settlement of this.settlements.values()) {
      if (settlement.uid !== uid || settlement.phase !== 'pending') continue;
      const entry = this.entries.get(uid);
      if (!entry || entry.status !== 'ready') return;
      const cart = withoutLines(entry.cart, settlement.refs);
      const next = cart === entry.cart ? entry : { ...entry, cart, rev: entry.rev + 1 };
      if (next !== entry) this.set(next);
      settlement.phase = 'applied';
      settlement.appliedRev = next.rev;
      if (next !== entry) this.flushSoon(uid, 0);
    }
    this.checkSettlements(uid);
  }
  private checkSettlements(uid: string) {
    const entry = this.entries.get(uid);
    if (!entry) return;
    let changed = false;
    for (const [order, settlement] of this.settlements)
      if (settlement.uid === uid && settlement.phase === 'applied' && entry.persistedRev >= settlement.appliedRev) {
        // Acknowledged: release the captured lines, keep an idempotency tombstone.
        this.settlements.delete(order);
        this.settled.add(order);
        changed = true;
      }
    if (changed) this.emit();
  }

  private async load(uid: string) {
    const seq = ++this.loadSeq;
    this.loads.set(uid, seq);
    const before = this.entries.get(uid);
    if (!before || before.status === 'error') this.set({ uid, status: 'loading', cart: [], wishlist: [], rev: 0, persistedRev: 0, writing: false, saveError: false });
    const startRev = this.entries.get(uid)!.rev;
    let loaded: { cart: CartLine[]; wishlist: number[] } | null | undefined;
    try {
      const token = await this.adapters.tokenFor(uid);
      loaded = token ? await this.adapters.load(uid, token) : undefined;
    } catch { loaded = undefined; }
    if (this.loads.get(uid) !== seq) return; // A newer load owns the result.
    this.loads.delete(uid);
    const entry = this.entries.get(uid)!;
    if (loaded === undefined) {
      // Not loaded (no session for this account, or the backend failed): a usable cart stays as it is.
      if (entry.status === 'loading') this.set({ ...entry, status: 'error' });
      return;
    }
    // Local changes made meanwhile, or a write in progress, always win over the backend snapshot.
    if (entry.status === 'ready' && (entry.rev !== startRev || entry.rev > entry.persistedRev || entry.writing)) return;
    const clean = this.cleaners.get(uid) ?? (lines => lines);
    const cart = mergeLoaded(entry.cart, clean(Array.isArray(loaded?.cart) ? loaded.cart : []));
    const wishlist = Array.isArray(loaded?.wishlist) ? loaded.wishlist : [];
    const sameWishlist = wishlist.length === entry.wishlist.length && wishlist.every((id, i) => id === entry.wishlist[i]);
    if (entry.status === 'ready' && cart === entry.cart && sameWishlist) return;
    this.set({ ...entry, status: 'ready', cart, wishlist: sameWishlist ? entry.wishlist : wishlist });
    this.applySettlements(uid);
  }

  private flushSoon(uid: string, ms: number) {
    this.timers.get(uid)?.();
    this.timers.set(uid, this.adapters.schedule(() => { this.timers.delete(uid); void this.flush(uid); }, ms));
  }

  private async flush(uid: string) {
    const entry = this.entries.get(uid);
    if (!entry || entry.writing || entry.status !== 'ready' || entry.rev <= entry.persistedRev) return;
    this.set({ ...entry, writing: true });
    let ok = false;
    let sentRev = entry.rev;
    try {
      const token = await this.adapters.tokenFor(uid);
      if (!token) {
        // The account is not signed in here: keep the change and resume when it opens its cart again.
        this.set({ ...this.entries.get(uid)!, writing: false });
        return;
      }
      const current = this.entries.get(uid)!;
      sentRev = current.rev;
      ok = await this.adapters.save(uid, { cart: current.cart, wishlist: current.wishlist }, token);
    } catch { ok = false; }
    const after = this.entries.get(uid)!;
    if (ok) {
      this.failures.delete(uid);
      this.set({ ...after, writing: false, saveError: false, persistedRev: Math.max(after.persistedRev, sentRev) });
      this.checkSettlements(uid);
      if (after.rev > sentRev) this.flushSoon(uid, 0);
      return;
    }
    const failures = (this.failures.get(uid) ?? 0) + 1;
    this.failures.set(uid, failures);
    this.set({ ...after, writing: false, saveError: true });
    this.flushSoon(uid, retryDelay(failures));
  }

  private set(entry: CartEntry) { this.entries.set(entry.uid, entry); this.emit(); }
  private emit() { for (const listener of this.listeners) listener(); }
}

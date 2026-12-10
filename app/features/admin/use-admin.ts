'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase, onReadyAuthStateChange } from '../../lib/auth';
import { adminLoginPath } from '../../lib/admin-routing';
import { hasAdminAccess } from './auth-service';
import type { AdminProduct, Variant } from '../catalog/types';
import { listCategories } from '../cms/admin-service';
import type { Category } from '../cms/types';
import { type Order } from '../orders/types';
import { readProductFields, validateProduct } from './product-validation';
import { saveAdminProduct, listOrders, listProducts, listProfiles, listStockHistory, listVariants } from './service';
import type { Profile, StockHistoryEntry } from './types';

export function useAdmin(verifiedUserId: string) {
  const [access, setAccess] = useState('loading');
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [tab, setTab] = useState('dashboard');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderSelected, setOrderSelected] = useState<string | null>(null);
  const [history, setHistory] = useState<
    StockHistoryEntry[]
  >([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editorKey, setEditorKey] = useState(0);
  const [editorDirty, setEditorDirty] = useState(false);
  function navigate(next: string) {
    if (busy) return;
    if (tab === 'edit' && editorDirty && !window.confirm('Bạn có thay đổi chưa lưu. Rời trang chỉnh sửa?')) return;
    setEditorDirty(false); setTab(next); setMessage('');
  }
  function openEditor(product: AdminProduct | null) {
    setEditing(product); setEditorKey(key => key + 1); setEditorDirty(false); setMessage(''); setTab('edit');
  }
  async function load(isCurrent = () => true) {
    const catsResult = await listCategories();
    if (!isCurrent()) return;
    if (catsResult.error) throw catsResult.error;

    const [productsResult, variantsResult, profilesResult, ordersResult, historyResult] = await Promise.all([
      listProducts(),
      listVariants(),
      listProfiles(),
      listOrders(),
      listStockHistory(),
    ]);

    if (!isCurrent()) return;
    if (productsResult.error || variantsResult.error || profilesResult.error || ordersResult.error || historyResult.error) {
      throw new Error(
        productsResult.error?.message ||
        variantsResult.error?.message ||
        profilesResult.error?.message ||
        ordersResult.error?.message ||
        historyResult.error?.message
      );
    }

    setCategories(catsResult.data || []);
    setProducts(productsResult.data || []);
    setVariants(variantsResult.data || []);
    setProfiles(profilesResult.data || []);
    setOrders((ordersResult.data || []) as Order[]);
    setHistory(historyResult.data || []);
  }
  useEffect(() => {
    let alive = true;
    let generation = 0;
    let sessionUserId: string | null | undefined;
    let initial = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function verify(userId: string, ticket: number) {
      const isCurrent = () => alive && ticket === generation;
      const { data, error } = await supabase.auth.getUser();
      if (!isCurrent()) return;
      if (error || !data.user || data.user.id !== userId) {
        setAccess('login');
        return;
      }

      try {
        if (!await hasAdminAccess()) {
          if (!isCurrent()) return;
          setAccess('login');
          window.location.replace(adminLoginPath(window.location.hostname));
          return;
        }
        if (!isCurrent()) return;
        if (window.location.href.endsWith('#')) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        await load(isCurrent);
        if (isCurrent()) setAccess('allowed');
      } catch (e) {
        if (isCurrent()) {
          setMessage(String(e));
          setAccess('error');
        }
      }
    }

    const {
      data: { subscription },
    } = onReadyAuthStateChange((_event, session) => {
      if (!alive) return;
      const userId = session?.user.id ?? null;
      const serverVerified = initial && userId === verifiedUserId;
      initial = false;
      // Refocusing a tab and refreshing a token can announce the same session.
      // Keep the current editor mounted until the signed-in identity changes.
      if (userId === sessionUserId) return;
      sessionUserId = userId;
      const ticket = ++generation;
      clearTimeout(timer);
      setAccess(userId ? 'loading' : 'login');
      setProducts([]);
      setVariants([]);
      setProfiles([]);
      setOrders([]);
      setHistory([]);
      setCategories([]);
      setOrderSelected(null);
      setEditing(null);
      setEditorDirty(false);
      setTab('dashboard');
      setMessage('');
      if (userId) {
        // Run Supabase calls after the auth callback releases its session lock.
        timer = setTimeout(() => {
          if (!alive || ticket !== generation) return;
          if (serverVerified) {
            const current = () => alive && ticket === generation;
            void load(current).then(() => { if (current()) setAccess('allowed'); }).catch(error => { if (current()) { setMessage(error instanceof Error ? error.message : String(error)); setAccess('error'); } });
          } else void verify(userId, ticket);
        }, 0);
      }
    });

    return () => {
      alive = false;
      ++generation;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [verifiedUserId]);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await fn();
      await load();
      setMessage('Đã lưu thay đổi.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const fields = readProductFields(f);
    const validationError = validateProduct(fields, editing, variants);
    if (validationError) { setMessage(validationError); return; }
    const { name, price, images, colors, color_names, video_urls, sizes } = fields;

    void run(async () => {
      const saleDate = (k: string) => (f.get(k) ? new Date(String(f.get(k))).toISOString() : null);
      const values = {
        name,
        price,
        images,
        colors,
        color_names,
        video_urls,
        sale_price: f.get('sale_price') ? Number(f.get('sale_price')) : null,
        sale_starts_at: saleDate('sale_start'),
        sale_ends_at: saleDate('sale_end'),
        sku: String(f.get('sku')).trim() || null,
        description: String(f.get('description')),
        subcategory_slug: String(f.get('subcategory')) || null,
        category: 'Nữ',
        active: f.get('active') === 'on',
        made_to_order: f.get('made_to_order') === 'on',
      };
      const result = await saveAdminProduct(values, editing?.id || null, sizes);
      if (result.error) {
        if (result.error.code === 'PGRST202') throw new Error('Cơ sở dữ liệu chưa cập nhật tính năng ảnh/video và tên màu. Cần áp dụng bản cập nhật Admin.');
        throw new Error(result.error.message);
      }
      setEditorDirty(false);
      setEditing(null);
      setTab('products');
    });
  }
  return {
    access,
    setAccess,
    products,
    setProducts,
    variants,
    setVariants,
    profiles,
    setProfiles,
    tab,
    setTab,
    query,
    setQuery,
    editing,
    setEditing,
    message,
    setMessage,
    busy,
    setBusy,
    selected,
    setSelected,
    orders,
    setOrders,
    orderSelected,
    setOrderSelected,
    history,
    setHistory,
    categories,
    setCategories,
    editorKey,
    editorDirty,
    setEditorDirty,
    navigate,
    openEditor,
    load,
    run,
    save
  };
}

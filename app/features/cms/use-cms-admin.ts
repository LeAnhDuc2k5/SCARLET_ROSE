'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createCategory, createContent, getSettings, listCategories, listContent, updateCategory, updateContent } from './admin-service';
import type { Category, Content, Settings } from './types';

export function useCMSAdmin() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Content[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [tab, setTab] = useState('category');
  const [categoryEditing, setCategoryEditing] = useState<Category | null>(null);
  const [editing, setEditing] = useState<Content | null>(null);
  const [image, setImage] = useState('');
  const [logo, setLogo] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function load() {
    const [categoriesResult, contentResult, settingsResult] = await Promise.all([
      listCategories(),
      listContent(),
      getSettings(),
    ]);
    if (categoriesResult.error || contentResult.error || settingsResult.error) {
      throw new Error(categoriesResult.error?.message || contentResult.error?.message || settingsResult.error?.message);
    }
    setCategories(categoriesResult.data || []);
    setItems(contentResult.data || []);
    setSettings(settingsResult.data);
    setLogo(settingsResult.data?.logo_url || '');
  }
  useEffect(() => {
    void load().catch((e) => setMessage(String(e)));
  }, []);
  async function run(fn: () => PromiseLike<{ error: unknown }>) {
    setBusy(true);
    setMessage('');
    try {
      const r = await fn();
      if (r.error) throw new Error((r.error as { message: string }).message);
      await load();
      setMessage('Đã lưu.');
    } catch (e) {
      setMessage(String(e));
    } finally {
      setBusy(false);
    }
  }
  function saveCat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const row = {
      slug: String(f.get('slug')).trim(),
      name: String(f.get('name')).trim(),
      active: f.get('active') === 'on',
    };
    void run(() =>
      categoryEditing
        ? updateCategory(row, categoryEditing.slug)
        : createCategory(row)
    );
  }
  function saveContent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!image.startsWith('https://')) {
      setMessage('Cần URL ảnh HTTPS');
      return;
    }
    const row = {
      kind: String(f.get('kind')),
      slug: String(f.get('slug')),
      title: String(f.get('title')),
      body: String(f.get('body')),
      image_url: image,
      position: Number(f.get('position')),
      active: f.get('active') === 'on',
    };
    void run(() =>
      editing
        ? updateContent(row, editing.id)
        : createContent(row)
    );
  }
  return {
    categories,
    setCategories,
    items,
    setItems,
    settings,
    setSettings,
    tab,
    setTab,
    categoryEditing,
    setCategoryEditing,
    editing,
    setEditing,
    image,
    setImage,
    logo,
    setLogo,
    busy,
    setBusy,
    message,
    setMessage,
    load,
    run,
    saveCat,
    saveContent
  };
}

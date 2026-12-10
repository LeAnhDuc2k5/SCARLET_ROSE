import { cache } from 'react';
import { fetchSupabasePublic, getSupabaseServerConfig } from '../../lib/supabase-server';
import type { CMS, Category, Content, Settings } from './types';

export const getCMS = cache(async function getCMS(): Promise<CMS> {
  const { url, key } = getSupabaseServerConfig();
  async function read<T>(path: string): Promise<T> {
    const response = await fetchSupabasePublic(url + '/rest/v1/' + path, key);
    if (!response.ok) throw new Error('CMS HTTP ' + response.status);
    return response.json();
  }
  const [categories, content, settings] = await Promise.all([
    read<Category[]>('women_categories?active=eq.true&order=name'),
    read<Content[]>('store_content?active=eq.true&order=position,id'),
    read<Settings[]>('store_settings?id=eq.1'),
  ]);
  return { categories, content, settings: settings[0] || { id: 1, brand: 'SCARLET ROSE', logo_url: '', hotline: '', about: '' } };
});

import { supabase } from '../../lib/auth';
import type { Category, Content } from './types';

type ContentValues = Omit<Content, 'id' | 'kind'> & { kind: string };

export function listCategories() {
  return supabase.from('women_categories').select('*').order('name');
}

export function listContent() {
  return supabase.from('store_content').select('*').order('position');
}

export function getSettings() {
  return supabase.from('store_settings').select('*').eq('id', 1).single();
}

export function updateCategory(row: Category, slug: string) {
  return supabase.from('women_categories').update(row).eq('slug', slug).select('slug').single();
}

export function createCategory(row: Category) {
  return supabase.from('women_categories').insert(row).select('slug').single();
}

export function updateContent(row: ContentValues, id: number) {
  return supabase.from('store_content').update(row).eq('id', id).select('id').single();
}

export function createContent(row: ContentValues) {
  return supabase.from('store_content').insert(row).select('id').single();
}

export function updateSettings(logo: string, f: FormData) {
  return supabase
    .from('store_settings')
    .update({
      brand: String(f.get('brand')),
      logo_url: logo,
      hotline: String(f.get('hotline')),
      about: String(f.get('about')),
    })
    .eq('id', 1)
    .select('id')
    .single();
}

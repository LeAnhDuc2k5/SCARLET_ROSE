import { createClient } from '@supabase/supabase-js';
import { ADMIN_AUTH_STORAGE_KEY, isAdminHostname } from './admin-routing';

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  auth: {
    // localStorage is scoped to this origin. Never share an auth cookie across .scarletrose.vn.
    ...(typeof window !== 'undefined' && isAdminHostname(window.location.hostname)
      ? { storageKey: ADMIN_AUTH_STORAGE_KEY } : {}),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

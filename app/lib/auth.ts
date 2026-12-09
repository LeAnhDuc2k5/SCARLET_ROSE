import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createBrowserClient } from '@supabase/ssr';
import { authCookieOptions } from './auth-cookies';
import { ADMIN_AUTH_STORAGE_KEY, isAdminHostname } from './admin-routing';

export const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  cookieOptions: authCookieOptions(typeof window === 'undefined' ? '' : window.location.hostname),
});

// Move the previous localStorage session into the SDK's cookie storage once, without signing it out.
// Both production portals can then verify the same identity and enforce their own role boundary.
export const authReady: Promise<void> = typeof window === 'undefined' ? Promise.resolve() : (async () => {
  try {
    const legacyKey = isAdminHostname(window.location.hostname) ? ADMIN_AUTH_STORAGE_KEY
      : 'sb-' + new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0] + '-auth-token';
    const saved = localStorage.getItem(legacyKey);
    if (!saved) return;
    const { data } = await supabase.auth.getSession();
    if (data.session) { localStorage.removeItem(legacyKey); return; }
    const session = JSON.parse(saved);
    if (typeof session.access_token !== 'string' || typeof session.refresh_token !== 'string') return;
    const { error } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    if (!error) localStorage.removeItem(legacyKey);
  } catch { /* Invalid or unavailable legacy storage must not prevent normal sign-in. */ }
})();


export function onReadyAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
  let active = true;
  let subscription: { unsubscribe(): void } | undefined;
  void authReady.then(() => {
    if (active) subscription = supabase.auth.onAuthStateChange(callback).data.subscription;
  });
  return { data: { subscription: { unsubscribe() { active = false; subscription?.unsubscribe(); } } } };
}

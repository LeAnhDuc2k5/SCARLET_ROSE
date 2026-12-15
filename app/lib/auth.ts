import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createBrowserClient } from '@supabase/ssr';
import { authCookieOptions } from './auth-cookies';
import { isAdminPortal } from './admin-routing';

const adminPortal = typeof window !== 'undefined' && isAdminPortal(window.location.hostname, window.location.pathname);

// Admin has no OAuth callback flow. Ignore old Google/implicit callbacks before the SDK sees them.
if (adminPortal) {
  const url = new URL(window.location.href);
  if (url.searchParams.has('code') || /(?:access_token|refresh_token|error)=/.test(url.hash)) {
    url.searchParams.delete('code'); url.hash = '';
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }
}
export const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  cookieOptions: authCookieOptions(typeof window === 'undefined' ? '' : window.location.hostname, typeof window === 'undefined' ? '' : window.location.pathname),
});

// Move the previous localStorage session into the SDK's cookie storage once, without signing it out.
// Customer legacy migration never imports a session into the Admin portal.
export const authReady: Promise<void> = typeof window === 'undefined' ? Promise.resolve() : (async () => {
  try {
    if (adminPortal) return;
    const legacyKey = 'sb-' + new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0] + '-auth-token';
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

// The account of the last auth state this page observed, for synchronous ownership checks (undefined until
// the first auth event: callers must then fail closed). It can briefly lag a session change made by another
// tab, so callers that act on it also re-read the stored session first.
let observedUid: string | null | undefined;
if (typeof window !== 'undefined') onReadyAuthStateChange((_event, session) => { observedUid = session?.user.id ?? null; });
export function signedInUid() { return observedUid; }

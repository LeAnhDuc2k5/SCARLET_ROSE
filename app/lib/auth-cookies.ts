import type { CookieOptionsWithName } from '@supabase/ssr';
export const AUTH_COOKIE_NAME = 'scarlet-rose-auth';
export function authCookieOptions(hostname: string): CookieOptionsWithName {
  const production = ['scarletrose.vn', 'www.scarletrose.vn', 'admin.scarletrose.vn'].includes(hostname.toLowerCase().replace(/\.$/, ''));
  return { name: AUTH_COOKIE_NAME, path: '/', sameSite: 'lax', secure: production,
    ...(production ? { domain: '.scarletrose.vn' } : {}) };
}
export function hasAuthCookies(cookies: { name: string }[]) {
  return cookies.some(cookie => cookie.name === AUTH_COOKIE_NAME || cookie.name.startsWith(AUTH_COOKIE_NAME + '.'));
}

import type { CookieOptionsWithName } from '@supabase/ssr';
import { isAdminPortal } from './admin-routing';
export const AUTH_COOKIE_NAME = 'scarlet-rose-auth';
export const ADMIN_COOKIE_NAME = 'scarlet-rose-admin-session';
export function authCookieOptions(hostname: string, pathname = ''): CookieOptionsWithName {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  const production = ['scarletrose.vn', 'www.scarletrose.vn', 'admin.scarletrose.vn'].includes(host);
  const admin = isAdminPortal(host, pathname);
  // Admin cookies are host-only. The storefront cookie retains www/apex compatibility.
  return { name: admin ? ADMIN_COOKIE_NAME : AUTH_COOKIE_NAME, path: '/', sameSite: 'lax', secure: production,
    ...(!admin && production ? { domain: '.scarletrose.vn' } : {}) };
}
export function hasAuthCookies(cookies: { name: string }[], cookieName = AUTH_COOKIE_NAME) {
  return cookies.some(cookie => cookie.name === cookieName || cookie.name.startsWith(cookieName + '.'));
}
export function portalCookies<T extends { name: string }>(cookies: T[], cookieName: string): T[] {
  return cookies.filter(cookie => cookie.name === cookieName || cookie.name.startsWith(cookieName + '-code-verifier') || cookie.name.startsWith(cookieName + '.'));
}

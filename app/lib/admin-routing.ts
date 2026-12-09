export const ADMIN_ORIGIN = 'https://admin.scarletrose.vn';
export const STOREFRONT_ORIGIN = 'https://scarletrose.vn';
export const ADMIN_AUTH_STORAGE_KEY = 'scarlet-rose-admin-auth';

export function hostnameOf(host: string): string {
  try {
    const url = new URL('http://' + host);
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || host.includes(',')) return '';
    return url.hostname.toLowerCase().replace(/\.$/, '');
  } catch { return ''; }
}

export function isLocalHostname(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}

export function isAdminHostname(hostname: string): boolean {
  return hostname === 'admin.scarletrose.vn' || hostname === 'admin.localhost';
}

export function adminEntryUrl(origin?: string): string {
  if (origin) {
    const url = new URL(origin);
    if (isLocalHostname(url.hostname)) return url.origin + '/admin';
    if (url.hostname === 'admin.localhost') return url.origin + '/';
  }
  return ADMIN_ORIGIN + '/';
}

export function adminLoginPath(hostname: string): string {
  return isLocalHostname(hostname) ? '/admin/login' : '/login';
}

export function storefrontUrl(origin?: string): string {
  if (origin) {
    const url = new URL(origin);
    if (isLocalHostname(url.hostname)) return url.origin + '/';
    if (url.hostname === 'admin.localhost') return url.protocol + '//localhost' + (url.port ? ':' + url.port : '') + '/';
  }
  return STOREFRONT_ORIGIN + '/';
}

type HostRoute = { action: 'next' | 'block' | 'robots' } | { action: 'rewrite' | 'redirect'; path: string };
export function adminHostRoute(host: string, pathname: string): HostRoute {
  const hostname = hostnameOf(host);
  // Decode once to also reject percent-encoded aliases of the internal admin route.
  let path: string;
  try { path = decodeURIComponent(pathname).toLowerCase().replace(/\/+/g, '/'); }
  catch { return { action: 'block' }; }
  const internal = path === '/admin' || path.startsWith('/admin/');
  if (!isAdminHostname(hostname)) {
    return internal && !isLocalHostname(hostname) ? { action: 'block' } : { action: 'next' };
  }
  if (path === '/robots.txt') return { action: 'robots' };
  if (path === '/admin' || path === '/admin/') return { action: 'redirect', path: '/' };
  if (path === '/admin/login' || path === '/admin/login/' || path === '/customer/login') return { action: 'redirect', path: '/login' };
  if (pathname === '/') return { action: 'rewrite', path: '/admin' };
  if (pathname === '/login' || pathname === '/login/') return { action: 'rewrite', path: '/admin/login' };
  if (path.startsWith('/_next/') || path.startsWith('/brand/') || path === '/favicon.ico') return { action: 'next' };
  return { action: 'block' };
}


export function isStoreHostname(hostname: string): boolean {
  return ['scarletrose.vn', 'www.scarletrose.vn'].includes(hostname) || isLocalHostname(hostname);
}
export function isAdminPortal(hostname: string, path: string): boolean {
  return isAdminHostname(hostname) || (isLocalHostname(hostname) && (path === '/admin' || path.startsWith('/admin/')));
}
export function portalRoleRedirect(host: string, path: string, role: 'admin' | 'customer'): string | null {
  const hostname = hostnameOf(host);
  const origin = (isLocalHostname(hostname) || hostname === 'admin.localhost' ? 'http://' : 'https://') + host;
  if (isAdminPortal(hostname, path)) {
    if (role === 'customer') return storefrontUrl(origin);
    if (path === '/login' || path === '/admin/login') return adminEntryUrl(origin);
  } else if (isStoreHostname(hostname) && role === 'admin' && path !== '/customer/reset') {
    return adminEntryUrl(origin);
  }
  return null;
}

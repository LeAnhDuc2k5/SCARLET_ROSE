import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { ADMIN_ORIGIN, adminHostRoute, hostnameOf, isAdminHostname, isStoreHostname, isAdminPortal, portalRoleRedirect } from './app/lib/admin-routing';
import { authCookieOptions, hasAuthCookies, portalCookies } from './app/lib/auth-cookies';

export async function middleware(request: NextRequest) {
  const host = request.headers.get('host') || '';
  const hostname = hostnameOf(host);
  const route = adminHostRoute(host, request.nextUrl.pathname);
  const changed: { name: string; value: string; options: CookieOptions }[] = [];
  let response: NextResponse | undefined;
  const cookieOptions = authCookieOptions(hostname, request.nextUrl.pathname);
  const adminPortal = isAdminPortal(hostname, request.nextUrl.pathname);
  const protectedRequest = hasAuthCookies(request.cookies.getAll(), cookieOptions.name);
  const asset = /\.(?:webp|png|jpe?g|gif|svg|ico|avif|woff2?|ttf|otf|css|js|map)$/i.test(request.nextUrl.pathname)
    || request.nextUrl.pathname.startsWith('/_next/');
  const authEntry = ['/customer/login', '/login', '/admin/login'].includes(request.nextUrl.pathname)
    || (request.nextUrl.pathname === '/' && request.nextUrl.searchParams.has('code'));
  if ((!authEntry || adminPortal) && route.action !== 'block' && route.action !== 'robots' && !asset && protectedRequest
    && (isStoreHostname(hostname) || isAdminHostname(hostname))) {
    const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      cookieOptions,
      global: { fetch: (url, options) => fetch(url, { ...options, cache: 'no-store', signal: AbortSignal.timeout(10000) }) },
      cookies: {
        getAll: () => portalCookies(request.cookies.getAll(), cookieOptions.name!),
        setAll: cookies => { cookies.forEach(cookie => { request.cookies.set(cookie.name, cookie.value); changed.push(cookie); }); },
      },
    });
    try {
      if (adminPortal) {
        // Refresh cookies only. The Admin Server Component independently verifies Auth + password-only RPC.
        // Never authorize a request from getSession() data.
        await client.auth.getSession();
      } else {
        const { data, error } = await client.auth.getUser();
        if (error && error.name !== 'AuthSessionMissingError' && ![400, 401, 403].includes(error.status || 0)) throw error;
        if (data.user) {
          const result = await client.from('user_roles').select('role').eq('user_id', data.user.id).maybeSingle();
          if (result.error) throw result.error;
          const target = portalRoleRedirect(host, request.nextUrl.pathname, result.data?.role === 'admin' ? 'admin' : 'customer');
          if (target) {
            response = NextResponse.redirect(target, 307);
            for (const cookie of portalCookies(request.cookies.getAll(), cookieOptions.name!)) changed.push({ name: cookie.name, value: '', options: { ...cookieOptions, maxAge: 0 } });
          }
        }
      }
    } catch {
      response = new NextResponse('Dịch vụ tài khoản đang bận. Vui lòng thử lại.', { status: 503 });
    }
  }
  if (!response) {
    if (route.action === 'block') response = new NextResponse('Không tìm thấy trang.', { status: 404 });
    else if (route.action === 'robots') response = new NextResponse('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    else if (route.action === 'rewrite' || route.action === 'redirect') {
      const target = route.action === 'rewrite' ? request.nextUrl.clone()
        : new URL(route.path, hostname === 'admin.scarletrose.vn' ? ADMIN_ORIGIN : request.nextUrl.protocol + '//' + host);
      target.pathname = route.path; target.search = request.nextUrl.search;
      response = route.action === 'rewrite' ? NextResponse.rewrite(target, { request: { headers: request.headers } }) : NextResponse.redirect(target, 307);
    } else response = NextResponse.next({ request: { headers: request.headers } });
  }
  changed.forEach(cookie => response!.cookies.set(cookie.name, cookie.value, cookie.options));
  if (protectedRequest || route.action === 'block' || isAdminHostname(hostname) || request.nextUrl.pathname.toLowerCase().startsWith('/admin')) {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  }
  if (route.action === 'block' || isAdminHostname(hostname) || request.nextUrl.pathname.toLowerCase().startsWith('/admin')) response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };

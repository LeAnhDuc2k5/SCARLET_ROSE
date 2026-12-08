import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ORIGIN, adminHostRoute, hostnameOf, isAdminHostname } from './app/lib/admin-routing';

export function middleware(request: NextRequest) {
  // Use Host, not an untrusted X-Forwarded-Host. The reverse proxy must preserve Host.
  const host = request.headers.get('host') || '';
  const route = adminHostRoute(host, request.nextUrl.pathname);
  let response: NextResponse;
  if (route.action === 'block') {
    response = new NextResponse('Không tìm thấy trang.', { status: 404 });
  } else if (route.action === 'robots') {
    response = new NextResponse('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  } else if (route.action === 'rewrite' || route.action === 'redirect') {
    const target = route.action === 'rewrite'
      ? request.nextUrl.clone()
      : new URL(route.path, hostnameOf(host) === 'admin.scarletrose.vn'
        ? ADMIN_ORIGIN : request.nextUrl.protocol + '//' + host);
    target.pathname = route.path;
    target.search = request.nextUrl.search;
    response = route.action === 'rewrite' ? NextResponse.rewrite(target) : NextResponse.redirect(target, 307);
  } else {
    response = NextResponse.next();
  }
  if (route.action === 'block' || isAdminHostname(hostnameOf(host)) || request.nextUrl.pathname.toLowerCase().startsWith('/admin')) {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };

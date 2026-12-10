import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { authCookieOptions, hasAuthCookies, portalCookies } from '../../lib/auth-cookies';
import { hostnameOf } from '../../lib/admin-routing';
export const adminIdentity = cache(async () => {
  const jar = await cookies(), host = hostnameOf((await headers()).get('host') || '');
  const options = authCookieOptions(host, '/admin');
  if (!hasAuthCookies(jar.getAll(), options.name)) return null;
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: options,
    global: { fetch: (url, init) => fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10000) }) },
    cookies: { getAll: () => portalCookies(jar.getAll(), options.name!), setAll() { /* Middleware handles refreshed response cookies. */ } },
  });
  const { data, error } = await client.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError' && ![400,401,403].includes(error.status || 0)) throw new Error('Không thể kết nối quản trị.');
  if (!data.user) return null;
  const access = await client.rpc('admin_access');
  if (access.error) throw new Error('Không thể kết nối quản trị.');
  return access.data === true ? { id: data.user.id, email: data.user.email } : null;
});

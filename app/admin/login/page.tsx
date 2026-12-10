import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import AdminLogin from '../../features/admin/admin-login';
import { adminIdentity } from '../../features/admin/server-auth';
import { hostnameOf, isLocalHostname } from '../../lib/admin-routing';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Đăng nhập quản trị | SCARLET ROSE', robots: { index: false, follow: false } };
export default async function AdminLoginPage() {
  if (await adminIdentity()) redirect(isLocalHostname(hostnameOf((await headers()).get('host') || '')) ? '/admin' : '/');
  return <AdminLogin />;
}

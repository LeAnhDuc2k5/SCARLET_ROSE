import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Admin from '../features/admin/admin-page';
import { adminIdentity } from '../features/admin/server-auth';
import { adminLoginPath, hostnameOf } from '../lib/admin-routing';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quản trị | SCARLET ROSE', robots: { index: false, follow: false } };
export default async function AdminPage() {
  const identity = await adminIdentity();
  if (!identity) redirect(adminLoginPath(hostnameOf((await headers()).get('host') || '')));
  return <Admin verifiedUserId={identity.id} />;
}

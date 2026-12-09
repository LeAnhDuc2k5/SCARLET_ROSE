'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { adminEntryUrl } from '../../lib/admin-routing';
import { verifiedAccountRole } from '../account/service';

export function StoreAccess({ session, path, children }: { session: Session | null; path: string; children: ReactNode }) {
  const [access, setAccess] = useState<{ uid: string; role: string; error?: string } | null>(null);
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid || path === '/customer/reset') return;
    let current = true;
    void verifiedAccountRole(uid).then(role => {
      if (!current) return;
      if (window.location.href.endsWith('#')) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      setAccess({ uid, role });
      if (role === 'admin') window.location.replace(adminEntryUrl(window.location.origin));
    }).catch(error => { if (current) setAccess({ uid, role: 'error', error: error.message }); });
    return () => { current = false; };
  }, [uid, path]);
  if (uid && path !== '/customer/reset' && (access?.uid !== uid || access.role !== 'customer')) {
    return <main className="narrow" role="status"><p>{access?.error || 'Đang xác minh và chuyển đến khu vực của bạn…'}</p>{access?.error && <button className="outline" onClick={() => window.location.reload()}>Thử lại</button>}</main>;
  }
  return <>{children}</>;
}

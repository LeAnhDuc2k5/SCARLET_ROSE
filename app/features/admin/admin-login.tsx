'use client';

import './admin.css';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '../../components/brand-logo';
import { supabase } from '../../lib/auth';
import { adminEntryUrl, adminLoginPath, storefrontUrl } from '../../lib/admin-routing';
import { getUserRole, googleSignInUrl } from '../account/service';
import { googleCallbackError } from '../account/oauth';
import { GoogleSignIn } from '../account/google-sign-in';

export default function AdminLogin() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [origin, setOrigin] = useState<string>();
  const store = storefrontUrl(origin);

  useEffect(() => {
    setOrigin(window.location.origin);
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let generation = 0;
    const callbackError = googleCallbackError(new URL(window.location.href));
    if (callbackError) {
      setMessage(callbackError.message);
      window.history.replaceState(window.history.state, '', callbackError.path);
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const ticket = ++generation;
      clearTimeout(timer);
      if (!session) { setReady(true); return; }
      setReady(false);
      timer = setTimeout(() => { void (async () => {
        const current = () => alive && ticket === generation;
        try {
          const { data, error } = await supabase.auth.getUser();
          if (!current()) return;
          if (error || data.user?.id !== session.user.id) throw new Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
          const result = await getUserRole(data.user.id);
          if (!current()) return;
          if (result.error) throw new Error('Không thể kiểm tra quyền quản trị. Vui lòng thử lại.');
          if (result.data?.role !== 'admin') {
            await supabase.auth.signOut({ scope: 'local' });
            if (alive) setMessage('Tài khoản không có quyền quản trị.');
            return;
          }
          router.replace(new URL(adminEntryUrl(window.location.origin)).pathname);
        } catch (error) {
          if (current()) setMessage(error instanceof Error ? error.message : 'Không thể đăng nhập lúc này.');
        } finally { if (alive) { setReady(true); setBusy(false); } }
      })(); }, 0);
    });
    return () => { alive = false; ++generation; clearTimeout(timer); subscription.unsubscribe(); };
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(fields.get('email')).trim(), password: String(fields.get('password')),
      });
      if (error) throw new Error('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể đăng nhập lúc này.');
      setBusy(false);
    }
  }
  async function google() {
    setGoogleBusy(true); setMessage('');
    try {
      const destination = adminLoginPath(window.location.hostname) as '/login' | '/admin/login';
      window.location.assign(await googleSignInUrl(window.location.origin, destination));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể mở Google lúc này.');
      setGoogleBusy(false);
    }
  }
  const disabled = !ready || busy || googleBusy;
  return <main className="admin-login-page">
    <section className="admin-login-card">
      <BrandLogo />
      <span className="eyebrow">KHÔNG GIAN QUẢN TRỊ</span>
      <h1>Đăng nhập quản trị</h1>
      <p>Dành cho đội ngũ SCARLET ROSE.</p>
      {!ready && <p role="status">Đang kiểm tra phiên đăng nhập…</p>}
      {message && <p className="error" role="alert">{message}</p>}
      <GoogleSignIn register={false} busy={disabled} loading={googleBusy} onClick={() => void google()} />
      <form onSubmit={event => void submit(event)}>
        <label>Email<input name="email" type="email" autoComplete="username" required disabled={disabled} /></label>
        <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required disabled={disabled} /></label>
        <button className="solid" type="submit" disabled={disabled}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      </form>
      <a href={store + 'customer/forgot'}>Quên mật khẩu?</a>
      <a className="admin-login-store" href={store}>← Về cửa hàng</a>
    </section>
  </main>;
}

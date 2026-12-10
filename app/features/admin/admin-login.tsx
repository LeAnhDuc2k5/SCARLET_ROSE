'use client';
import './admin.css';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/brand-logo';
import { authReady, supabase } from '../../lib/auth';
import { adminEntryUrl } from '../../lib/admin-routing';
import { hasAdminAccess } from './auth-service';
export default function AdminLogin() {
  const [busy, setBusy] = useState(false), [visible, setVisible] = useState(false), [message, setMessage] = useState('');
  const submitting = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (submitting.current) return;
    const fields = new FormData(event.currentTarget); submitting.current = true; setBusy(true); setMessage('');
    try {
      await authReady;
      const { error } = await supabase.auth.signInWithPassword({ email: String(fields.get('email') || '').trim(), password: String(fields.get('password') || '') });
      if (error) throw new Error('Email hoặc mật khẩu không đúng. Vui lòng thử lại.');
      if (!await hasAdminAccess()) {
        await supabase.auth.signOut({ scope: 'local' });
        throw new Error('Tài khoản này không được cấp quyền đăng nhập quản trị.');
      }
      window.location.replace(new URL(adminEntryUrl(window.location.origin)).pathname);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không thể đăng nhập lúc này.'); setBusy(false); }
    finally { submitting.current = false; }
  }
  return <main className="admin-signin">
    <section className="admin-signin-story" aria-label="SCARLET ROSE"><BrandLogo variant="light" />
      <div className="admin-signin-editorial"><span className="eyebrow">SCARLET ROSE · ADMINISTRATION</span><h2>Chăm chút từng<br /><em>chi tiết.</em></h2><p>Một không gian riêng để điều hành cửa hàng,<br className="desktop-only" /> chăm sóc khách hàng và phát triển thương hiệu.</p><span className="admin-signin-rule" /></div>
      <span className="admin-signin-signature">BESPOKE · MADE JUST FOR YOU</span>
    </section>
    <section className="admin-signin-panel"><div className="admin-signin-form">
      <div className="admin-signin-mobile-brand"><BrandLogo /></div>
      <span className="admin-signin-badge"><ShieldCheck size={15} /> KHÔNG GIAN QUẢN TRỊ</span>
      <h1>Chào mừng trở lại</h1><p className="admin-signin-intro">Đăng nhập bằng tài khoản quản trị được cấp.</p>
      <form onSubmit={event => void submit(event)} aria-busy={busy}>
        <label htmlFor="admin-email">Email quản trị<input id="admin-email" name="email" type="email" autoComplete="username" placeholder="Email được cấp quyền" required disabled={busy} /></label>
        <label htmlFor="admin-password">Mật khẩu</label><div className="admin-signin-password"><input id="admin-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" required disabled={busy} /><button type="button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
        {message && <p className="admin-signin-error" role="alert">{message}</p>}
        <button className="admin-signin-submit" type="submit" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập quản trị'}<ArrowRight size={18} /></button>
      </form>
      <p className="admin-signin-support">Cần cấp lại mật khẩu? Liên hệ người quản lý tài khoản.</p>
      <div className="admin-signin-note"><LockKeyhole size={16} /><p>Khu vực nội bộ dành cho đội ngũ SCARLET ROSE.</p></div>
    </div><span className="admin-signin-copyright">© {new Date().getFullYear()} SCARLET ROSE</span></section>
  </main>;
}

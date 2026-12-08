'use client';

import type { Session } from '@supabase/supabase-js';
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  KeyRound,
  LogOut,
  Package,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../../lib/auth';
import { adminEntryUrl } from '../../lib/admin-routing';
import { GoogleSignIn } from './google-sign-in';
import { AddressBook } from './address-book';
import { saveProfile } from './service';
import { useAccount } from './use-account';

export default function Account({
  path,
  session,
  ready,
}: {
  path: string;
  session: Session | null;
  ready: boolean;
}) {
  const {
    router,
    message,
    setMessage,
    busy,
    name,
    setName,
    phone,
    setPhone,
    addresses,
    setAddresses,
    role,
    uid,
    run,
    check,
    register,
    forgot,
    reset,
    submit,
    googleBusy,
    googleSignIn
  } = useAccount(path, session);

  if (!ready) {
    return <section className="narrow">Đang kiểm tra phiên đăng nhập…</section>;
  }

  if (session && path === '/customer/login') {
    return <section className="narrow" role="status">Đang chuyển về trang chủ…</section>;
  }

  if (session && !reset && !forgot) {
    const displayName = name.trim() || session.user.email?.split('@')[0] || 'Khách hàng';
    const initials =
      displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'SR';

    return (
      <section className="account-page">
        <header className="account-hero">
          <div className="account-identity">
            <div className="account-avatar" aria-hidden="true">
              {initials}
            </div>
            <div>
              <span className="eyebrow">HỒ SƠ CÁ NHÂN</span>
              <h1>TÀI KHOẢN CỦA TÔI</h1>
              <div className="account-meta">
                <span>{session.user.email}</span>
                <span className="account-role-badge">
                  {role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                </span>
              </div>
            </div>
          </div>

          <div className="account-hero-actions">
            {role === 'admin' && (
              <Link className="account-pill-btn primary" href={adminEntryUrl(typeof window === 'undefined' ? undefined : window.location.origin)}>
                <ShieldCheck size={14} strokeWidth={1.7} />
                <span>Trang quản trị</span>
              </Link>
            )}
            <button
              type="button"
              className="account-pill-btn"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  check((await supabase.auth.signOut({ scope: 'local' })).error);
                  router.push('/customer/login');
                })
              }
            >
              <LogOut size={14} strokeWidth={1.7} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        <nav className="account-quick-nav" aria-label="Tiện ích tài khoản">
          <Link className="account-quick-card" href="/customer/orders">
            <span className="account-quick-icon">
              <Package size={16} strokeWidth={1.7} />
            </span>
            <span className="account-quick-text">
              <strong>Đơn hàng của tôi</strong>
              <small>Theo dõi trạng thái & lịch sử mua</small>
            </span>
            <ChevronRight size={15} strokeWidth={1.7} className="account-quick-arrow" />
          </Link>

          <Link className="account-quick-card" href="/yeuthich">
            <span className="account-quick-icon">
              <Heart size={16} strokeWidth={1.7} />
            </span>
            <span className="account-quick-text">
              <strong>Sản phẩm yêu thích</strong>
              <small>Danh sách thiết kế đã lưu</small>
            </span>
            <ChevronRight size={15} strokeWidth={1.7} className="account-quick-arrow" />
          </Link>

          <Link className="account-quick-card" href="/customer/reset">
            <span className="account-quick-icon">
              <KeyRound size={16} strokeWidth={1.7} />
            </span>
            <span className="account-quick-text">
              <strong>Đổi mật khẩu</strong>
              <small>Cập nhật bảo mật tài khoản</small>
            </span>
            <ChevronRight size={15} strokeWidth={1.7} className="account-quick-arrow" />
          </Link>
        </nav>

        {message && (
          <p className="account-status" role="status">
            <CheckCircle2 size={15} strokeWidth={1.8} />
            <span>{message}</span>
          </p>
        )}

        <div className="account-grid">
          <div className="account-panel">
            <div className="account-panel-head">
              <div className="account-panel-title">
                <UserRound size={16} strokeWidth={1.7} />
                <div>
                  <h2>Thông tin cá nhân</h2>
                  <p>Quản lý tên hiển thị và số điện thoại liên hệ</p>
                </div>
              </div>
            </div>

            <form
              className="account-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  check((await saveProfile(uid, name, phone)).error);
                  setMessage('Đã lưu hồ sơ.');
                });
              }}
            >
              <label>
                Họ và tên
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập họ và tên"
                />
              </label>
              <label>
                Điện thoại
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  type="tel"
                  placeholder="Nhập số điện thoại"
                />
              </label>
              <label>
                Email
                <input value={session.user.email || ''} disabled readOnly />
              </label>
              <div className="account-form-foot">
                <button className="solid" disabled={busy}>
                  {busy ? 'Đang lưu…' : 'Lưu thông tin'}
                </button>
              </div>
            </form>
          </div>

          <AddressBook
            addresses={addresses}
            busy={busy}
            run={run}
            check={check}
            setAddresses={setAddresses}
            uid={uid}
            setMessage={setMessage}
          />
        </div>
      </section>
    );
  }

  return (
    <section className="account-layout">
      <div className="account-card">
        <div>
          <span className="eyebrow">SCARLET ROSE MEMBER</span>
          <h1>
            {reset
              ? 'ĐỔI MẬT KHẨU'
              : forgot
                ? 'QUÊN MẬT KHẨU'
                : register
                  ? 'ĐĂNG KÝ'
                  : 'ĐĂNG NHẬP'}
          </h1>
        </div>

        {!forgot && !reset && <GoogleSignIn register={register} busy={busy} loading={googleBusy} onClick={googleSignIn} />}

        <form className="checkout-form" onSubmit={submit}>
          {register && (
            <label>
              Họ và tên
              <input name="name" required autoComplete="name" />
            </label>
          )}
          {!reset && (
            <label>
              Email
              <input name="email" required type="email" autoComplete="email" />
            </label>
          )}
          {!forgot && (
            <label>
              Mật khẩu
              <input
                name="password"
                required
                minLength={register || reset ? 12 : undefined}
                type="password"
                autoComplete={register || reset ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          <button className="solid" disabled={busy || (reset && !session)}>
            {busy
              ? 'Đang xử lý…'
              : reset
                ? 'Đổi mật khẩu'
                : forgot
                  ? 'Gửi yêu cầu'
                  : register
                    ? 'Đăng ký'
                    : 'Đăng nhập'}
          </button>
          {message && (
            <p className="status-note" role="status">
              {message}
            </p>
          )}
        </form>

        <div className="account-links">
          <Link href="/customer/forgot">Quên mật khẩu?</Link>
        </div>
      </div>

      <div className="account-card">
        <div>
          <span className="eyebrow">BESPOKE · MADE JUST FOR YOU</span>
          <h2>Khách hàng mới</h2>
          <p style={{ color: 'var(--sr-muted)', marginTop: 8 }}>
            Khám phá thời trang nữ SCARLET ROSE, lưu danh sách yêu thích và theo dõi đơn hàng dễ dàng.
          </p>
        </div>
        <div className="narrow-actions">
          <Link className="solid" href="/customer/register">
            ĐĂNG KÝ
          </Link>
          <Link className="outline" href="/customer/login">
            Đăng nhập
          </Link>
        </div>
      </div>
    </section>
  );
}

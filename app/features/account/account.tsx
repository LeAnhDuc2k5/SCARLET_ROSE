'use client';

import type { Session } from '@supabase/supabase-js';
import Link from 'next/link';
import { supabase } from '../../lib/auth';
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
    return (
      <section className="account-layout">
        <div className="account-card">
          <div>
            <span className="eyebrow">HỒ SƠ CÁ NHÂN</span>
            <h1>TÀI KHOẢN CỦA TÔI</h1>
            <p style={{ color: 'var(--sr-muted)', marginTop: 6 }}>
              {session.user.email} · {role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
            </p>
          </div>

          {role === 'admin' && (
            <Link className="outline" href="/admin">
              Trang quản trị
            </Link>
          )}

          <form
            className="checkout-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                check(
                  (await saveProfile(uid, name, phone))
                    .error
                );
                setMessage('Đã lưu hồ sơ.');
              });
            }}
          >
            <label>
              Họ và tên
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Điện thoại
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" />
            </label>
            <button className="solid" disabled={busy}>
              Lưu thông tin
            </button>
          </form>

          <div className="account-links">
            <Link href="/customer/reset">Đổi mật khẩu</Link>
            <Link href="/customer/orders">Đơn hàng của tôi</Link>
            <Link href="/yeuthich">Sản phẩm yêu thích</Link>
          </div>

          <button
            className="outline"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                check((await supabase.auth.signOut()).error);
                router.push('/customer/login');
              })
            }
          >
            Đăng xuất
          </button>

          {message && (
            <p className="status-note" role="status">
              {message}
            </p>
          )}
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

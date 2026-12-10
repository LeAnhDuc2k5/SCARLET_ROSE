'use client';

import type { Session } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { getAddresses, getProfile, getUserRole, googleSignInUrl, loginAccount, registerAccount, requestPasswordReset, updatePassword } from './service';
import { supabase } from '../../lib/auth';
import { verifiedAccountRole } from './service';
import { googleCallbackError } from './oauth';
import type { Address } from './types';

export function useAccount(path: string, session: Session | null) {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [role, setRole] = useState('customer');
  const uid = session?.user.id;
  useEffect(() => {
    setMessage('');
    if (path === '/customer/login' || path === '/customer/register') {
      const error = googleCallbackError(new URL(window.location.href));
      if (error) {
        setMessage(error.message);
        window.history.replaceState(window.history.state, '', error.path);
      }
    }
  }, [path]);
  useEffect(() => {
    let live = true;
    setName('');
    setPhone('');
    setAddresses([]);
    setRole('customer');
    if (uid && path === '/customer/login') {
      void verifiedAccountRole(uid).then(async role => {
        if (!live) return;
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        if (role === 'admin') {
          setMessage('Email này dành cho quản trị. Vui lòng đăng nhập tại trang quản trị bằng mật khẩu được cấp.');
          await supabase.auth.signOut({ scope: 'local' });
          return;
        }
        window.location.replace('/');
      }).catch(error => { if (live) setMessage(error.message); });
      return () => { live = false; };
    }
    if (uid) {
      Promise.all([
        getProfile(uid),
        getAddresses(uid),
        getUserRole(uid),
      ]).then(([profileResult, addressesResult, roleResult]) => {
        if (!live) return;
        if (profileResult.error || addressesResult.error || roleResult.error) {
          setMessage('Không thể tải hồ sơ. Vui lòng thử lại.');
          return;
        }
        setName(profileResult.data?.full_name || session?.user.user_metadata.full_name || '');
        setPhone(profileResult.data?.phone || '');
        setAddresses(addressesResult.data || []);
        setRole(roleResult.data?.role || 'customer');
      });
    }
    return () => {
      live = false;
    };
  }, [uid, path]);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  }
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };
  const register = path.endsWith('/register');
  const forgot = path.endsWith('/forgot');
  const reset = path.endsWith('/reset');
  function googleSignIn() {
    if (busy) return;
    setGoogleBusy(true);
    void run(async () => {
      window.location.assign(await googleSignInUrl(window.location.origin));
    }).finally(() => setGoogleBusy(false));
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') || '');
    const password = String(f.get('password') || '');
    void run(async () => {
      if ((reset || register) && password.length < 12) {
        throw new Error('Mật khẩu mới cần ít nhất 12 ký tự.');
      }
      if (reset) {
        if (!session) throw new Error('Hãy mở liên kết đặt lại mật khẩu từ email.');
        check((await updatePassword(password)).error);
        setMessage('Đã đổi mật khẩu.');
        return;
      }
      if (forgot) {
        check(
          (
            await requestPasswordReset(email, {
              redirectTo: location.origin + '/customer/reset',
            })
          ).error
        );
        setMessage('Nếu tài khoản tồn tại, hãy kiểm tra email.');
        return;
      }
      if (register) {
        const { data, error } = await registerAccount({
          email,
          password,
          options: {
            data: { full_name: String(f.get('name')) },
            emailRedirectTo: location.origin + '/customer/account',
          },
        });
        check(error);
        if (data.session) router.push('/customer/account');
        else setMessage('Kiểm tra email để xác nhận tài khoản.');
        return;
      }
      const { data, error } = await loginAccount({ email, password });
      check(error);
      if (!data.user) throw new Error('Không xác định được tài khoản.');
      // The session effect verifies the role before choosing the portal.
    });
  }
  return {
    router,
    message,
    setMessage,
    busy,
    setBusy,
    name,
    setName,
    phone,
    setPhone,
    addresses,
    setAddresses,
    role,
    setRole,
    uid,
    run,
    check,
    register,
    forgot,
    reset,
    submit,
    googleBusy,
    googleSignIn
  };
}

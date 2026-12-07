'use client';

type Props = { register: boolean; busy: boolean; loading: boolean; onClick: () => void };

export function GoogleSignIn({ register, busy, loading, onClick }: Props) {
  return <>
    <button type="button" className="google-sign-in" disabled={busy} onClick={onClick}>
      <img src="/brand/google-g.png" alt="" width={20} height={20} />
      <span>{loading ? 'Đang mở Google…' : register ? 'Đăng ký bằng Google' : 'Đăng nhập bằng Google'}</span>
    </button>
    <div className="auth-divider"><span>hoặc dùng email</span></div>
  </>;
}

'use client';

import './community-popup.css';
import Link from 'next/link';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction, type FormEvent } from 'react';
import { Check, Copy, X, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../../components/brand-logo';
import { onReadyAuthStateChange } from '../../lib/auth';
import { STORE_CONTACT } from '../cms/content';
import { subscribeCommunity, type CommunityOffer } from './service';

const DISMISSED = 'scarlet-community-dismissed-v1';
const JOINED = 'scarlet-community-joined-v1';
type Props = { open: boolean; setOpen: Dispatch<SetStateAction<boolean>>; eligible: boolean; blocked: boolean };

export function CommunityPopup({ open, setOpen, eligible, blocked }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useRef(false);
  const authEpoch = useRef(0);
  const identity = useRef<string | null>(null);
  const [offer, setOffer] = useState<CommunityOffer | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const invalidate = () => { authEpoch.current++; };
    const { data } = onReadyAuthStateChange((_event, session) => {
      const next = session?.user ? session.user.id + ':' + session.user.email : '';
      if (identity.current === next) return;
      identity.current = next;
      authEpoch.current++;
      setOffer(null); setCopied(false); setBusy(false); setError(''); setVerificationRequired(false);
    });
    return () => { invalidate(); data.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!eligible || blocked || shown.current) return;
    try { if (sessionStorage.getItem(DISMISSED) || localStorage.getItem(JOINED)) return; } catch { /* Still allow dismissal in memory. */ }
    const timer = setTimeout(() => { shown.current = true; setOpen(true); }, 2400);
    return () => clearTimeout(timer);
  }, [eligible, blocked, setOpen]);
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    if (!open) { modal.close(); return; }
    if (!modal.open) modal.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; if (modal.open) modal.close(); };
  }, [open]);
  function dismiss() {
    shown.current = true;
    try { sessionStorage.setItem(DISMISSED, '1'); } catch { /* Dismissal still works if storage is unavailable. */ }
    setOpen(false);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    if (fields.get('website')) { setError('Không thể đăng ký lúc này. Vui lòng thử lại.'); return; }
    setBusy(true); setError(''); setVerificationRequired(false);
    const epoch = authEpoch.current;
    try {
      const result = await subscribeCommunity(email, fields.get('consent') === 'on');
      if (epoch !== authEpoch.current) return;
      if ('status' in result) {
        setVerificationRequired(result.status === 'verification_required');
        setError(result.status === 'verification_required' ? 'Vui lòng đăng nhập bằng tài khoản đã xác thực và dùng email của tài khoản để nhận ưu đãi.' : 'Vui lòng đồng ý nhận tin để nhận ưu đãi mới.');
        return;
      }
      setOffer(result);
      try { localStorage.setItem(JOINED, '1'); } catch { /* The offer remains visible without storage. */ }
    } catch (error) { if (epoch === authEpoch.current) setError(error instanceof Error ? error.message : 'Không thể kết nối. Vui lòng thử lại.'); }
    finally { if (epoch === authEpoch.current) setBusy(false); }
  }
  async function copy() {
    if (!offer) return;
    try { await navigator.clipboard.writeText(offer.code); setCopied(true); }
    catch { setError('Bạn có thể chọn và sao chép mã hiển thị bên trên.'); }
  }
  return <dialog ref={dialog} className="community-dialog" aria-labelledby="community-title" aria-describedby="community-description"
    onCancel={event => { event.preventDefault(); dismiss(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
    }}>
    <div className="community-layout">
      <div className="community-visual" aria-hidden="true">
        <img src="/banners/scarlet-navy-lookbook.webp" alt="" loading="lazy" />
        <div><span>THE SCARLET COMMUNITY</span><p>Phong cách riêng.<br />Đặc quyền dành cho bạn.</p></div>
      </div>
      <section className="community-content">
        <button type="button" className="community-close" aria-label="Đóng lời mời cộng đồng" onClick={dismiss} autoFocus><X size={21} strokeWidth={1.5} /></button>
        <BrandLogo href="" />
        {offer ? <>
          <span className="community-eyebrow">CHÀO MỪNG ĐẾN SCARLET ROSE</span>
          <h2 id="community-title">{offer.used ? 'Bạn đã nhận ưu đãi cộng đồng' : 'Chào mừng bạn đến với cộng đồng'}</h2>
          <p id="community-description">{offer.used ? 'Mã ưu đãi của email này đã được sử dụng cho một đơn hàng.' : 'Đăng ký nhận tin thành công. Mã giảm 5% của bạn đã sẵn sàng!'}</p>
          <div className="community-offer" role="status">
            <span>MÃ ƯU ĐÃI CỦA BẠN</span><strong>{offer.code}</strong>
            {!offer.used && <button type="button" onClick={() => void copy()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Đã sao chép' : 'Sao chép mã'}</button>}
          </div>
          {!offer.used && <p className="community-terms">Dùng một lần cho tài khoản đã xác thực đúng email đăng ký. Giảm 5% tiền hàng, không áp dụng phí vận chuyển và không cộng dồn mã khác.</p>}
          {error && <p className="community-error" role="alert">{error}</p>}
          <button type="button" className="community-submit" onClick={dismiss}>Tiếp tục khám phá <ArrowRight size={17} /></button>
        </> : <>
          <span className="community-eyebrow">MỘT LỜI CHÀO, MỘT ĐẶC QUYỀN</span>
          <h2 id="community-title">Hãy tham gia cộng đồng của chúng tôi để được giảm giá <em>5%</em></h2>
          <p id="community-description">Dùng email tài khoản đã xác thực để nhận ưu đãi riêng và những câu chuyện thời trang từ SCARLET ROSE.</p>
          <ul className="community-benefits"><li><Check size={15} /> Ưu đãi chào mừng dành riêng cho bạn</li><li><Check size={15} /> Cập nhật bộ sưu tập và chương trình mới</li></ul>
          <form onSubmit={event => void submit(event)}>
            <label className="community-email-label" htmlFor="community-email">Email nhận tin</label>
            <input id="community-email" name="email" type="email" autoComplete="email" placeholder="Nhập email của bạn" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={busy} />
            <div className="community-honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            <label className="community-consent"><input type="checkbox" name="consent" required disabled={busy} /><span>Tôi đồng ý nhận tin và ưu đãi từ SCARLET ROSE.</span></label>
            {error && <p className="community-error" role="alert">{error}</p>}
            {verificationRequired && <p className="community-terms"><Link href="/customer/login">Đăng nhập tài khoản</Link></p>}
            <button type="submit" className="community-submit" disabled={busy}>{busy ? 'Đang đăng ký…' : 'Đăng ký nhận ưu đãi'}{!busy && <ArrowRight size={17} />}</button>
          </form>
          <p className="community-terms">Mỗi email nhận một mã 5%, dùng một lần với tài khoản đã xác thực cùng email. Không áp dụng phí vận chuyển hoặc cộng dồn mã khác.</p>
        </>}
        <p className="community-privacy">Bạn có thể hủy nhận tin bất cứ lúc nào qua <a href={'mailto:' + STORE_CONTACT.email}>email liên hệ</a>.</p>
      </section>
    </div>
  </dialog>;
}

'use client';

import { Banknote, Check, LockKeyhole, MapPin, ShieldCheck, Tag } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent } from 'react';
import { money } from '../../lib/format';
import type { CartLine as Line } from '../cart/types';
import type { CheckoutQuote as Quote } from './types';

type Props = {
  isCart: boolean;
  cartList: React.JSX.Element;
  uid: string | undefined;
  checkout: (e: FormEvent<HTMLFormElement>) => Promise<void>;
  placing: boolean;
  coupon: string;
  setCoupon: React.Dispatch<React.SetStateAction<string>>;
  quoteBusy: boolean;
  cart: Line[];
  ready: boolean;
  calculate: () => Promise<void>;
  checkoutError: string;
  quote: Quote | null;
  count: number;
  total: number;
};

export function CheckoutPage({
  isCart,
  cartList,
  uid,
  checkout,
  placing,
  coupon,
  setCoupon,
  quoteBusy,
  cart,
  ready,
  calculate,
  checkoutError,
  quote,
  count,
  total
}: Props) {
  const activeStep = isCart ? 0 : 1;

  return ((
    <section className="checkout-page">
      <div className="steps" aria-label="Tiến trình đặt hàng">
        {['Giỏ hàng', 'Đặt hàng', 'Hoàn thành'].map((x, i) => {
          const done = i < activeStep;
          const current = i === activeStep;
          return (
            <div key={x} className={`step-item ${current ? 'current' : ''} ${done ? 'done' : ''}`}>
              <span className="step-num" aria-hidden="true">
                {done ? <Check size={13} strokeWidth={2.4} /> : i + 1}
              </span>
              <span className="step-label">{x}</span>
            </div>
          );
        })}
      </div>

      <div className="checkout-heading">
        <span className="eyebrow">{isCart ? 'SCARLET ROSE BAG' : 'SCARLET ROSE CHECKOUT'}</span>
        <h1>{isCart ? 'GIỎ HÀNG' : 'ĐỊA CHỈ GIAO HÀNG'}</h1>
      </div>

      <div className="checkout-layout">
        <div className="checkout-primary">
          {isCart ? (
            <div className="checkout-card">{cartList}</div>
          ) : !uid ? (
            <div className="empty-state state-card">
              <span className="empty-state-icon" aria-hidden="true">
                <LockKeyhole size={24} strokeWidth={1.5} />
              </span>
              <p className="empty-state-title">Vui lòng đăng nhập để đặt hàng.</p>
              <p className="empty-state-sub">
                Đăng nhập giúp lưu lịch sử đơn hàng, áp dụng mã ưu đãi và theo dõi trạng thái vận chuyển.
              </p>
              <Link className="solid" href="/customer/login">
                Đăng nhập
              </Link>
            </div>
          ) : (
            <form className="checkout-form" onSubmit={checkout}>
              <fieldset disabled={placing}>
                <div className="checkout-card">
                  <div className="checkout-card-head">
                    <MapPin size={16} strokeWidth={1.7} aria-hidden="true" />
                    <h2>Thông tin giao hàng</h2>
                  </div>
                  <div className="checkout-field-row">
                    <label>
                      Họ và tên
                      <input
                        name="recipient"
                        required
                        maxLength={120}
                        autoComplete="name"
                        placeholder="Họ và tên"
                      />
                    </label>
                    <label>
                      Số điện thoại
                      <input
                        name="phone"
                        required
                        type="tel"
                        pattern="[0-9+ ]{9,15}"
                        autoComplete="tel"
                        placeholder="Số điện thoại"
                      />
                    </label>
                  </div>
                  <label>
                    Địa chỉ giao hàng
                    <input
                      name="address"
                      required
                      minLength={5}
                      maxLength={500}
                      autoComplete="street-address"
                      placeholder="Số nhà, đường, phường/xã, tỉnh/thành"
                    />
                  </label>
                  <label>
                    Ghi chú
                    <textarea name="note" maxLength={500} placeholder="Ghi chú giao hàng" />
                  </label>
                </div>

                <div className="checkout-card">
                  <div className="checkout-card-head">
                    <Banknote size={16} strokeWidth={1.7} aria-hidden="true" />
                    <h2>Phương thức thanh toán</h2>
                  </div>
                  <div className="cod-notice">
                    <span className="cod-radio" aria-hidden="true" />
                    <div>
                      <strong>Thanh toán khi nhận hàng (COD).</strong>
                      <small>Thanh toán trực tiếp bằng tiền mặt khi nhận và kiểm tra kiện hàng.</small>
                    </div>
                  </div>
                </div>

                <div className="checkout-card">
                  <div className="checkout-card-head">
                    <Tag size={16} strokeWidth={1.7} aria-hidden="true" />
                    <h2>Mã giảm giá & Xác nhận</h2>
                  </div>
                  <div className="coupon-row">
                    <label>
                      Mã giảm giá
                      <input
                        value={coupon}
                        onChange={(e) => setCoupon(e.target.value)}
                        maxLength={32}
                        placeholder="Nhập mã nếu có"
                      />
                    </label>
                    <button
                      type="button"
                      className="outline"
                      disabled={quoteBusy || !cart.length || !ready}
                      onClick={() => void calculate()}
                    >
                      {quoteBusy ? 'Đang tính…' : 'Tính tổng thanh toán'}
                    </button>
                  </div>
                  <p className={`error ${checkoutError ? 'checkout-error-box' : 'sr-empty-alert'}`} role="alert">
                    {checkoutError}
                  </p>
                  <button
                    className="solid checkout-submit-btn"
                    disabled={!cart.length || !ready || placing || !quote}
                  >
                    {placing ? 'Đang đặt hàng…' : 'Xác nhận đơn hàng'}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </div>

        <aside className="order-summary">
          <h2>Tóm tắt đơn hàng</h2>
          <p>
            <span>Tổng sản phẩm</span>
            <strong>{count}</strong>
          </p>
          <p>
            <span>Tổng tiền hàng</span>
            <strong>{money(quote?.subtotal ?? total)}</strong>
          </p>
          <p>
            <span>Giảm giá</span>
            <strong>{quote ? money(quote.discount) : 'Chưa tính'}</strong>
          </p>
          <p>
            <span>Phí vận chuyển</span>
            <span>{quote ? money(quote.shipping_fee) : 'Chưa tính'}</span>
          </p>
          <p className="total">
            <span>{quote ? 'Tổng thanh toán' : 'Tạm tính'}</span>
            <strong>{money(quote?.total ?? total)}</strong>
          </p>
          {isCart && cart.length > 0 && (
            <Link className="solid" href="/thanhtoan">
              ĐẶT HÀNG
            </Link>
          )}
          <Link className="outline" href={isCart ? '/' : '/giohang'}>
            {isCart ? 'Tiếp tục mua sắm' : 'Quay lại giỏ hàng'}
          </Link>
          <div className="summary-trust-note">
            <ShieldCheck size={14} strokeWidth={1.7} aria-hidden="true" />
            <span>Đóng gói tiêu chuẩn SCARLET ROSE Atelier · Hỗ trợ tận tâm</span>
          </div>
        </aside>
      </div>
    </section>
  ));
}

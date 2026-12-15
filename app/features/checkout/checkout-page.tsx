'use client';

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
  /** A sent order request whose outcome is unknown; only that same request may be resent. */
  unresolved: boolean;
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
  unresolved,
  quote,
  count,
  total
}: Props) {
  return ((
    <section className="checkout-page">
      <div className="steps">
        {['Giỏ hàng', 'Đặt hàng', 'Hoàn thành'].map((x, i) => (
          <span key={x} className={(isCart ? i === 0 : i === 1) ? 'current' : ''}>
            {i + 1}. {x}
          </span>
        ))}
      </div>

      <h1>{isCart ? 'GIỎ HÀNG' : 'ĐỊA CHỈ GIAO HÀNG'}</h1>

      <div className="checkout-layout">
        <div>
          {isCart ? (
            cartList
          ) : !uid ? (
            <div className="empty-state">
              <p>Vui lòng đăng nhập để đặt hàng.</p>
              <Link className="solid" href="/customer/login">
                Đăng nhập
              </Link>
            </div>
          ) : (
            <form className="checkout-form" onSubmit={checkout} noValidate={unresolved}>
              {/* An unresolved request is resent exactly as first sent, so the (possibly remounted, empty) fields are not required. */}
              <fieldset disabled={placing}>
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
                <p className="cod-notice">Thanh toán khi nhận hàng (COD).</p>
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
                <p className="error" role="alert">
                  {checkoutError}
                </p>
                <button
                  className="solid"
                  disabled={!ready || placing || (!unresolved && (!cart.length || !quote))}
                >
                  {placing ? 'Đang đặt hàng…' : unresolved ? 'Gửi lại yêu cầu đặt hàng' : 'Xác nhận đơn hàng'}
                </button>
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
        </aside>
      </div>
    </section>
  ));
}

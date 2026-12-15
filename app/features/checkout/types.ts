import type { AuthoritativeQuote } from '../commerce/pricing-contract';
export type CheckoutQuote = {
  quote_version?: 1;
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
} | AuthoritativeQuote;

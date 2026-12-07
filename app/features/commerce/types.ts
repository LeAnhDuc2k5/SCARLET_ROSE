

export type Coupon = {
  code: string;
  kind: string;
  amount: number;
  min_subtotal: number;
  max_discount: number | null;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};
export type Shipping = {
  shipping_fee: number;
  free_shipping_min: number;
};

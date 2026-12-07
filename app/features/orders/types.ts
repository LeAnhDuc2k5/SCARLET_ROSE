

export type Order = {
  user_id?: string;
  id: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping_fee: number;
  coupon_code: string | null;
  payment_status: string;
  tracking_code: string;
  status: string;
  created_at: string;
  recipient: string;
  phone: string;
  address: string;
  note: string;
  order_items: {
    id: number;
    product_name: string;
    size: string;
    color: string;
    quantity: number;
    unit_price: number;
  }[];
};

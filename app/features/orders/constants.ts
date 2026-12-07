

export const statusLabels: Record<string, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  packing: 'Đang đóng gói',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};
export const transitions: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['packing', 'cancelled'],
  packing: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
};
export const orderFields =
  'id,user_id,total,subtotal,discount,shipping_fee,coupon_code,payment_status,tracking_code,status,created_at,recipient,phone,address,note,order_items(id,product_name,size,color,quantity,unit_price)';

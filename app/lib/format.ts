

export const money = (amount: number) => amount.toLocaleString('vi-VN') + 'đ';

export const localDateTime = (value?: string | null) =>
  value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

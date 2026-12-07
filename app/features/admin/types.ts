

export type Profile = {
  user_id: string;
  full_name: string;
  phone: string;
};
export type StockHistoryEntry = {
  id: number;
  variant_id: number;
  previous_stock: number;
  new_stock: number;
  created_at: string;
};

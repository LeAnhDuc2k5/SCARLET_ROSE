

export type Product = {
  id: number;
  name: string;
  price: number;
  category: string;
  images: string[];
  colors: string[];
  variants?: ProductVariant[];
  made_to_order?: boolean;
  color_names?: Record<string, string>;
  video_urls?: string[];
  sku?: string | null;
  description?: string;
  subcategory_slug?: string | null;
  original_price?: number;
};
export type AdminProduct = Omit<Product, 'original_price'> & {
  active: boolean;
  sale_price?: number | null;
  sale_starts_at?: string | null;
  sale_ends_at?: string | null;
};
export type ProductVariant = {
  id?: number; sku?: string | null; size: string; color: string; stock: number;
  price?: number | null; original_price?: number; sale_price?: number | null;
  sale_starts_at?: string | null; sale_ends_at?: string | null; images?: string[] | null;
};
export type Variant = ProductVariant & {
  id: number;
  product_id: number;
  size: string;
  color: string;
  stock: number;
};

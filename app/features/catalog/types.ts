

export type Product = {
  id: number;
  name: string;
  price: number;
  category: string;
  images: string[];
  colors: string[];
  variants?: Pick<Variant, 'size' | 'color' | 'stock'>[];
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
export type Variant = {
  id: number;
  product_id: number;
  size: string;
  color: string;
  stock: number;
};

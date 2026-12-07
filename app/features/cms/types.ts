

export type Category = {
  slug: string;
  name: string;
  active: boolean;
};
export type Content = {
  id: number;
  kind: 'banner' | 'collection' | 'article';
  slug: string;
  title: string;
  body: string;
  image_url: string;
  position: number;
  active: boolean;
};
export type Settings = {
  id: number;
  brand: string;
  logo_url: string;
  hotline: string;
  about: string;
};
export type CMS = {
  categories: Category[];
  content: Content[];
  settings: Settings;
};

import type { Product } from './types';

export const normalizeSearch = (value: string) => value
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .trim();

type ProductFilters = {
  path: string;
  favorites: number[];
  query: string;
  kind: string;
  kindNames: Record<string, string>;
  shadeColor: string;
  filter: string;
  sort: string;
};

export function selectProducts(products: Product[], filters: ProductFilters) {
  const { path, favorites, query, kind, kindNames, shadeColor, filter, sort } = filters;
  let listing = products.filter(product => path === '/yeuthich'
    ? favorites.includes(product.id)
    : path === '/timkiem'
      ? normalizeSearch(product.name).includes(normalizeSearch(query))
      : product.category === 'Nữ');

  if (path.endsWith('/sale')) {
    listing = listing.filter(product => product.original_price !== undefined && product.price < product.original_price);
  }
  const categorySlug = path.split('/')[3];
  if (path.startsWith('/danh-muc/nu/') && !['new', 'sale'].includes(categorySlug) && !kindNames[categorySlug]) {
    listing = [];
  }
  if (kind) {
    listing = listing.filter(product => product.subcategory_slug
      ? kindNames[product.subcategory_slug] === kind || (kind === 'Áo' && product.subcategory_slug.startsWith('ao'))
      : product.name.toLowerCase().startsWith(kind.toLowerCase()));
  }
  if (shadeColor) listing = listing.filter(product => product.colors.includes(shadeColor));
  if (filter) listing = listing.filter(product => product.price <= Number(filter));
  if (sort) listing = [...listing].sort((first, second) => sort === 'asc' ? first.price - second.price : second.price - first.price);
  return listing;
}

// Banner assets supplied by SCARLET ROSE, served from this application.
export const promo = '/banners/scarlet-christmas.webp';

export const banners = [
  '/banners/scarlet-luxury-fashion.webp',
  '/banners/scarlet-bespoke-exclusive.webp',
  promo,
];

export const editorialImages = [
  '/banners/scarlet-navy-lookbook.webp',
  '/banners/scarlet-street-style.webp',
  '/banners/scarlet-red-architecture.webp',
];

export function heroBanners(custom: string[] = []) {
  return Array.from(new Set([...(custom.length ? custom : banners), promo]));
}

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { appendCartLine } from '../cart/cart-utils';
import { useCart } from '../cart/use-cart';
import { cartStockError } from '../catalog/stock';
import { selectProducts } from '../catalog/selectors';
import { type Product } from '../catalog/types';
import { useCheckout } from '../checkout/use-checkout';
import { banners as fallbackBanners } from '../cms/media';
import type { CMS } from '../cms/types';

export function useStorefront(products: Product[], cms: CMS) {
  const cartState = useCart(products);
  const { cart, ready, favorites, scope, currentScope, changeCart } = cartState;
  const checkoutState = useCheckout(cartState, products);
  const customBanners = cms.content.filter((c) => c.kind === 'banner');
  const banners = customBanners.length ? customBanners.map((c) => c.image_url) : fallbackBanners;
  const kindNames = Object.fromEntries(cms.categories.map((c) => [c.slug, c.name]));
  const path = usePathname();
  const router = useRouter();
  const [slide, setSlide] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('');
  const [shadeColor, setShadeColor] = useState('');
  const [sizeGuide, setSizeGuide] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const i = setInterval(() => setSlide((s) => (s + 1) % banners.length), 6000);
    return () => clearInterval(i);
  }, [paused, banners.length]);
  useEffect(() => {
    setSize('');
    setColor('');
    setQuantity(1);
    setMobile(false);
    setError('');
    setFilter('');
    setSort('');
    setShadeColor('');
    setActiveImage(0);
    setSizeGuide(false);
    setFilterOpen(false);
    setZoom(false);
    setKind(kindNames[path.split('/')[3]] || '');
    if (path === '/timkiem') {
      setQuery(new URLSearchParams(window.location.search).get('q') || '');
    }
  }, [path]);
  useEffect(() => {
    setHydrated(true);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawer(false);
        setQuickProduct(null);
        setSizeGuide(false);
        setMobile(false);
        setZoom(false);
        setFilterOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  useEffect(() => {
    const lockFilter = filterOpen && window.innerWidth <= 900;
    if (!(drawer || quickProduct || sizeGuide || zoom || lockFilter)) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawer, quickProduct, sizeGuide, zoom, filterOpen]);
  function addToCart(product: Product, selectedSize: string, selectedColor: string, quantity = 1) {
    if (!ready || scope !== currentScope) {
      setError('Đang tải giỏ hàng');
      return;
    }
    if (!selectedSize) {
      setError('Vui lòng chọn kích cỡ');
      return;
    }
    const matches = (line: typeof cart[number]) => line.id === product.id && line.size === selectedSize && line.color === selectedColor;
    const pending = { id: product.id, size: selectedSize, color: selectedColor, qty: quantity };
    const stockError = cartStockError([...cart.filter(matches), pending], [product]);
    if (stockError) { setError(stockError); return; }
    changeCart(previous => {
      const next = appendCartLine(previous, product.id, selectedSize, selectedColor, quantity);
      return cartStockError(next.filter(matches), [product]) ? previous : next;
    });
    setQuickProduct(null);
    setError('');
    setDrawer(true);
  }
  function openQuickAdd(p: Product) {
    setQuickProduct(p);
    setSize('');
    setColor(p.colors[0]);
    setError('');
  }
  const product = products.find((p) => path === `/sanpham/${p.id}`);
  const isHome = path === '/';
  const isCart = path === '/giohang' || path === '/thanhtoan/giohang';
  const isCheckout = path === '/thanhtoan';
  const isFav = path === '/yeuthich';
  const isSearch = path === '/timkiem';
  const listing = selectProducts(products, { path, favorites, query, kind, kindNames, shadeColor, filter, sort });
  return {
    ...cartState,
    ...checkoutState,
    customBanners,
    banners,
    kindNames,
    path,
    router,
    slide,
    setSlide,
    drawer,
    setDrawer,
    mobile,
    setMobile,
    query,
    setQuery,
    filter,
    setFilter,
    sort,
    setSort,
    size,
    setSize,
    color,
    setColor,
    quantity,
    setQuantity,
    quickProduct,
    setQuickProduct,
    error,
    setError,
    kind,
    setKind,
    shadeColor,
    setShadeColor,
    sizeGuide,
    setSizeGuide,
    activeImage,
    setActiveImage,
    filterOpen,
    setFilterOpen,
    zoom,
    setZoom,
    paused,
    setPaused,
    hydrated,
    setHydrated,
    addToCart,
    openQuickAdd,
    product,
    isHome,
    isCart,
    isCheckout,
    isFav,
    isSearch,
    listing
  };
}

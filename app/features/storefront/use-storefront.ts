'use client';
import { selectedVariant, variantProduct, variantUrl } from '../catalog/variants';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { appendCartLine } from '../cart/cart-utils';
import { useCart } from '../cart/use-cart';
import { cartStockError } from '../catalog/stock';
import { selectProducts } from '../catalog/selectors';
import { type Product } from '../catalog/types';
import { useCheckout } from '../checkout/use-checkout';
import { heroBanners } from '../cms/media';
import type { CMS } from '../cms/types';

export function useStorefront(products: Product[], cms: CMS) {
  const cartState = useCart(products);
  const { cart, ready, favorites, scope, currentScope, changeCart } = cartState;
  const checkoutState = useCheckout(cartState, products);
  const customBanners = cms.content.filter((c) => c.kind === 'banner');
  const banners = heroBanners(customBanners.map((c) => c.image_url));
  const kindNames = Object.fromEntries(cms.categories.map((c) => [c.slug, c.name]));
  const path = usePathname();
  const router = useRouter();
  const queryString = useSearchParams().toString();
  const selectionQuery = Object.fromEntries(new URLSearchParams(queryString));
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState('');
  const baseProduct = products.find(p => path === '/sanpham/' + p.id);
  const initialVariant = selectedVariant(baseProduct, selectionQuery);
  const [size, setSizeState] = useState(initialVariant?.size || '');
  const [color, setColorState] = useState(initialVariant?.color || (baseProduct?.colors.includes(selectionQuery.color) ? selectionQuery.color : ''));
  function writeSelection(nextSize: string, nextColor: string) {
    if (!baseProduct || quickProduct) return;
    const selectedColor = nextColor || baseProduct.colors[0];
    const v = baseProduct.variants?.find(v => v.size === nextSize && v.color === selectedColor);
    const target = v ? variantUrl(baseProduct, v) : path + (selectedColor ? '?' + new URLSearchParams({ color: selectedColor }) : '');
    window.history.replaceState(window.history.state, '', target);
  }
  const setSize: React.Dispatch<React.SetStateAction<string>> = value => {
    const next = typeof value === 'function' ? value(size) : value;
    setSizeState(next); setActiveImage(0); writeSelection(next, color);
  };
  const setColor: React.Dispatch<React.SetStateAction<string>> = value => {
    const next = typeof value === 'function' ? value(color) : value;
    setColorState(next); setSizeState(''); setActiveImage(0); writeSelection('', next);
  };
  const [quantity, setQuantity] = useState(1);
  const [quickProduct, setQuickProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('');
  const [shadeColor, setShadeColor] = useState('');
  const [sizeGuide, setSizeGuide] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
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
    setSizeState('');
    setColorState(p.colors[0]);
    setError('');
  }
  useEffect(() => {
    if (quickProduct) return;
    const query = Object.fromEntries(new URLSearchParams(queryString));
    const v = selectedVariant(baseProduct, query);
    setSizeState(v?.size || '');
    setColorState(v?.color || (baseProduct?.colors.includes(query.color) ? query.color : ''));
    setActiveImage(0); setQuantity(1);
  }, [baseProduct, queryString, quickProduct]);
  const product = baseProduct ? variantProduct(baseProduct, size, color || baseProduct.colors[0]) : undefined;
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

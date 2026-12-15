'use client';

import { PolicyPage } from '../policies/policy-page';
import { SHIPPING_PATH, RETURNS_PATH } from '../policies/policies';
import Account from '../account/account';
import { PRODUCT_SIZES as sizes } from '../catalog/constants';
import { ProductDetail } from '../catalog/product-detail';
import { ProductListing } from '../catalog/product-listing';
import { type Product } from '../catalog/types';
import { CheckoutPage } from '../checkout/checkout-page';
import { Editorial } from '../cms/editorial';
import type { CMS } from '../cms/types';
import CustomerOrders from '../orders/customer-orders';
import { HomePage } from './home-page';
import { isLegalPath } from '../legal/pages';
import { LegalPage } from '../legal/legal-page';
import { useStorefront } from './use-storefront';

type Props = { products: Product[]; cms: CMS; state: ReturnType<typeof useStorefront>; cartList: React.JSX.Element; renderCard: (product: Product) => React.JSX.Element };
export function StoreContent({ products, cms, state, cartList, renderCard }: Props) {
  const {
    cart,
    ready,
    favorites,
    session,
    authReady,
    uid,
    cartReady,
    count,
    total,
    toggleFavorite,
    coupon,
    setCoupon,
    quote,
    quoteBusy,
    placing,
    checkoutError,
    unresolved,
    calculate,
    checkout,
    banners,
    path,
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
    error,
    kind,
    setKind,
    shadeColor,
    setShadeColor,
    setSizeGuide,
    activeImage,
    setActiveImage,
    filterOpen,
    setFilterOpen,
    setZoom,
    hydrated,
    addToCart,
    product,
    isHome,
    isCart,
    isCheckout,
    isFav,
    isSearch,
    listing
  } = state;
  const availableColors = Array.from(
    new Set(products.filter((item) => item.category === 'Nữ').flatMap((item) => item.colors))
  );
  if (isHome) return (<HomePage banners={banners} products={products} renderCard={renderCard} />);

  if (path === SHIPPING_PATH || path === RETURNS_PATH) return <PolicyPage path={path} cms={cms} />;
  if (isLegalPath(path)) return <LegalPage path={path} cms={cms} />;

  if (product) return (<ProductDetail
    product={product}
    activeImage={activeImage}
    setActiveImage={setActiveImage}
    hydrated={hydrated}
    setZoom={setZoom}
    color={color}
    setColor={setColor}
    sizes={sizes}
    size={size}
    setSize={setSize}
    setSizeGuide={setSizeGuide}
    setQuantity={setQuantity}
    quantity={quantity}
    error={error}
    cartReady={cartReady}
    addToCart={addToCart}
    toggleFavorite={toggleFavorite}
    favorites={favorites}
    products={products}
    renderCard={renderCard}
  />);

  if (isCart || isCheckout) return (<CheckoutPage
    isCart={isCart}
    cartList={cartList}
    uid={uid}
    checkout={checkout}
    placing={placing}
    coupon={coupon}
    setCoupon={setCoupon}
    quoteBusy={quoteBusy}
    cart={cart}
    ready={ready}
    calculate={calculate}
    checkoutError={checkoutError}
    unresolved={unresolved}
    quote={quote}
    count={count}
    total={total}
  />);

  if (path.startsWith('/donhang/') ||
    path === '/page/order_find' ||
    path === '/customer/orders') return ((
      <CustomerOrders key={uid || 'guest'} uid={uid} path={path} ready={authReady} />
    ));

  if (path.startsWith('/customer')) return ((
    <Account path={path} session={session} ready={authReady} />
  ));

  if (path.startsWith('/about') ||
    path.startsWith('/lifestyle') ||
    path.startsWith('/lookbook') ||
    path === '/lien-he') return ((
      <Editorial path={path} cms={cms} />
    ));

  if (!isFav && !isSearch && !/^\/danh-muc\/nu(?:\/|$)/.test(path)) return ((
    <Editorial path={path} cms={cms} />
  ));

  return ((
    <ProductListing
      setFilterOpen={setFilterOpen}
      filterOpen={filterOpen}
      cms={cms}
      path={path}
      availableColors={availableColors}
      kind={kind}
      setKind={setKind}
      shadeColor={shadeColor}
      setShadeColor={setShadeColor}
      filter={filter}
      setFilter={setFilter}
      setSort={setSort}
      isFav={isFav}
      isSearch={isSearch}
      sort={sort}
      listing={listing}
      renderCard={renderCard}
    />
  ));
}

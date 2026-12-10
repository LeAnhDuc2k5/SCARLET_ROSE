'use client';

import { useEffect, useState } from 'react';
import { CommunityPopup } from '../community/community-popup';
import { StoreFooter } from '../../components/store-footer';
import { StoreHeader } from '../../components/store-header';
import { CartDrawer } from '../cart/cart-drawer';
import { CartLines } from '../cart/cart-lines';
import { PRODUCT_SIZES as sizes } from '../catalog/constants';
import { ProductCard } from '../catalog/product-card';
import { ProductLightbox } from '../catalog/product-lightbox';
import { QuickAdd } from '../catalog/quick-add';
import { SizeGuide } from '../catalog/size-guide';
import { variantProduct } from '../catalog/variants';
import { type Product } from '../catalog/types';
import type { CMS } from '../cms/types';
import { StoreAccess } from './store-access';
import { StoreContent } from './store-content';
import { useStorefront } from './use-storefront';

export default function Store({ products, cms }: { products: Product[]; cms: CMS }) {
  const state = useStorefront(products, cms);
  const [communityOpen, setCommunityOpen] = useState(false);
  useEffect(() => { setCommunityOpen(false); }, [state.path]);
  const {
    cart,
    favorites,
    session,
    syncError,
    cartReady,
    changeCart,
    count,
    total,
    toggleFavorite,
    router,
    drawer,
    setDrawer,
    mobile,
    setMobile,
    query,
    setQuery,
    size,
    setSize,
    color,
    setColor,
    quickProduct,
    setQuickProduct,
    error,
    sizeGuide,
    setSizeGuide,
    activeImage,
    setActiveImage,
    zoom,
    setZoom,
    addToCart,
    openQuickAdd,
    product
  } = state;

  function renderCard(p: Product) {
    return (
      <ProductCard
        key={p.id}
        product={p}
        isFavorite={favorites.includes(p.id)}
        onToggleFavorite={toggleFavorite}
        onQuickAdd={openQuickAdd}
      />
    );
  }

  const cartList = (
    <CartLines cartReady={cartReady} cart={cart} setDrawer={setDrawer} products={products} changeCart={changeCart} total={total} />
  );

  return (
    <StoreAccess session={session} path={state.path}>
      <StoreHeader
        cms={cms}
        query={query}
        onQueryChange={setQuery}
        onSearchSubmit={(q) => router.push('/timkiem?q=' + encodeURIComponent(q))}
        cartCount={count}
        isSignedIn={Boolean(session)}
        mobileOpen={mobile}
        onMobileToggle={() => setMobile(!mobile)}
        onOpenCart={() => setDrawer(true)}
      />

      <main className="store-main">
        {syncError && (
          <p role="alert" className="error" style={{ marginBottom: 16 }}>
            {syncError}
          </p>
        )}

        {<StoreContent products={products} cms={cms} state={state} cartList={cartList} renderCard={renderCard} />}
      </main>

      {zoom && product && (
        <ProductLightbox setZoom={setZoom} product={product} activeImage={activeImage} setActiveImage={setActiveImage} />
      )}

      <StoreFooter cms={cms} onOpenCommunity={() => setCommunityOpen(true)} />
      <CommunityPopup open={communityOpen} setOpen={setCommunityOpen} eligible={state.isHome}
        blocked={Boolean(drawer || mobile || quickProduct || sizeGuide || zoom || state.filterOpen)} />

      {sizeGuide && (
        <SizeGuide setSizeGuide={setSizeGuide} sizes={sizes} />
      )}

      {drawer && (
        <CartDrawer setDrawer={setDrawer} count={count} cartList={cartList} />
      )}

      {quickProduct && (
        <QuickAdd
          setQuickProduct={setQuickProduct}
          quickProduct={variantProduct(quickProduct, size, color)}
          color={color}
          setColor={setColor}
          sizes={sizes}
          size={size}
          setSize={setSize}
          error={error}
          cartReady={cartReady}
          addToCart={addToCart}
        />
      )}
    </StoreAccess>
  );
}

"use client";
import { useState } from "react";
import { CartProvider } from "@/features/cart/components/cart-provider";
import type { Category, Product } from "@/features/catalog/model/product";
import { Header } from "./header";
import { Hero } from "./hero";
import { ProductSection } from "./product-section";
import { Editorial } from "./editorial";
import { Footer, type InfoKey } from "./footer";
import {
  QuickView,
  SearchDialog,
  CartDialog,
  InfoDialog,
  AccountDialog,
} from "./shop-dialogs";
function HomeContent() {
  const [category, setCategory] = useState<Category>("all");
  const [product, setProduct] = useState<Product | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [info, setInfo] = useState<InfoKey | null>(null);
  const openProduct = (product: Product) => {
    setSearchOpen(false);
    setProduct(product);
  };
  return (
    <>
      <a className="skip-link" href="#main-content">
        Đến nội dung chính
      </a>
      <Header
        onSearch={() => setSearchOpen(true)}
        onCart={() => setCartOpen(true)}
        onAccount={() => setAccountOpen(true)}
        onCategory={setCategory}
      />
      <main id="main-content">
        <Hero />
        <div className="brand-strip">
          <span>THỜI TRANG NỮ ĐƯƠNG ĐẠI</span>
          <span className="brand-strip__diamond" />
          <span>THIẾT KẾ CHO CHẤT RIÊNG CỦA BẠN</span>
          <span className="brand-strip__diamond" />
          <span>SCARLET ROSE</span>
        </div>
        <ProductSection
          category={category}
          onCategory={setCategory}
          onQuickView={openProduct}
        />
        <Editorial onCategory={setCategory} />
        <ProductSection
          category="all"
          onCategory={setCategory}
          onQuickView={openProduct}
          bestsellers
        />
      </main>
      <Footer onInfo={setInfo} />
      {product && (
        <QuickView
          key={product.id}
          product={product}
          onClose={() => setProduct(null)}
          onAdded={() => {
            setProduct(null);
            setCartOpen(true);
          }}
        />
      )}
      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onProduct={openProduct}
      />
      <CartDialog open={cartOpen} onClose={() => setCartOpen(false)} />
      <InfoDialog info={info} onClose={() => setInfo(null)} />
      <AccountDialog open={accountOpen} onClose={() => setAccountOpen(false)} />
    </>
  );
}
export function Storefront() {
  return (
    <CartProvider>
      <HomeContent />
    </CartProvider>
  );
}

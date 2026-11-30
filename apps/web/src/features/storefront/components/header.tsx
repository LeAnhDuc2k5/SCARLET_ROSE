"use client";
import { Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { useState } from "react";
import type { Category } from "@/features/catalog/model/product";
import { useCart } from "@/features/cart/components/cart-provider";
import { Dialog } from "@/components/ui/dialog";
interface HeaderProps {
  onSearch: () => void;
  onCart: () => void;
  onAccount: () => void;
  onCategory: (value: Category) => void;
}
const links: { label: string; category: Category }[] = [
  { label: "Hàng mới", category: "all" },
  { label: "Đầm", category: "dresses" },
  { label: "Áo", category: "tops" },
  { label: "Quần", category: "trousers" },
];
export function Header({
  onSearch,
  onCart,
  onAccount,
  onCategory,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { count } = useCart();
  const choose = (category: Category) => {
    onCategory(category);
    setMenuOpen(false);
  };
  return (
    <>
      <div className="announcement">
        <span>Một góc nhìn mới. Một dấu ấn riêng.</span>
        <a href="#collection">Khám phá The New Edit</a>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Mở menu"
          >
            <Menu size={23} />
          </button>
          <nav className="desktop-nav" aria-label="Danh mục chính">
            {links.map((link) => (
              <a
                key={link.label}
                href="#new-in"
                onClick={() => choose(link.category)}
              >
                {link.label}
              </a>
            ))}
          </nav>
          <a
            className="brand-link"
            href="#"
            aria-label="SCARLET ROSE trang chủ"
          >
            <img
              src="/brand/scarlet-rose.svg"
              alt="SCARLET ROSE"
              width="238"
              height="66"
            />
          </a>
          <div className="header-actions">
            <button
              className="icon-button"
              aria-label="Tìm kiếm sản phẩm"
              onClick={onSearch}
            >
              <Search size={21} />
            </button>
            <button
              className="icon-button account-button"
              aria-label="Tài khoản"
              onClick={onAccount}
            >
              <UserRound size={21} />
            </button>
            <button
              className="icon-button cart-button"
              aria-label={"Giỏ hàng, " + count + " sản phẩm"}
              onClick={onCart}
            >
              <ShoppingBag size={21} />
              {count > 0 && <span className="cart-count">{count}</span>}
            </button>
          </div>
        </div>
      </header>
      <Dialog
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Menu"
        className="dialog--mobile-menu"
      >
        <p className="eyebrow">SCARLET ROSE</p>
        <h2 className="dialog-title">Khám phá</h2>
        <nav className="mobile-nav" aria-label="Danh mục điện thoại">
          {links.map((link) => (
            <a
              key={link.label}
              href="#new-in"
              onClick={() => choose(link.category)}
            >
              {link.label}
            </a>
          ))}
          <a href="#collection" onClick={() => setMenuOpen(false)}>
            Bộ sưu tập
          </a>
          <a href="#our-story" onClick={() => setMenuOpen(false)}>
            Về SCARLET ROSE
          </a>
        </nav>
      </Dialog>
    </>
  );
}

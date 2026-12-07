'use client';

import { Headphones, Heart, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import type { CMS } from '../features/cms/types';
import { BrandLogo } from './brand-logo';

type StoreHeaderProps = {
  cms: CMS;
  query: string;
  onQueryChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  cartCount: number;
  isSignedIn: boolean;
  mobileOpen: boolean;
  onMobileToggle: () => void;
  onOpenCart: () => void;
};

const navItems = [
  { label: 'SẢN PHẨM', href: '/danh-muc/nu', hasMega: true },
  { label: 'BỘ SƯU TẬP', href: '/lookbook', hasMega: false },
  { label: 'LIFESTYLE', href: '/lifestyle', hasMega: false },
  { label: 'VỀ CHÚNG TÔI', href: '/about', hasMega: false },
];

export function StoreHeader({
  cms,
  query,
  onQueryChange,
  onSearchSubmit,
  cartCount,
  isSignedIn,
  mobileOpen,
  onMobileToggle,
  onOpenCart,
}: StoreHeaderProps) {
  const [mobileGroup, setMobileGroup] = useState(-1);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSearchSubmit(query.trim());
  }

  return (
    <>
      <div className="announcement-bar">
        <span>SCARLET ROSE</span>
        <span className="announcement-sep" aria-hidden="true">·</span>
        <span>BESPOKE · MADE JUST FOR YOU</span>
        {cms.settings.hotline && (
          <>
            <span className="announcement-sep" aria-hidden="true">·</span>
            <span>HOTLINE: {cms.settings.hotline}</span>
          </>
        )}
      </div>

      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="icon mobile-toggle"
            onClick={onMobileToggle}
            aria-label="Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} strokeWidth={1.6} /> : <Menu size={20} strokeWidth={1.6} />}
          </button>

          <nav className={`header-nav ${mobileOpen ? 'open' : ''}`} aria-label="Điều hướng chính">
            {navItems.map((item, i) => (
              <div className="navitem" key={item.label}>
                <Link href={item.href}>{item.label}</Link>
                {item.hasMega && (
                  <button
                    type="button"
                    className="mobile-expand"
                    aria-label={`Mở danh mục ${item.label}`}
                    onClick={() => setMobileGroup(mobileGroup === i ? -1 : i)}
                  >
                    {mobileGroup === i ? '−' : '+'}
                  </button>
                )}
                {item.hasMega && (
                  <div className={`mega ${mobileGroup === i ? 'expanded' : ''}`}>
                    <div className="mega-col">
                      <span className="mega-heading">NỔI BẬT</span>
                      <Link href="/danh-muc/nu">Tất cả sản phẩm</Link>
                      <Link href="/danh-muc/nu/new">New Arrival</Link>
                      <Link href="/danh-muc/nu/sale">Ưu đãi đặc biệt</Link>
                    </div>
                    <div className="mega-col">
                      <span className="mega-heading">DANH MỤC</span>
                      <div className="mega-links-grid">
                        {cms.categories.map((c) => (
                          <Link key={c.slug} href={`/danh-muc/nu/${c.slug}`}>
                            {c.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                    <div className="mega-feature">
                      <div>
                        <span className="eyebrow">ATELIER EDIT</span>
                        <strong>SCARLET roSE</strong>
                        <p>Thiết kế nữ thanh lịch, cắt may chuẩn phom dáng đương đại.</p>
                      </div>
                      <Link className="outline" href="/lookbook">
                        Xem Lookbook
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>

          <BrandLogo brand={cms.settings.brand} logoUrl={cms.settings.logo_url} />

          <div className="actions">
            <form className="header-search" onSubmit={handleSubmit} role="search">
              <Search size={16} strokeWidth={1.6} />
              <input
                aria-label="Tìm kiếm"
                placeholder="TÌM KIẾM SẢN PHẨM"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
              />
            </form>

            <Link className="icon desktop-only" href="/about" aria-label="Hỗ trợ">
              <Headphones size={19} strokeWidth={1.6} />
            </Link>

            <Link
              className="icon"
              href={isSignedIn ? '/customer/account' : '/customer/login'}
              aria-label="Tài khoản"
            >
              <UserRound size={19} strokeWidth={1.6} />
            </Link>

            <Link className="icon" href="/yeuthich" aria-label="Yêu thích">
              <Heart size={19} strokeWidth={1.6} />
            </Link>

            <button
              type="button"
              className="icon cart-icon"
              onClick={onOpenCart}
              aria-label="Giỏ hàng"
            >
              <ShoppingBag size={19} strokeWidth={1.6} />
              <b>{cartCount}</b>
            </button>
          </div>
        </div>

        <form className="mobile-search-bar" onSubmit={handleSubmit} role="search">
          <Search size={16} strokeWidth={1.6} />
          <input
            aria-label="Tìm kiếm trên di động"
            placeholder="Tìm kiếm thiết kế..."
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </form>
      </header>
    </>
  );
}

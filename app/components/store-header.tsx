'use client';

import { Headphones, Heart, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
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
  { label: 'SẢN PHẨM', href: '/danh-muc/nu', hasMega: true, match: (p: string) => p.startsWith('/danh-muc') || p.startsWith('/sanpham') },
  { label: 'BỘ SƯU TẬP', href: '/lookbook', hasMega: false, match: (p: string) => p.startsWith('/lookbook') },
  { label: 'LIFESTYLE', href: '/lifestyle', hasMega: false, match: (p: string) => p.startsWith('/lifestyle') },
  { label: 'VỀ CHÚNG TÔI', href: '/about', hasMega: false, match: (p: string) => p === '/about' || p.startsWith('/about/') || p === '/lien-he' },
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const pathname = usePathname();
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMobileSearchOpen(pathname === '/timkiem');
  }, [pathname]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSearchSubmit(query.trim());
  }

  function handleMobileSearchToggle() {
    const next = !mobileSearchOpen;
    if (next && mobileOpen) onMobileToggle();
    setMobileSearchOpen(next);
    if (next) {
      requestAnimationFrame(() => mobileInputRef.current?.focus());
    }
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
          <div className="mobile-left">
            <button
              type="button"
              className="icon mobile-toggle"
              onClick={() => {
                if (!mobileOpen && mobileSearchOpen) setMobileSearchOpen(false);
                onMobileToggle();
              }}
              aria-label="Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} strokeWidth={1.6} /> : <Menu size={20} strokeWidth={1.6} />}
            </button>

            <button
              type="button"
              className={`icon mobile-search-toggle ${mobileSearchOpen ? 'active' : ''}`}
              onClick={handleMobileSearchToggle}
              aria-label="Tìm kiếm"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X size={19} strokeWidth={1.6} /> : <Search size={19} strokeWidth={1.6} />}
            </button>
          </div>

          <nav className={`header-nav ${mobileOpen ? 'open' : ''}`} aria-label="Điều hướng chính">
            {navItems.map((item, i) => {
              const isActive = item.match(pathname);
              return (
                <div className={`navitem ${isActive ? 'is-active' : ''}`} key={item.label}>
                  <Link href={item.href} aria-current={isActive ? 'page' : undefined}>
                    {item.label}
                  </Link>
                  {item.hasMega && (
                    <button
                      type="button"
                      className="mobile-expand"
                      aria-label={`Mở danh mục ${item.label}`}
                      aria-expanded={mobileGroup === i}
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
              );
            })}
          </nav>

          <BrandLogo brand={cms.settings.brand} logoUrl={cms.settings.logo_url} />

          <div className="actions">
            <form className="header-search" onSubmit={handleSubmit} role="search">
              <Search size={15} strokeWidth={1.6} aria-hidden="true" />
              <input
                aria-label="Tìm kiếm"
                placeholder="TÌM KIẾM SẢN PHẨM"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="header-search-clear"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => onQueryChange('')}
                >
                  <X size={13} strokeWidth={1.8} />
                </button>
              )}
            </form>

            <Link
              className={`icon desktop-only ${pathname === '/about' || pathname === '/lien-he' ? 'is-active' : ''}`}
              href="/about"
              aria-label="Hỗ trợ"
            >
              <Headphones size={19} strokeWidth={1.6} aria-hidden="true" />
            </Link>

            <Link
              className={`icon ${pathname.startsWith('/customer') ? 'is-active' : ''}`}
              href={isSignedIn ? '/customer/account' : '/customer/login'}
              aria-label="Tài khoản"
            >
              <UserRound size={19} strokeWidth={1.6} aria-hidden="true" />
            </Link>

            <Link
              className={`icon ${pathname === '/yeuthich' ? 'is-active' : ''}`}
              href="/yeuthich"
              aria-label="Yêu thích"
            >
              <Heart size={19} strokeWidth={1.6} aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="icon cart-icon"
              onClick={onOpenCart}
              aria-label="Giỏ hàng"
            >
              <ShoppingBag size={19} strokeWidth={1.6} aria-hidden="true" />
              <b data-empty={cartCount === 0 ? 'true' : undefined}>{cartCount}</b>
            </button>
          </div>
        </div>

        <form
          className={`mobile-search-bar ${mobileSearchOpen ? 'open' : ''}`}
          onSubmit={handleSubmit}
          role="search"
        >
          <div className="mobile-search-field">
            <Search size={16} strokeWidth={1.6} aria-hidden="true" />
            <input
              ref={mobileInputRef}
              aria-label="Tìm kiếm trên di động"
              placeholder="Tìm kiếm thiết kế..."
              enterKeyHint="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="mobile-search-clear"
                aria-label="Xóa từ khóa"
                onClick={() => {
                  onQueryChange('');
                  mobileInputRef.current?.focus();
                }}
              >
                <X size={15} strokeWidth={1.7} />
              </button>
            )}
            {query.trim() && (
              <button type="submit" className="mobile-search-submit">
                Tìm
              </button>
            )}
          </div>
        </form>
      </header>
    </>
  );
}

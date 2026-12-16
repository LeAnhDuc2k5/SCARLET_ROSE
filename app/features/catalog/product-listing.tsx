'use client';

import { ArrowUpDown, ChevronDown, Heart, SearchX, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import type { CMS } from '../cms/types';
import { colorName } from './colors';
import { type Product } from './types';

const PRICE_OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: '1000000', label: 'Dưới 1.000.000đ' },
  { value: '2000000', label: 'Dưới 2.000.000đ' },
];

const PRICE_LABELS = Object.fromEntries(PRICE_OPTIONS.map((item) => [item.value, item.label]));
const FALLBACK_COLORS = ['#332e2c', '#e5d9c6', '#9e283a'];

type Props = {
  setFilterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  filterOpen: boolean;
  cms: CMS;
  path: string;
  availableColors: string[];
  kind: string;
  setKind: React.Dispatch<React.SetStateAction<string>>;
  shadeColor: string;
  setShadeColor: React.Dispatch<React.SetStateAction<string>>;
  filter: string;
  setFilter: React.Dispatch<React.SetStateAction<string>>;
  setSort: React.Dispatch<React.SetStateAction<string>>;
  isFav: boolean;
  isSearch: boolean;
  sort: string;
  listing: Product[];
  renderCard: (p: Product) => React.JSX.Element;
};

export function ProductListing({
  setFilterOpen,
  filterOpen,
  cms,
  path,
  availableColors,
  kind,
  setKind,
  shadeColor,
  setShadeColor,
  filter,
  setFilter,
  setSort,
  isFav,
  isSearch,
  sort,
  listing,
  renderCard
}: Props) {
  const colorChoices = availableColors.length ? availableColors : FALLBACK_COLORS;
  const categories = ['', ...cms.categories.map((c) => c.name)];
  const activeFilters = [
    kind && { key: 'kind', label: kind, clear: () => setKind('') },
    shadeColor && { key: 'color', label: colorName(shadeColor), clear: () => setShadeColor('') },
    filter && { key: 'price', label: PRICE_LABELS[filter] || filter, clear: () => setFilter('') },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const hasAnyActive = activeFilters.length > 0 || Boolean(sort);
  const pageTitle = isFav
    ? 'Sản phẩm yêu thích'
    : isSearch
      ? 'Kết quả tìm kiếm'
      : kind
        ? kind
        : path === '/danh-muc/nu/new'
          ? 'New Arrival'
          : path === '/danh-muc/nu/sale'
            ? 'Ưu đãi đặc biệt'
            : 'Tất cả sản phẩm';

  function clearAllFilters() {
    setFilter('');
    setSort('');
    setKind('');
    setShadeColor('');
  }

  return (<>
    <div className="listing">
      {filterOpen && (
        <div
          className="filter-backdrop"
          aria-hidden="true"
          onClick={() => setFilterOpen(false)}
        />
      )}

      <aside className={filterOpen ? 'filter-open' : ''}>
        <div className="filter-panel-head">
          <div className="filter-panel-title">
            <SlidersHorizontal size={14} strokeWidth={1.8} aria-hidden="true" />
            <h3>Bộ lọc</h3>
          </div>
          {hasAnyActive && (
            <button
              type="button"
              className="filter-reset-link"
              onClick={clearAllFilters}
            >
              Đặt lại
            </button>
          )}
          <button
            type="button"
            className="icon filter-close"
            aria-label="Đóng bộ lọc"
            onClick={() => setFilterOpen(false)}
          >
            <X size={18} strokeWidth={1.7} />
          </button>
        </div>

        <div className="filter-group">
          <div className="filter-group-head">
            <span>Loại sản phẩm</span>
            {kind && <span className="filter-group-value">{kind}</span>}
          </div>
          <div className="filter-chips" role="group" aria-label="Loại sản phẩm">
            {categories.map((k) => (
              <button
                type="button"
                key={k || 'all'}
                aria-pressed={kind === k}
                className={`filter-chip ${kind === k ? 'chosen' : ''}`}
                onClick={() => setKind(k)}
              >
                {k || 'Tất cả'}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-group">
          <div className="filter-group-head">
            <span>Màu sắc</span>
            {shadeColor && <span className="filter-group-value">{colorName(shadeColor)}</span>}
          </div>
          <div className="choices">
            {colorChoices.map((c) => (
              <button
                type="button"
                key={c}
                aria-label={`Lọc màu ${colorName(c)}`}
                aria-pressed={shadeColor === c}
                title={colorName(c)}
                style={{ background: c }}
                className={shadeColor === c ? 'chosen' : ''}
                onClick={() => setShadeColor(shadeColor === c ? '' : c)}
              />
            ))}
          </div>
        </div>

        <div className="filter-group">
          <div className="filter-group-head">
            <span>Khoảng giá</span>
          </div>
          <div className="filter-chips" role="group" aria-label="Khoảng giá">
            {PRICE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.value || 'all'}
                aria-pressed={filter === option.value}
                className={`filter-chip ${filter === option.value ? 'chosen' : ''}`}
                onClick={() => setFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-actions">
          <button
            type="button"
            className="outline"
            onClick={clearAllFilters}
          >
            Xóa bộ lọc
          </button>
          <button
            type="button"
            className="solid filter-apply"
            onClick={() => setFilterOpen(false)}
          >
            Xem {listing.length} sản phẩm
          </button>
        </div>
      </aside>

      <section>
        <div className="listing-head">
          <div className="listing-title">
            <h1>{pageTitle}</h1>
            <span className="result-count" role="status">
              {listing.length} sản phẩm
            </span>
          </div>

          <div className="listing-controls">
            <button
              type="button"
              className={`mobile-filter ${activeFilters.length > 0 ? 'has-active' : ''}`}
              onClick={() => setFilterOpen(!filterOpen)}
              aria-expanded={filterOpen}
            >
              <SlidersHorizontal size={13} strokeWidth={1.7} />
              <span>Bộ lọc</span>
              {activeFilters.length > 0 && (
                <span className="filter-count-badge">{activeFilters.length}</span>
              )}
            </button>

            <div className="sort-control">
              <ArrowUpDown size={13} strokeWidth={1.7} className="sort-icon" aria-hidden="true" />
              <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="">Sắp xếp</option>
                <option value="asc">Giá thấp đến cao</option>
                <option value="desc">Giá cao đến thấp</option>
              </select>
              <ChevronDown size={13} strokeWidth={1.7} className="sort-chevron" aria-hidden="true" />
            </div>
          </div>
        </div>

        {!isFav && (
          <div className="mobile-category-strip" role="group" aria-label="Danh mục nhanh">
            {categories.map((k) => (
              <button
                type="button"
                key={k || 'all'}
                aria-pressed={kind === k}
                className={`category-pill ${kind === k ? 'chosen' : ''}`}
                onClick={() => setKind(k)}
              >
                {k || 'Tất cả'}
              </button>
            ))}
          </div>
        )}

        {activeFilters.length > 0 && (
          <div className="active-filters" aria-label="Bộ lọc đang chọn">
            {activeFilters.map((item) => (
              <button
                type="button"
                key={item.key}
                className="active-filter-chip"
                onClick={item.clear}
                aria-label={`Bỏ lọc ${item.label}`}
              >
                <span>{item.label}</span>
                <X size={12} strokeWidth={2} />
              </button>
            ))}
            <button
              type="button"
              className="clear-filters-link"
              onClick={clearAllFilters}
            >
              Xóa tất cả
            </button>
          </div>
        )}

        <div className="grid listing-grid">{listing.map(renderCard)}</div>

        {!listing.length && (
          <div className="empty-state">
            <span className="empty-state-icon" aria-hidden="true">
              {isFav ? <Heart size={24} strokeWidth={1.5} /> : <SearchX size={24} strokeWidth={1.5} />}
            </span>
            <p className="empty-state-title">Không có sản phẩm phù hợp.</p>
            <p className="empty-state-sub">
              {isFav
                ? 'Lưu lại những thiết kế yêu thích để dễ dàng xem lại khi cần.'
                : 'Hãy thử điều chỉnh bộ lọc hoặc khám phá toàn bộ bộ sưu tập SCARLET ROSE.'}
            </p>
            <div className="empty-state-actions">
              {hasAnyActive ? (
                <button type="button" className="outline" onClick={clearAllFilters}>
                  Đặt lại bộ lọc
                </button>
              ) : (
                <Link className="outline" href="/danh-muc/nu">
                  Khám phá bộ sưu tập
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  </>);
}

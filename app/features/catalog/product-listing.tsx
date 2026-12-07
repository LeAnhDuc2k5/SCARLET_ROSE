'use client';

import { SlidersHorizontal } from 'lucide-react';
import type { CMS } from '../cms/types';
import { type Product } from './types';

type Props = {
  setFilterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  filterOpen: boolean;
  cms: CMS;
  kind: string;
  setKind: React.Dispatch<React.SetStateAction<string>>;
  shadeColor: string;
  setShadeColor: React.Dispatch<React.SetStateAction<string>>;
  filter: string;
  setFilter: React.Dispatch<React.SetStateAction<string>>;
  setSort: React.Dispatch<React.SetStateAction<string>>;
  isFav: boolean;
  isSearch: boolean;
  categoryName: string;
  sort: string;
  listing: Product[];
  renderCard: (p: Product) => React.JSX.Element;
};

export function ProductListing({
  setFilterOpen,
  filterOpen,
  cms,
  kind,
  setKind,
  shadeColor,
  setShadeColor,
  filter,
  setFilter,
  setSort,
  isFav,
  isSearch,
  categoryName,
  sort,
  listing,
  renderCard
}: Props) {
  return (<>
    <button
      type="button"
      className="mobile-filter outline"
      onClick={() => setFilterOpen(!filterOpen)}
      aria-expanded={filterOpen}
    >
      <SlidersHorizontal size={15} />
      Bộ lọc sản phẩm
    </button>

    <div className="listing">
      <aside className={filterOpen ? 'filter-open' : ''}>
        <h3>Bộ lọc</h3>
        <details open>
          <summary>Loại sản phẩm</summary>
          <div className="filter-options">
            {['', ...cms.categories.map((c) => c.name)].map((k) => (
              <label key={k}>
                <input
                  type="radio"
                  name="kind"
                  checked={kind === k}
                  onChange={() => setKind(k)}
                />
                {k || 'Tất cả'}
              </label>
            ))}
          </div>
        </details>
        <details open>
          <summary>Màu sắc</summary>
          <div className="choices">
            {['#332e2c', '#e5d9c6', '#9e283a'].map((c) => (
              <button
                type="button"
                key={c}
                aria-label={`Lọc màu ${c}`}
                style={{ background: c }}
                className={shadeColor === c ? 'chosen' : ''}
                onClick={() => setShadeColor(shadeColor === c ? '' : c)}
              />
            ))}
          </div>
        </details>
        <label className="price-filter-label">
          Khoảng giá
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="1000000">Dưới 1.000.000đ</option>
            <option value="2000000">Dưới 2.000.000đ</option>
          </select>
        </label>
        <button
          type="button"
          className="outline"
          onClick={() => {
            setFilter('');
            setSort('');
            setKind('');
            setShadeColor('');
          }}
        >
          Xóa bộ lọc
        </button>
      </aside>

      <section>
        <div className="listing-title">
          <h1>
            {isFav
              ? 'SẢN PHẨM YÊU THÍCH'
              : isSearch
                ? 'KẾT QUẢ TÌM KIẾM'
                : `Thời trang ${categoryName}${kind ? ' / ' + kind : ''}`}
          </h1>
          <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Sắp xếp</option>
            <option value="asc">Giá thấp đến cao</option>
            <option value="desc">Giá cao đến thấp</option>
          </select>
        </div>

        <p className="result-count" role="status">
          {listing.length} sản phẩm
        </p>

        <div className="grid listing-grid">{listing.map(renderCard)}</div>

        {!listing.length && (
          <div className="empty-state">
            <p>Không có sản phẩm phù hợp.</p>
          </div>
        )}
      </section>
    </div>
  </>);
}

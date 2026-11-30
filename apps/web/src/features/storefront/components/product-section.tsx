"use client";
import type { Category, Product } from "@/features/catalog/model/product";
import { PRODUCTS } from "@/features/catalog/data/products";
import { ProductCard } from "./product-card";
const tabs: { id: Category; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "tops", label: "Áo" },
  { id: "dresses", label: "Đầm" },
  { id: "trousers", label: "Quần" },
];
export function ProductSection({
  category,
  onCategory,
  onQuickView,
  bestsellers = false,
}: {
  category: Category;
  onCategory: (category: Category) => void;
  onQuickView: (product: Product) => void;
  bestsellers?: boolean;
}) {
  const products = bestsellers
    ? PRODUCTS
    : PRODUCTS.filter(
        (product) => category === "all" || product.category === category,
      );
  return (
    <section
      className="product-section section-shell"
      id={bestsellers ? "bestsellers" : "new-in"}
      aria-labelledby={bestsellers ? "bestseller-heading" : "new-in-heading"}
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {bestsellers ? "THE SIGNATURE SELECTION" : "NHỮNG THIẾT KẾ MỚI"}
          </p>
          <h2 id={bestsellers ? "bestseller-heading" : "new-in-heading"}>
            {bestsellers ? "The essentials" : "Fresh perspectives"}
          </h2>
        </div>
        {bestsellers ? (
          <a
            className="text-link"
            href="#new-in"
            onClick={() => onCategory("all")}
          >
            Khám phá tất cả
          </a>
        ) : (
          <div className="category-tabs" role="group" aria-label="Lọc danh mục">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onCategory(tab.id)}
                aria-pressed={category === tab.id}
                className={category === tab.id ? "active" : ""}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="product-grid">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onQuickView={onQuickView}
          />
        ))}
      </div>
      {!bestsellers && (
        <div className="section-bottom">
          <span>Những lựa chọn mới cho tủ đồ mang dấu ấn riêng.</span>
          <a className="button button--outline" href="#collection">
            Khám phá phong cách
          </a>
        </div>
      )}
    </section>
  );
}

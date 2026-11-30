"use client";
import { useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingBag, Trash2, Check } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { PRODUCTS } from "@/features/catalog/data/products";
import {
  SIZES,
  formatMoney,
  normalizeSearch,
  type Product,
  type Size,
} from "@/features/catalog/model/product";
import { ResponsiveImage } from "@/features/media/components/responsive-image";
import { useCart } from "@/features/cart/components/cart-provider";
import { findLineProduct, lineStock } from "@/features/cart/model/cart";
import { INFO, type InfoKey } from "./footer";
export function QuickView({
  product,
  onClose,
  onAdded,
}: {
  product: Product;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [colorId, setColorId] = useState(product.colors[0].id);
  const [size, setSize] = useState<Size | null>(null);
  const [error, setError] = useState("");
  const { add, lines } = useCart();
  const color = product.colors.find((option) => option.id === colorId)!;
  const submit = () => {
    if (!size) {
      setError("Vui lòng chọn kích cỡ trước khi thêm vào giỏ.");
      return;
    }
    const existing = lines.find(
      (line) =>
        line.productId === product.id &&
        line.colorId === colorId &&
        line.size === size,
    );
    if ((existing?.quantity ?? 0) >= color.stock[size]) {
      setError("Bạn đã chọn hết số lượng hiện có của kích cỡ này.");
      return;
    }
    add(product, colorId, size);
    onAdded();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={product.name}
      className="dialog--quick"
    >
      <div className="quick-view">
        <ResponsiveImage
          src={color.image}
          alt={product.name + " màu " + color.name}
          className="quick-view__image"
          sizes="(max-width:700px) 95vw,480px"
        />
        <div className="quick-view__content">
          <p className="eyebrow">THE SCARLET ROSE EDIT</p>
          <h2>{product.name}</h2>
          <p className="quick-view__price">{formatMoney(product.price)}</p>
          <p className="quick-view__description">{product.description}</p>
          <fieldset className="choice-field">
            <legend>
              Màu sắc <span>{color.name}</span>
            </legend>
            <div className="color-swatches">
              {product.colors.map((option) => (
                <button
                  key={option.id}
                  className={
                    "swatch " + (colorId === option.id ? "selected" : "")
                  }
                  style={{ "--swatch": option.hex } as React.CSSProperties}
                  aria-label={"Chọn màu " + option.name}
                  aria-pressed={colorId === option.id}
                  onClick={() => {
                    setColorId(option.id);
                    setSize(null);
                    setError("");
                  }}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="choice-field">
            <legend>
              Kích cỡ <span>{size || "Chọn kích cỡ"}</span>
            </legend>
            <div className="size-options">
              {SIZES.map((option) => (
                <button
                  key={option}
                  disabled={color.stock[option] === 0}
                  className={size === option ? "selected" : ""}
                  aria-pressed={size === option}
                  title={color.stock[option] === 0 ? "Hết hàng" : option}
                  onClick={() => {
                    setSize(option);
                    setError("");
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="form-message">
              {error}
            </p>
          )}
          <button
            className="button button--dark quick-view__add"
            onClick={submit}
          >
            <ShoppingBag size={18} />
            Thêm vào giỏ
          </button>
          <p className="quick-view__stock">
            <Check size={14} />
            {size
              ? color.stock[size] + " sản phẩm hiện có"
              : "Có lựa chọn kích cỡ phù hợp với bạn"}
          </p>
          <details className="product-detail">
            <summary>Thông tin thiết kế</summary>
            <p>
              {product.material}. Vui lòng kiểm tra thông tin sản phẩm và kích
              cỡ trước khi đặt hàng.
            </p>
            <span>Mã sản phẩm: {product.id}</span>
          </details>
        </div>
      </div>
    </Dialog>
  );
}
export function SearchDialog({
  open,
  onClose,
  onProduct,
}: {
  open: boolean;
  onClose: () => void;
  onProduct: (product: Product) => void;
}) {
  const [query, setQuery] = useState("");
  const products = useMemo(() => {
    const term = normalizeSearch(query);
    return PRODUCTS.filter((product) =>
      normalizeSearch(
        product.name +
          " " +
          product.id +
          " " +
          product.material +
          " " +
          product.colors.map((color) => color.name).join(" "),
      ).includes(term),
    );
  }, [query]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tìm kiếm sản phẩm"
      className="dialog--search"
    >
      <p className="eyebrow">TÌM THIẾT KẾ CỦA BẠN</p>
      <h2 className="dialog-title">Bạn đang tìm điều gì?</h2>
      <label className="search-input">
        <Search size={22} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm đầm, áo, quần..."
          aria-label="Từ khóa tìm kiếm"
          maxLength={100}
        />
      </label>
      <p className="search-count">
        {query ? products.length + " thiết kế phù hợp" : "Gợi ý dành cho bạn"}
      </p>
      <div className="search-results">
        {products.map((product) => (
          <button
            className="search-result"
            key={product.id}
            onClick={() => {
              setQuery("");
              onProduct(product);
            }}
          >
            <ResponsiveImage
              src={product.image}
              alt={product.name}
              sizes="100px"
            />
            <span>
              <strong>{product.name}</strong>
              <span>{formatMoney(product.price)}</span>
            </span>
            <Plus size={19} />
          </button>
        ))}
      </div>
      {products.length === 0 && (
        <div className="empty-state">
          <Search size={32} />
          <h3>Chưa tìm thấy thiết kế phù hợp</h3>
          <p>Thử tìm “đầm”, “blazer” hoặc “sơ mi”.</p>
          <button className="text-link" onClick={() => setQuery("")}>
            Xem tất cả thiết kế
          </button>
        </div>
      )}
    </Dialog>
  );
}
export function CartDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { lines, count, subtotal, change, remove } = useCart();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Giỏ hàng"
      className="dialog--cart"
    >
      <div className="cart-heading">
        <p className="eyebrow">YOUR PERSONAL EDIT</p>
        <h2 className="dialog-title">
          Giỏ hàng <span>({count})</span>
        </h2>
      </div>
      {lines.length === 0 ? (
        <div className="empty-state cart-empty">
          <ShoppingBag size={42} strokeWidth={1} />
          <h3>Một lựa chọn đẹp đang chờ bạn</h3>
          <p>Khám phá những thiết kế mới và chọn món đồ dành riêng cho mình.</p>
          <a href="#new-in" onClick={onClose} className="button button--dark">
            Khám phá hàng mới
          </a>
        </div>
      ) : (
        <>
          <div className="cart-lines">
            {lines.map((line) => {
              const product = findLineProduct(line);
              const color = product.colors.find(
                (option) => option.id === line.colorId,
              )!;
              return (
                <article className="cart-line" key={line.key}>
                  <ResponsiveImage
                    src={color.image}
                    alt={product.name}
                    sizes="100px"
                  />
                  <div className="cart-line__info">
                    <h3>{product.name}</h3>
                    <p>
                      {color.name} / {line.size}
                    </p>
                    <strong>{formatMoney(product.price)}</strong>
                    <div className="quantity">
                      <button
                        onClick={() => change(line.key, -1)}
                        disabled={line.quantity <= 1}
                        aria-label={"Giảm số lượng " + product.name}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        onClick={() => change(line.key, 1)}
                        disabled={
                          line.quantity >=
                          lineStock(product, line.colorId, line.size)
                        }
                        aria-label={"Tăng số lượng " + product.name}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                  <button
                    className="icon-button cart-line__remove"
                    onClick={() => remove(line.key)}
                    aria-label={"Xóa " + product.name}
                  >
                    <Trash2 size={17} />
                  </button>
                </article>
              );
            })}
          </div>
          <div className="cart-summary">
            <div>
              <span>Tạm tính</span>
              <strong>{formatMoney(subtotal)}</strong>
            </div>
            <p>
              Giỏ hàng chưa giữ tồn kho. Phí giao hàng được tính khi đặt hàng.
            </p>
            <a href="#new-in" onClick={onClose} className="button button--dark">
              Tiếp tục mua sắm
            </a>
          </div>
        </>
      )}
    </Dialog>
  );
}
export function InfoDialog({
  info,
  onClose,
}: {
  info: InfoKey | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={info !== null}
      onClose={onClose}
      title={info ? INFO[info].title : "Thông tin"}
      className="dialog--info"
    >
      {info && (
        <>
          <p className="eyebrow">SCARLET ROSE</p>
          <h2 className="dialog-title">{INFO[info].title}</h2>
          {INFO[info].paragraphs.map((paragraph) => (
            <p className="info-paragraph" key={paragraph}>
              {paragraph}
            </p>
          ))}
        </>
      )}
    </Dialog>
  );
}
export function AccountDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tài khoản"
      className="dialog--account"
    >
      <p className="eyebrow">WELCOME TO SCARLET ROSE</p>
      <h2 className="dialog-title">Chào bạn trở lại.</h2>
      <p className="account-intro">
        Một không gian dành cho phong cách của riêng bạn.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setMessage(
            "Đăng nhập hiện chưa sẵn sàng. Bạn vẫn có thể khám phá sản phẩm và chọn hàng.",
          );
        }}
      >
        <label className="form-label">
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            placeholder="Email của bạn"
          />
        </label>
        <label className="form-label">
          Mật khẩu
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            placeholder="Mật khẩu"
          />
        </label>
        {message && (
          <p role="status" className="form-message">
            {message}
          </p>
        )}
        <button className="button button--dark" type="submit">
          Đăng nhập
        </button>
      </form>
      <p className="account-note">
        Bạn có thể chọn hàng mà không cần tài khoản.
      </p>
    </Dialog>
  );
}

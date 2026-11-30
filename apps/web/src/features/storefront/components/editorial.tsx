import type { Category } from "@/features/catalog/model/product";
import { ResponsiveImage } from "@/features/media/components/responsive-image";
export function Editorial({
  onCategory,
}: {
  onCategory: (category: Category) => void;
}) {
  return (
    <>
      <section
        className="collection section-shell"
        id="collection"
        aria-labelledby="collection-heading"
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">MỖI NGÀY, MỘT CẢM HỨNG</p>
            <h2 id="collection-heading">Find your rhythm</h2>
          </div>
          <p className="section-heading__note">
            Không cần giống ai.
            <br />
            Chỉ cần là chính bạn.
          </p>
        </div>
        <div className="collection-grid">
          <a
            className="collection-card collection-card--large"
            href="#new-in"
            onClick={() => onCategory("dresses")}
          >
            <ResponsiveImage
              src="/images/product-dress"
              alt="Đầm midi đen với phom dáng thanh lịch"
              sizes="(max-width:700px) 100vw,48vw"
            />
            <span className="collection-card__copy">
              <span>THE DRESS EDIT</span>
              <strong>
                Thanh lịch,
                <br />
                theo cách riêng.
              </strong>
              <span className="collection-card__link">Khám phá đầm</span>
            </span>
          </a>
          <a
            className="collection-card"
            href="#new-in"
            onClick={() => onCategory("tops")}
          >
            <ResponsiveImage
              src="/images/product-ivory"
              alt="Sơ mi lụa ivory mềm mại"
              sizes="(max-width:700px) 100vw,48vw"
            />
            <span className="collection-card__copy">
              <span>SOFT STRUCTURES</span>
              <strong>
                Mềm mại.
                <br />
                Đầy cuốn hút.
              </strong>
              <span className="collection-card__link">Khám phá áo</span>
            </span>
          </a>
        </div>
      </section>
      <section
        className="brand-story"
        id="our-story"
        aria-labelledby="story-heading"
      >
        <div className="brand-story__visual">
          <ResponsiveImage
            src="/images/hero"
            hero
            alt="Chi tiết thiết kế đầm burgundy trong bộ ảnh SCARLET ROSE"
            sizes="(max-width:800px) 100vw,46vw"
          />
        </div>
        <div className="brand-story__content">
          <p className="eyebrow">THE SCARLET ROSE POINT OF VIEW</p>
          <h2 id="story-heading">
            More than
            <br />
            what you wear.
          </h2>
          <p>
            Vẻ đẹp không nằm ở việc trở thành một ai khác. Mà là cảm giác tự tin
            khi được là chính mình.
          </p>
          <p>
            SCARLET ROSE tìm cảm hứng từ điều đó — trong những đường cắt tinh
            giản, chất liệu mềm mại và các thiết kế để bạn tự do thể hiện chất
            riêng.
          </p>
          <a className="button button--light" href="#bestsellers">
            Tìm thiết kế của bạn
          </a>
          <span className="brand-story__signature">
            Bespoke. Made just for you.
          </span>
        </div>
      </section>
    </>
  );
}

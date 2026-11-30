import { ResponsiveImage } from "@/features/media/components/responsive-image";
export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-heading">
      <ResponsiveImage
        src="/images/hero"
        alt="Thiết kế đầm burgundy SCARLET ROSE trong không gian kiến trúc đương đại"
        hero
        priority
        className="hero__image"
        sizes="100vw"
      />
      <div className="hero__content">
        <p className="eyebrow hero__eyebrow">
          <span /> THE NEW EDIT
        </p>
        <h1 id="hero-heading">
          Your own
          <br />
          kind of <em>beautiful.</em>
        </h1>
        <p className="hero__description">
          Thời trang là cách bạn kể câu chuyện của mình.
          <br className="desktop-break" /> Hãy bắt đầu bằng một dấu ấn riêng.
        </p>
        <a className="button button--dark" href="#new-in">
          Khám phá bộ sưu tập
        </a>
      </div>
      <div className="hero__bottom">
        <span>SCARLET ROSE — A NEW PERSPECTIVE</span>
        <span>THE EVERYDAY EDIT</span>
      </div>
    </section>
  );
}

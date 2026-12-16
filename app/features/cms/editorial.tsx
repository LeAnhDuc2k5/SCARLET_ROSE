import { Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { STORE_CONTACT, articles, collections, policies } from './content';
import { editorialImages } from './media';
import type { CMS } from './types';

export function Editorial({ path, cms }: { path: string; cms: CMS }) {
  const type = path.startsWith('/lookbook')
    ? 'collection'
    : path.startsWith('/lifestyle')
      ? 'article'
      : null;
  const rows = cms.content.filter((c) => c.kind === type);

  if (type && rows.length) {
    const base = type === 'collection' ? '/lookbook' : '/lifestyle';
    const row = rows.find((c) => `${base}/${c.slug}` === path);

    return (
      <section className="editorial">
        <span className="eyebrow">{type === 'collection' ? 'LOOKBOOK' : 'JOURNAL'}</span>
        <h1>{row?.title || (type === 'collection' ? 'BỘ SƯU TẬP' : 'LIFESTYLE')}</h1>
        {row ? (
          <>
            <img className="editorial-hero" src={row.image_url} alt={row.title} />
            <p style={{ whiteSpace: 'pre-wrap' }}>{row.body}</p>
            <Link className="outline" href={base}>
              Quay lại
            </Link>
          </>
        ) : path === base ? (
          <div className="collection-grid">
            {rows.map((c) => (
              <article className="collection-card" key={c.id}>
                <Link href={`${base}/${c.slug}`}>
                  <img src={c.image_url} alt={c.title} />
                </Link>
                <div className="collection-card-body">
                  <h2>
                    <Link href={`${base}/${c.slug}`}>{c.title}</Link>
                  </h2>
                  {c.body && <p>{c.body}</p>}
                  <Link className="outline" href={`${base}/${c.slug}`}>
                    Khám phá
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p>Không tìm thấy nội dung.</p>
        )}
      </section>
    );
  }

  const slug = path.split('/')[2];
  const collection = collections.find((x) => x.slug === slug);
  const article = articles.find((x) => x.slug === slug);
  const policy = policies.find((x) => x.slug === slug);

  return (
    <>
      {path === '/lookbook' ? (
        <section className="editorial">
          <span className="eyebrow">SCARLET ROSE LOOKBOOK</span>
          <h1>BỘ SƯU TẬP</h1>
          <div className="collection-grid">
            {collections.map((c, i) => (
              <article className="collection-card" key={c.slug}>
                <Link href={`/lookbook/${c.slug}`}>
                  <img src={editorialImages[i % editorialImages.length]} alt={c.title} />
                </Link>
                <div className="collection-card-body">
                  <h2>
                    <Link href={`/lookbook/${c.slug}`}>{c.title}</Link>
                  </h2>
                  <p>{c.description}</p>
                  <Link className="outline" href={`/lookbook/${c.slug}`}>
                    Khám phá
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : collection && path.startsWith('/lookbook/') ? (
        <section className="editorial">
          <span className="eyebrow">COLLECTION</span>
          <h1>{collection.title}</h1>
          <img
            className="editorial-hero editorial-hero-full"
            src={editorialImages[collections.indexOf(collection) % editorialImages.length]}
            alt={collection.title}
          />
          <p>{collection.description}</p>
          <Link className="outline" href="/danh-muc/nu">
            Khám phá sản phẩm
          </Link>
        </section>
      ) : path === '/lifestyle' ? (
        <section className="editorial">
          <span className="eyebrow">STYLE JOURNAL</span>
          <h1>LIFESTYLE</h1>
          <div className="collection-grid">
            {articles.map((a, i) => (
              <article className="collection-card" key={a.slug}>
                <Link href={`/lifestyle/${a.slug}`}>
                  <img src={editorialImages[i % editorialImages.length]} alt={a.title} />
                </Link>
                <div className="collection-card-body">
                  <h2>
                    <Link href={`/lifestyle/${a.slug}`}>{a.title}</Link>
                  </h2>
                  <p>{a.body}</p>
                  <Link className="outline" href={`/lifestyle/${a.slug}`}>
                    Đọc thêm
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : article && path.startsWith('/lifestyle/') ? (
        <section className="narrow">
          <span className="eyebrow">LIFESTYLE</span>
          <h1>{article.title}</h1>
          <p>{article.body}</p>
          <div className="narrow-actions">
            <Link className="outline" href="/lifestyle">
              Quay lại Lifestyle
            </Link>
          </div>
        </section>
      ) : policy && path.startsWith('/about/') ? (
        <section className="narrow">
          <span className="eyebrow">CHÍNH SÁCH DỊCH VỤ</span>
          <h1>{policy.title}</h1>
          <p>{policy.body}</p>
          <div className="narrow-actions">
            <Link className="outline" href="/about">
              Về chúng tôi
            </Link>
          </div>
        </section>
      ) : path === '/about' ? (
        <section className="editorial">
          <span className="eyebrow">BESPOKE · MADE JUST FOR YOU</span>
          <h1>VỀ CHÚNG TÔI</h1>
          <img className="editorial-hero editorial-hero-full" src={editorialImages[2]} alt="Thời trang SCARLET ROSE" />
          <p>{cms.settings.about || 'SCARLET ROSE là cửa hàng thời trang nữ độc lập.'}</p>
          <Link className="outline" href="/lookbook">
            Khám phá bộ sưu tập
          </Link>
        </section>
      ) : path === '/lien-he' ? (
        <section className="narrow">
          <span className="eyebrow">HỖ TRỢ KHÁCH HÀNG</span>
          <h1>LIÊN HỆ</h1>
          <div className="contact-cards">
            <div className="contact-card">
              <MapPin size={18} strokeWidth={1.7} aria-hidden="true" />
              <div>
                <strong>Địa chỉ</strong>
                <p>{STORE_CONTACT.address}</p>
              </div>
            </div>
            <div className="contact-card">
              <Mail size={18} strokeWidth={1.7} aria-hidden="true" />
              <div>
                <strong>Email</strong>
                <p>
                  <a href={`mailto:${STORE_CONTACT.email}`}>{STORE_CONTACT.email}</a>
                </p>
              </div>
            </div>
            {cms.settings.hotline && (
              <div className="contact-card">
                <Phone size={18} strokeWidth={1.7} aria-hidden="true" />
                <div>
                  <strong>Hotline</strong>
                  <p>{cms.settings.hotline}</p>
                </div>
              </div>
            )}
          </div>
          <div className="narrow-actions">
            <Link className="outline" href="/page/order_find">
              Tra cứu đơn hàng
            </Link>
          </div>
        </section>
      ) : (
        <section className="narrow system-state-page">
          <div className="state-card">
            <span className="eyebrow">404 · SCARLET ROSE</span>
            <h1>Không tìm thấy trang</h1>
            <p className="state-card-copy">Nội dung bạn đang tìm hiện không khả dụng hoặc đã được di chuyển.</p>
            <div className="narrow-actions">
              <Link className="solid" href="/">
                Về trang chủ
              </Link>
              <Link className="outline" href="/danh-muc/nu">
                Xem sản phẩm
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

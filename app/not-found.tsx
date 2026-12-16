import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="narrow system-state-page">
      <div className="state-card">
        <span className="eyebrow">404 · SCARLET ROSE</span>
        <h1>Không tìm thấy trang</h1>
        <p className="state-card-copy">Nội dung không tồn tại hoặc đã được ẩn.</p>
        <div className="narrow-actions">
          <Link className="solid" href="/">
            Về trang chủ
          </Link>
          <Link className="outline" href="/danh-muc/nu">
            Xem sản phẩm
          </Link>
        </div>
      </div>
    </main>
  );
}

import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="narrow">
      <span className="eyebrow">404 · SCARLET ROSE</span>
      <h1>Không tìm thấy trang</h1>
      <p>Nội dung không tồn tại hoặc đã được ẩn.</p>
      <div className="narrow-actions">
        <Link className="outline" href="/">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}

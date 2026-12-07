'use client';

export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="narrow">
      <span className="eyebrow">SCARLET ROSE</span>
      <h1>Không thể tải trang</h1>
      <p>Vui lòng thử lại. Nếu lỗi tiếp diễn, hãy liên hệ cửa hàng.</p>
      <div className="narrow-actions">
        <button className="solid" onClick={reset}>
          Thử lại
        </button>
      </div>
    </main>
  );
}

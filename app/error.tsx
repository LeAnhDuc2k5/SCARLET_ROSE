'use client';

export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="narrow system-state-page">
      <div className="state-card state-card-error">
        <span className="eyebrow">SCARLET ROSE</span>
        <h1>Không thể tải trang</h1>
        <p className="state-card-copy">Vui lòng thử lại. Nếu lỗi tiếp diễn, hãy liên hệ cửa hàng.</p>
        <div className="narrow-actions">
          <button type="button" className="solid" onClick={reset}>
            Thử lại
          </button>
        </div>
      </div>
    </main>
  );
}

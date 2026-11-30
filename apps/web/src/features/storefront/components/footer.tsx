"use client";
export type InfoKey =
  | "payment"
  | "shipping"
  | "returns"
  | "privacy"
  | "size"
  | "contact";
export const INFO: Record<InfoKey, { title: string; paragraphs: string[] }> = {
  payment: {
    title: "Thanh toán",
    paragraphs: [
      "Bạn có thể chọn thanh toán khi nhận hàng (COD) hoặc chuyển khoản.",
      "Thông tin tài khoản, số tiền và nội dung chuyển khoản được cung cấp theo từng đơn. Thanh toán được ghi nhận sau khi cửa hàng đối soát.",
    ],
  },
  shipping: {
    title: "Giao hàng",
    paragraphs: [
      "Phí giao hàng và tổng tiền cần thanh toán được hiển thị trước khi bạn xác nhận đặt hàng.",
      "Bạn có thể theo dõi tình trạng xử lý và mã vận đơn từ thông tin đơn hàng.",
    ],
  },
  returns: {
    title: "Đổi trả",
    paragraphs: [
      "Yêu cầu đổi trả được xem xét theo điều kiện, thời hạn và tình trạng sản phẩm của chính sách áp dụng cho đơn hàng.",
      "Các khoản phí, chênh lệch và số tiền hoàn được thông báo trước khi xử lý. Vui lòng giữ mã đơn để được hỗ trợ.",
    ],
  },
  privacy: {
    title: "Thông tin của bạn",
    paragraphs: [
      "Thông tin tài khoản, địa chỉ và đơn hàng cần được bảo vệ. Bạn chỉ có thể xem và quản lý dữ liệu thuộc về mình.",
      "Không chia sẻ mật khẩu hoặc mã xác thực với người khác.",
    ],
  },
  size: {
    title: "Chọn kích cỡ phù hợp",
    paragraphs: [
      "Chọn đúng kích cỡ giúp trang phục giữ được phom dáng và cảm giác thoải mái.",
      "Bảng số đo cần được kiểm tra theo từng nhóm sản phẩm. Các lựa chọn S, M, L và XL được hiển thị theo tình trạng còn hàng của từng sản phẩm.",
    ],
  },
  contact: {
    title: "Kết nối cùng SCARLET ROSE",
    paragraphs: [
      "Hãy giữ thông tin sản phẩm hoặc mã đơn khi cần tư vấn để được hỗ trợ phù hợp.",
      "Thông tin liên hệ chính thức sẽ được cửa hàng công bố cùng chính sách bán hàng.",
    ],
  },
};
export function Footer({ onInfo }: { onInfo: (key: InfoKey) => void }) {
  return (
    <footer className="footer">
      <div className="footer__main section-shell">
        <div className="footer__brand">
          <a href="#" aria-label="SCARLET ROSE trang chủ">
            <img
              src="/brand/scarlet-rose.svg"
              alt="SCARLET ROSE"
              width="260"
              height="74"
            />
          </a>
          <p>
            Những thiết kế dành cho
            <br />
            vẻ đẹp của riêng bạn.
          </p>
        </div>
        <div className="footer__column">
          <h3>Khám phá</h3>
          <a href="#new-in">Hàng mới</a>
          <a href="#collection">Bộ sưu tập</a>
          <a href="#bestsellers">Thiết kế nổi bật</a>
          <a href="#our-story">Về SCARLET ROSE</a>
        </div>
        <div className="footer__column">
          <h3>Chăm sóc khách hàng</h3>
          <button onClick={() => onInfo("size")}>Hướng dẫn kích cỡ</button>
          <button onClick={() => onInfo("payment")}>Thanh toán</button>
          <button onClick={() => onInfo("shipping")}>Giao hàng</button>
          <button onClick={() => onInfo("returns")}>Đổi trả</button>
        </div>
        <div className="footer__column footer__connection">
          <h3>Luôn gần bạn</h3>
          <p>
            Phong cách bắt đầu từ
            <br />
            một cuộc trò chuyện.
          </p>
          <button className="footer__contact" onClick={() => onInfo("contact")}>
            Kết nối với SCARLET ROSE
          </button>
        </div>
      </div>
      <div className="footer__bottom section-shell">
        <span>© 2026 SCARLET ROSE</span>
        <span>BESPOKE. MADE JUST FOR YOU.</span>
        <button onClick={() => onInfo("privacy")}>Thông tin & bảo mật</button>
      </div>
    </footer>
  );
}

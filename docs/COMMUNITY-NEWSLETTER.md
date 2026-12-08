# Cộng đồng SCARLET ROSE và ưu đãi 5%

## Trải nghiệm khách hàng

Popup xuất hiện trên trang chủ sau khoảng 2,4 giây, có nút X, hỗ trợ Escape và chạm nền tối để đóng. Đóng một lần sẽ ẩn trong phiên trình duyệt hiện tại. Đăng ký thành công sẽ ngừng tự mở lại trên trình duyệt đó. Nút Cộng đồng · Ưu đãi 5% ở footer cho phép mở lại thủ công.

Popup chỉ tự mở trên trang chủ, đợi menu/giỏ hàng/modal khác đóng và không tự chen vào trang sản phẩm, tài khoản, thanh toán hoặc Admin. Dialog native giữ focus bên trong, khóa cuộn nền và trả focus sau khi đóng. Mobile không tự mở bàn phím khi popup xuất hiện.

Khách nhập email và tích chọn đồng ý nhận tin; đăng ký thành công mới hiện mã giảm giá có nút sao chép. Không giả lập lưu thành công khi API lỗi. Nếu đăng ký lại cùng email (không phân biệt hoa thường/khoảng trắng hai đầu), trả cùng một mã, không phát mã mới.

## Điều kiện ưu đãi

- Mỗi email nhận một mã riêng SR5-… giảm 5% tiền hàng, dùng một lần.
- Không đặt ngưỡng đơn tối thiểu, không đặt ngày hết hạn hoặc trần giảm giá cho ưu đãi chào mừng này.
- Dùng khi đăng nhập bằng tài khoản đã xác thực đúng email đăng ký. Không cấp quyền Admin và không yêu cầu tạo tài khoản ngay khi đăng ký nhận tin.
- Tính giảm trên giá bán thực tế của sản phẩm như checkout hiện tại, không giảm phí vận chuyển. Checkout chỉ áp dụng một mã cho mỗi đơn.
- Mã được ghi nhận đã dùng khi tạo đơn thành công, kể cả đơn bị hủy sau đó. Gửi lại cùng request đặt hàng vẫn trả đơn cũ, không sử dụng thêm mã. Lỗi/rollback đặt hàng không làm mất ưu đãi.
- Khách khác email hoặc tài khoản chưa xác thực không dùng được mã. Khóa dòng đăng ký trong giao dịch đặt hàng ngăn hai yêu cầu dùng cùng mã thành công.

Mã hiện ngay trong popup; chưa gửi thư chứa mã hoặc gửi bản tin tự động vì chưa kết nối dịch vụ gửi email marketing. Website vẫn giữ nguyên luồng xác thực email tài khoản hiện có.

## Admin

Mục Cộng đồng & email trong Admin có danh sách email, ngày đăng ký, trạng thái sử dụng mã và trạng thái nhận tin. Có tìm kiếm, lọc email đang nhận tin (mặc định bật), xuất CSV theo bộ lọc và Ngừng nhận tin.

Hiển thị tối đa 1.000 đăng ký gần nhất, có nhãn thông báo giới hạn; CSV chỉ xuất các dòng trong bộ lọc hiện tại. CSV xử lý nội dung có thể trở thành công thức bảng tính. Khi khách yêu cầu hủy qua email liên hệ, Admin dùng Ngừng nhận tin; thao tác này không thu hồi mã đã nhận. Đăng ký lại sẽ cập nhật đồng ý nhận tin nhưng giữ nguyên mã và lịch sử sử dụng.

## Dữ liệu và triển khai

Migration 20261208160922_community_newsletter_welcome.sql đã áp dụng trên Supabase SCARLET_ROSE (dosswdqklskohiyfxiuu). File local được đồng bộ theo version migration ghi trong Supabase, sau khi tạo bằng CLI.

- public.community_subscribers: email chuẩn hóa, mã cá nhân, thời điểm đăng ký/đồng ý, phiên bản đồng ý, trạng thái nhận tin và đơn đã dùng mã.
- RLS chỉ cho Admin đọc danh sách/cập nhật cột subscribed. Khách không có quyền đọc danh sách hoặc ghi bảng trực tiếp.
- public.subscribe_community là wrapper SECURITY INVOKER; logic cấp mã cố định nằm trong schema community_private, không mở rộng quyền vào schema store_private cũ. RPC đăng ký cho phép khách chưa đăng nhập một cách có chủ đích và giới hạn 30 email mới/phút cho toàn website.
- public.quote_checkout thêm kiểm tra chủ sở hữu mã cộng đồng trước khi gọi lại phép tính hiện có. Trigger AFTER INSERT orders kiểm tra và ghi nhận sử dụng mã trong cùng giao dịch. Hàm place_order_v09, giá, tồn kho, phí vận chuyển và mã thông thường không bị viết lại.
- Email không lưu vào localStorage. Trình duyệt chỉ lưu cờ đã tham gia/đã đóng. Danh sách và mã vẫn do Supabase kiểm soát.

Khi frontend được triển khai, popup dùng RPC đã sẵn sàng mà không cần thêm biến môi trường hay khóa service_role. Push lên main sử dụng workflow triển khai hiện tại.

## Xác minh

- node tests/community-database.cjs chạy PostgreSQL cô lập: đồng ý nhận tin, email hợp lệ, đăng ký lặp, RLS, email đã xác thực, giảm chính xác 5%, phí ship/giá sale/mã cũ, rollback, idempotency, dùng một lần, ngừng/đăng ký lại và rate limit.
- Playwright tests/community-popup.spec.ts: desktop, mobile và tablet; popup, focus, đóng/mở, lỗi API, mã, sao chép, không tự mở ở trang khác, danh sách Admin và CSV.
- Supabase thật: RPC đăng ký được thử trong transaction rồi rollback, không còn email/mã thử. API thực từ chối thiếu đồng ý nhận tin và từ chối khách đọc danh sách.
- Security checks không phát sinh cảnh báo mới. Cảnh báo có sẵn [Leaked Password Protection Disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) không thuộc thay đổi newsletter; không sửa cấu hình Auth trong tác vụ này.

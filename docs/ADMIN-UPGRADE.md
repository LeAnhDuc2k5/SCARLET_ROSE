# Admin: ảnh, video và màu sắc

Cập nhật ngày 07/12/2026. Phần mã đã được sửa trong checkout hiện tại; không triển khai website lên hosting.

## Sử dụng

- Sản phẩm: tìm tên/SKU không cần dấu; lọc danh mục/trạng thái; chọn nhiều sản phẩm để ẩn/hiện; xuất danh sách đang lọc thành CSV.
- Nhân bản: tạo bản nháp từ sản phẩm cũ, giữ ảnh/video và nội dung, bỏ SKU, mặc định ẩn và tạo tồn kho 0. Nhập SKU/tồn kho riêng trước khi mở bán.
- Ảnh: chọn nhiều tệp hoặc kéo thả JPG/JPEG, PNG, WebP, tối đa 15 MiB/ảnh gốc. Trình duyệt thu nhỏ cạnh dài xuống tối đa 2560px và tối ưu ảnh trước khi tải. Sản phẩm giữ yêu cầu ít nhất 2 ảnh, tối đa 20 ảnh.
- Thư viện: xem trước, đưa ảnh sang trái/phải, chọn ảnh bìa, gỡ ảnh khỏi sản phẩm. Gỡ không xóa đối tượng Storage vì một tệp có thể được dùng trong bản sao/CMS.
- Video: MP4/WebM, tối đa 50 MiB/tệp, tối đa 3 video/sản phẩm; hỗ trợ tải tệp và đường dẫn HTTPS trực tiếp. Khách xem bằng nút video trong thư viện trang chi tiết, có điều khiển phát, không tự phát.
- Màu: chọn mẫu sẵn hoặc dùng bộ chọn màu trực quan và đặt tên. Có thể sửa tên màu đã có; giữ nguyên mã định danh và size đang có biến thể để bảo toàn liên kết tồn kho.
- Kích cỡ: chọn các size cần tạo; biến thể mới có tồn kho 0. Size hiện có được giữ nguyên.
- Giá: nhập giá sale riêng hoặc dùng phần trăm để tính giá sale, đặt lịch. Nhãn phần trăm dùng cơ chế hiển thị giá sale hiện có; không thêm chiến dịch toàn shop hoặc sửa mã giảm giá.
- Đơn hàng: tìm mã đơn/người nhận/điện thoại/vận đơn, lọc trạng thái và ngày.
- Khách hàng: tìm tên/điện thoại; xem lịch sử đơn và số tiền đã thanh toán theo `orders.user_id`, không đối chiếu bằng số điện thoại.

## Dữ liệu và quyền

Đã áp dụng SQL trong `supabase/migrations/20261207103416_admin_product_media_colors.sql` lên dự án `SCARLET_ROSE` qua Dashboard ngày 07/12/2026. CLI đã tạo tên migration. Script được chạy trực tiếp trong SQL Editor; chưa đăng ký nó vào lịch sử `supabase_migrations` của dự án. Không dùng `db push` như migration khởi tạo đầy đủ cho một dự án trống: checkout này không chứa toàn bộ schema lịch sử.

- Thêm `products.video_urls text[]` và `products.color_names jsonb`; không cần bảng video riêng. Tệp nằm trong bucket `store-media`.
- Thêm `save_admin_product(jsonb,bigint,text[])`: lưu sản phẩm và tạo biến thể trong một giao dịch, `SECURITY INVOKER`, kiểm tra vai trò từ `user_roles`, giữ nguyên RLS. `anon` không có quyền gọi; tài khoản đăng nhập vẫn phải là Admin mới được lưu.
- Mở rộng chức năng của Admin hiện tại; không tạo vai trò nhân viên mới hoặc cấp Admin cho tài khoản khác.
- Bucket tăng từ 5 MiB lên 50 MiB, thêm MIME `video/mp4` và `video/webm`, giữ các định dạng ảnh và chính sách tải lên chỉ dành cho Admin.
- Giữ nguyên phí vận chuyển, ngưỡng miễn phí, mã ưu đãi và quy trình COD.

Xác minh trên dự án thật: thao tác lưu dưới vai trò `authenticated` với tài khoản Admin đã chạy được trong giao dịch sau đó `ROLLBACK`; tài khoản không phải Admin bị chặn; RLS trên products/variants/user_roles/storage.objects vẫn bật. Trước/sau giữ nguyên 15 sản phẩm, tổng tồn kho 4.499; phí vận chuyển 10.000đ và ngưỡng miễn phí 0 không thay đổi. API danh mục công khai trả HTTP 200 với hai trường mới.

Security Advisor đã chạy lại: 0 lỗi, 1 cảnh báo `Leaked Password Protection Disabled` thuộc cấu hình Auth, không thuộc thay đổi Admin. Chưa thay đổi cấu hình đăng nhập này. Health Advisor hiển thị 0 lỗi và 0 cảnh báo.

## Kiểm tra

```powershell
npm run check:unused
npm run test:unit
npm run test:admin-db
npm run test:e2e:fixture -- tests/admin.spec.ts tests/refactor.spec.ts tests/store.spec.ts
npm run build
```

`test:admin-db` dùng PostgreSQL nhúng PGlite và dữ liệu cục bộ, không truy cập dự án thật. Nó kiểm tra migration chạy lại, giới hạn media, quyền truy cập, giữ tồn kho và hoàn tác khi tạo biến thể lỗi. Playwright dùng backend thử tại cổng 3101, kiểm tra desktop/mobile/tablet, có thay ảnh từ xa bằng ảnh minh họa. Kiểm thử tải video xác nhận lưu tệp/đường dẫn và điều khiển phát; không xác nhận mọi codec video đều phát được trên mọi thiết bị. Chưa thực hiện đăng nhập Admin và tải tệp thật qua giao diện website sản xuất.

Kết quả: build và kiểm tra TypeScript/unused đạt; 10 unit test đạt; PostgreSQL cục bộ đạt. Playwright: 12 trường hợp Admin, 36 trường hợp storefront và 18 trường hợp hồi quy/ownership đã đạt qua các lần chạy. Ba trường hợp chuyển tài khoản đã được chạy lại cùng ba trường hợp kiểm tra quyền sở hữu sau khi sửa backend thử để từ chối ghi giỏ hàng khi `body.user_id` khác người dùng trong token. Bộ fixture trước đó không mô phỏng kiểm tra này. Mã giỏ hàng sản xuất không thay đổi.

Nguồn tham khảo: [giới hạn Storage](https://supabase.com/docs/guides/storage/uploads/file-limits), [standard uploads](https://supabase.com/docs/guides/storage/uploads/standard-uploads). Video hiện dùng standard upload; với mạng yếu, lỗi tải được báo theo từng tệp và có thể chọn lại để thử. Chưa có tiếp tục tải từ vị trí gián đoạn hoặc tự chuyển mã video.

# Brief thiết kế trang chủ SCARLET ROSE

Trang chủ thương hiệu chuyên thời trang nữ, dùng thiết kế riêng theo phong cách cao cấp đương đại: khoảng thở rộng, ảnh lớn, nền sáng, navy nhận diện và burgundy làm điểm nhấn. IVY moda chỉ là nguồn tham khảo cách tổ chức mua sắm, không dùng bố cục sao chép hoặc ảnh của trang đó.

## Nhận diện và hình ảnh

- Giữ đường nét, tỷ lệ và màu navy #061737 của logo vector được cung cấp. Bản gốc lưu trong assets/brand; bản public được căn lại viewBox để hiển thị rõ.
- Font Brand dùng cho tiêu đề tiếng Anh; nội dung tiếng Việt dùng font hệ thống có đủ dấu và dễ đọc.
- Bộ ảnh thời trang nữ được tạo riêng bằng AI. Giữ ảnh gốc, dùng các bản WebP responsive với kích thước thực; xem SCARLET_ROSE_Image_Assets.md.
- Không tự đặt hotline, địa chỉ, phí ship hoặc thời hạn đổi trả khi chưa có thông tin được xác nhận.

## Phạm vi giao diện hiện tại

Header với danh mục Hàng mới, Đầm, Áo, Quần; tìm kiếm, tài khoản và giỏ hàng. Hero The New Edit; nhóm Fresh perspectives với bộ lọc; hai câu chuyện bộ sưu tập nữ; nội dung thương hiệu; nhóm The essentials; footer thông tin và chính sách. Responsive desktop, tablet và điện thoại.

Tìm kiếm, lọc danh mục, xem nhanh, chọn size và giỏ hàng chạy trên fixtures cục bộ. Tên, giá, ảnh và tồn sản phẩm là dữ liệu minh họa. Giỏ lưu localStorage, chưa giữ kho. Tài khoản chưa kết nối; không mô phỏng thanh toán thành công.

Chức năng nghiệp vụ phải bám docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf và đối chiếu trong docs/architecture/SCARLET_ROSE_Module_Design.md. Không đưa KH08 yêu thích/đánh giá hoặc nhóm mở rộng trang 9 vào bản ra mắt khi chưa được xác nhận.

## Triển khai

Next.js App Router và TypeScript trong apps/web, chia feature catalog, cart, media, storefront và UI dùng chung. React function components và hooks phù hợp frontend; kiến trúc OOP cho backend được giữ trong tài liệu riêng. Supabase chưa kết nối trong bản duyệt giao diện này.

Giao diện được triển khai trực tiếp trong repository theo yêu cầu mới nhất, không phụ thuộc Antigravity. Các lệnh cài dependency, chạy dev, build và tạo lại ảnh được ghi trong README gốc.

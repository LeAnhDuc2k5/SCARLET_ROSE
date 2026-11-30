# SCARLET ROSE

Tài liệu chức năng, kiến trúc và phân chia module cho website thương mại điện tử SCARLET ROSE.

## Phạm vi thiết kế

- Một cửa hàng SCARLET ROSE, một kho trực tuyến.
- Next.js và TypeScript cho website cùng trang quản trị; Supabase làm backend.
- Mốc nghiệm thu dự kiến là 1.000 người đang sử dụng đồng thời. Năng lực thực tế cần được xác nhận bằng kiểm thử tải.
- COD và chuyển khoản cho phiên bản đầu.
- Giữ ảnh mẫu gốc độ phân giải cao; tạo ảnh responsive sắc nét và phân phối qua CDN.
- 17 module nghiệp vụ với quyền sở hữu dữ liệu rõ ràng và worker có thể tăng riêng.

## Tài liệu chính

| Tài liệu | Nội dung |
| --- | --- |
| [Phân chia module](docs/architecture/SCARLET_ROSE_Module_Design.md) | Trách nhiệm, dữ liệu, API dự kiến, sự kiện, phụ thuộc và thứ tự triển khai |
| [Kiến trúc chịu tải và hình ảnh](docs/architecture/SCARLET_ROSE_Kien_truc_chiu_tai_va_hinh_anh.md) | Cache, giao dịch đặt hàng, kho, hàng đợi, ảnh chất lượng cao và mở rộng |
| [Module manifest](docs/architecture/module-manifest.json) | Danh mục module và đối chiếu 28 chức năng ra mắt |
| [Chức năng website bản Word](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.docx) | Bản tiếng Việt để trao đổi với khách hàng |
| [Chức năng website bản PDF](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf) | Bản trình bày để đọc và chia sẻ |

Các bản đặc tả 1.0 và 2.0 được lưu trong docs để tham khảo lịch sử.

## Trạng thái

Đang ở giai đoạn thiết kế. Repository chưa chứa ứng dụng chạy, database migrations hoặc API đã triển khai.

Thứ tự bắt đầu: nền tảng dự án, phân quyền, xử lý ảnh chất lượng cao, sản phẩm và nội dung; tiếp theo là luồng mua hàng, vận hành và kiểm thử tải trước ra mắt.

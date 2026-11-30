# SCARLET ROSE

Thiết kế website thương mại điện tử SCARLET ROSE theo OOP, SOLID và Clean Architecture trong một modular monolith, dùng Supabase làm backend.

## Nguồn chức năng

[PDF chức năng phiên bản 3.0](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf) là nguồn phạm vi nghiệp vụ: 28 mã chức năng ra mắt và các quy tắc trong đủ 10 trang. KH08 cùng các nhóm mở rộng trang 9 chỉ triển khai khi được xác nhận riêng.

- Một thương hiệu, một kho trực tuyến, tiếng Việt và VND.
- Khách mua không cần tài khoản; hỗ trợ COD và chuyển khoản có đối soát.
- Đặt hàng, giữ kho, giao hàng, đổi trả, quản trị và báo cáo theo đúng PDF.
- Mốc kỹ thuật đã thống nhất: 1.000 người đang sử dụng đồng thời; năng lực cần xác nhận bằng kiểm thử tải.
- Giữ bản gốc ảnh mẫu độ phân giải cao, tạo ảnh responsive sắc nét và phân phối qua CDN.

## Cấu trúc mã nguồn dự kiến

```text
apps/
  web/                         Next.js cho khách và quản trị
  worker-media/                Host xử lý ảnh lớn
  worker-jobs/                 Host xử lý công việc nền
packages/
  commerce/src/
    modules/<module>/
      domain/                  Aggregate entity value object policy
      application/             Use case query và repository ports
      infrastructure/          Adapter PostgreSQL Supabase và mapper
      public/                  DTO interface và integration event
      wiring.ts                Lắp module tại composition root
    workflows/                 Giao dịch và quy trình chạm nhiều module
    composition/               Constructor injection và Unit of Work adapters
    shared/                    Kernel nhỏ và hạ tầng dùng chung
  api-contracts/                Hợp đồng HTTP dùng được ở trình duyệt
  ui/                          Thành phần React
supabase/                      Migrations và seed khi triển khai
tests/                         Architecture integration e2e và load
```

Nghiệp vụ nằm trong đối tượng có hành vi và điều kiện hợp lệ; use case nhận interface qua constructor. Module khác chỉ gọi public contract. PlaceOrderWorkflow dùng một Unit of Work cho đơn, giữ kho, lượt mã, payment intent và outbox. React vẫn dùng function component và hook phù hợp Next.js.

## Tài liệu chính

| Tài liệu | Nội dung |
| --- | --- |
| [Kiến trúc OOP](docs/architecture/SCARLET_ROSE_OOP_Architecture.md) | Cây thư mục, SOLID, trách nhiệm class, dependency rule và Unit of Work |
| [Phân chia module](docs/architecture/SCARLET_ROSE_Module_Design.md) | 17 module, class và port dự kiến, 28 mã chức năng cùng trang PDF, 19 nhóm quy tắc |
| [Module manifest](docs/architecture/module-manifest.json) | Dữ liệu máy đọc cho module, workflow, lớp và nguồn chức năng |
| [Kiến trúc chịu tải và hình ảnh](docs/architecture/SCARLET_ROSE_Kien_truc_chiu_tai_va_hinh_anh.md) | Cache, CDN, giao dịch, queue, ảnh nét và mở rộng |
| [Chức năng bản PDF](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf) | Nguồn phạm vi nghiệp vụ |
| [Chức năng bản Word](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.docx) | Bản editable để trao đổi với khách hàng |

Các đặc tả 1.0 và 2.0 trong docs chỉ để tham khảo lịch sử; khi khác nhau ưu tiên PDF v3.0 và thay đổi phạm vi được xác nhận sau đó.

## Trạng thái và thứ tự triển khai

Repository đang ở giai đoạn thiết kế, chưa có ứng dụng chạy hoặc API database đã triển khai. Cây thư mục trên là cấu trúc dự kiến; các tiêu chuẩn kiểm tra mã sẽ được áp dụng khi viết ứng dụng.

Thứ tự bắt đầu: nền tảng và composition root, phân quyền, xử lý ảnh chất lượng cao, sản phẩm và nội dung. Sau đó hoàn thiện luồng mua hàng, đổi trả, hỗ trợ, báo cáo, khôi phục dữ liệu và kiểm thử 1.000 người đồng thời trước ra mắt.

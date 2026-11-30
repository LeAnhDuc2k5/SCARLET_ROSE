# SCARLET ROSE

Website thương mại điện tử chuyên thời trang nữ của SCARLET ROSE. Repository hiện có **trang chủ chạy được** bằng Next.js App Router, React và TypeScript, cùng thiết kế backend Supabase theo OOP, SOLID và Clean Architecture.

Giao diện dùng logo và font thương hiệu được cung cấp, nền sáng, navy và burgundy. Bộ ảnh minh họa được tạo riêng bằng AI, không sử dụng ảnh của IVY moda.

## Chạy code trên máy

Yêu cầu **Node.js 22 trở lên** và **npm 10 trở lên**. Đã kiểm tra trên Node.js 24.21.0 và npm 11.19.0. Chạy các lệnh từ thư mục gốc repository, không chạy bên trong docs.

```powershell
cd C:\SR\SCARLET_ROSE
npm ci
npm run dev
```

Mở **http://127.0.0.1:3000**. Dừng server bằng `Ctrl+C`. Nếu lấy code trên máy khác, thay đường dẫn `cd` bằng nơi clone repository. Lần cài đầu cần Internet để tải dependencies; ứng dụng hiện không cần file `.env` hoặc tài khoản Supabase để xem giao diện.

Kiểm tra kiểu dữ liệu và tạo bản production:

```powershell
npm run typecheck
npm run build
```

Chạy bản production sau khi build; dừng server dev trước để giải phóng cổng 3000:

```powershell
npm run start
```

Nếu cổng 3000 đang được ứng dụng khác sử dụng, chọn cổng khác:

```powershell
npm run dev --workspace @scarlet/web -- --port 3001
```

Khi đó mở http://127.0.0.1:3001. Server mặc định chỉ lắng nghe trên máy cục bộ.

## Đã có trong bản giao diện

- Trang chủ responsive cho desktop và điện thoại, menu mobile, banner chiến dịch, hàng mới, bộ sưu tập, giới thiệu thương hiệu, thiết kế nổi bật và footer.
- Danh mục chỉ dành cho nữ: áo, đầm và quần; lọc danh mục tại trang chủ.
- Tìm kiếm trên dữ liệu demo, hỗ trợ từ khóa tiếng Việt không dấu và trạng thái không có kết quả.
- Xem nhanh sản phẩm, chọn màu và size; yêu cầu chọn size và vô hiệu hóa size hết tồn demo.
- Giỏ hàng demo: thêm, tăng giảm số lượng, xóa, tính tạm tính và lưu lại trong trình duyệt sau khi tải lại trang.
- Hộp thoại thông tin, hỗ trợ bàn phím, đóng bằng Escape và quản lý focus.

**Giới hạn hiện tại:** tên, giá, ảnh và tồn sản phẩm là dữ liệu minh họa. Giỏ lưu bằng localStorage, chưa giữ kho và chưa đồng bộ tài khoản. Đăng nhập chưa kết nối dịch vụ; chưa có API, database Supabase, checkout, thanh toán, đơn hàng, quản trị hoặc worker chạy thật. Đây là bản frontend để duyệt thiết kế, chưa phải hệ thống sẵn sàng bán hàng.

## Ảnh sắc nét và tối ưu tải

Ảnh gốc giữ tại `assets/source-images`. Trang web chỉ tải các biến thể WebP trong `apps/web/public/images`, dùng `srcset`, `sizes` và kích thước pixel thực. Banner được ưu tiên tải; ảnh phía dưới tải lazy. Không phóng lớn file vượt độ phân giải gốc.

Banner hiện có bản 960 và 1536 px, ảnh sản phẩm có bản 480, 960 và 1086 px. Banner 1536 px khoảng 95 KiB; từng ảnh sản phẩm khoảng 11–80 KiB tùy kích thước. Các con số là dung lượng file, không phải cam kết thời gian tải trên mọi mạng. Với ảnh chụp sản phẩm thật độ phân giải cao hơn, bổ sung các mức kích thước tương ứng trong script xử lý ảnh.

Tạo lại ảnh WebP, manifest kích thước và logo đã căn viewBox sau khi thay ảnh gốc:

```powershell
npm run assets
```

Không cần chạy lệnh này ở mỗi lần khởi động vì các bản WebP đã được lưu trong repository. [Nguồn và prompt bộ ảnh](docs/design/SCARLET_ROSE_Image_Assets.md) ghi rõ các ảnh tạo riêng. Pipeline Supabase Storage, CDN và worker ảnh cho production vẫn nằm trong tài liệu kiến trúc, chưa triển khai.

## Cấu trúc hiện có

```text
apps/web/
  public/brand/                Logo vector và font thương hiệu
  public/images/               WebP dùng trên web
  src/app/                     Layout, trang chủ, stylesheet
  src/components/ui/           Thành phần giao diện dùng chung
  src/features/
    catalog/                   Kiểu sản phẩm và dữ liệu demo
    cart/                      Mô hình và state giỏ hàng
    media/                     Responsive image và manifest kích thước
    storefront/                Các phần giao diện trang chủ và hộp thoại
assets/
  brand/                       Logo gốc
  source-images/               Ảnh minh họa gốc
scripts/prepare-assets.mjs     Xử lý ảnh và nhận diện
```

Chỉnh sản phẩm tại `apps/web/src/features/catalog/data/products.ts`, giao diện tại `apps/web/src/features/storefront/components`, màu sắc và responsive tại `apps/web/src/app/globals.css`. Font Brand dùng cho tiêu đề tiếng Anh; nội dung tiếng Việt dùng font hệ thống có đủ dấu.

Frontend sử dụng React function components và hook. Backend dự kiến đặt nghiệp vụ trong các đối tượng có hành vi và điều kiện hợp lệ, use case nhận interface qua constructor; module khác chỉ gọi public contract. Không đồng nhất component React với domain entity.

## Nguồn chức năng và backend dự kiến

[PDF chức năng phiên bản 3.0](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf) là nguồn phạm vi nghiệp vụ: 28 mã chức năng ra mắt và quy tắc trong đủ 10 trang. KH08 cùng các nhóm mở rộng trang 9 chưa triển khai. Trang chủ hiện chỉ là phần giao diện đầu tiên của phạm vi này.

- Một thương hiệu chuyên đồ nữ, một kho trực tuyến, tiếng Việt và VND.
- Khách mua không cần tài khoản; COD và chuyển khoản có đối soát theo PDF.
- Supabase làm backend; 17 module nghiệp vụ theo modular monolith, có host web và worker riêng.
- Mốc thiết kế **1.000 người đang sử dụng đồng thời**, có hướng mở rộng; **chưa kiểm thử tải hoặc xác nhận năng lực thực tế**.

Các thư mục backend sau **chưa được tạo**, là cấu trúc dự kiến:

```text
apps/worker-media/             Xử lý ảnh lớn
apps/worker-jobs/              Công việc nền
packages/commerce/src/
  modules/<module>/
    domain/                    Aggregate, entity, value object, policy
    application/               Use case, query, repository ports
    infrastructure/            Adapter PostgreSQL/Supabase và mapper
    public/                    DTO, interface và integration event
    wiring.ts                  Lắp module tại composition root
  workflows/                   Quy trình và giao dịch qua nhiều module
  composition/                 Constructor injection và Unit of Work
  shared/                      Kernel nhỏ và hạ tầng dùng chung
packages/api-contracts/        Hợp đồng HTTP
packages/ui/                   UI chia sẻ khi có nhiều ứng dụng
supabase/                      Migrations và seed
```

## Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [Brief giao diện](docs/design/SCARLET_ROSE_Homepage_Brief.md) | Nhận diện, bố cục và phạm vi trang chủ nữ |
| [Ảnh minh họa](docs/design/SCARLET_ROSE_Image_Assets.md) | Nguồn và prompt bộ ảnh mới |
| [Kiến trúc OOP](docs/architecture/SCARLET_ROSE_OOP_Architecture.md) | SOLID, class, dependency rule và Unit of Work |
| [Phân chia module](docs/architecture/SCARLET_ROSE_Module_Design.md) | 17 module, 28 mã chức năng và đối chiếu PDF |
| [Module manifest](docs/architecture/module-manifest.json) | Module, workflow, nguồn chức năng và trạng thái triển khai |
| [Kiến trúc chịu tải và hình ảnh](docs/architecture/SCARLET_ROSE_Kien_truc_chiu_tai_va_hinh_anh.md) | Cache, CDN, queue, giao dịch và mở rộng |
| [Chức năng PDF](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf) | Nguồn nghiệp vụ chính |
| [Chức năng Word](docs/SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.docx) | Bản editable trao đổi với khách hàng |

Các đặc tả 1.0 và 2.0 trong docs chỉ để tham khảo lịch sử. Khi khác nhau, ưu tiên PDF v3.0 và thay đổi phạm vi được xác nhận sau đó.

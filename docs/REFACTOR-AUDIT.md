# Audit và phương án refactor

## Phạm vi và hiện trạng

Đã đọc toàn bộ mã ứng dụng, cấu hình, kiểm thử và ghi chú phát hành. Không có Git trong thư mục nhận được. Bản đối chiếu nguồn trước chỉnh sửa được lưu cục bộ trong `.refactor/baseline.json`, không chứa `.env` hay dữ liệu khách hàng.

Trước refactor:

```text
app/
  [[...slug]]/page.tsx       # route, metadata, kiểm tra nội dung
  admin/page.tsx            # quyền, dữ liệu, validation, mọi tab quản trị
  components/
    store.tsx              # phiên, lưu trữ, cart, checkout, catalog và modal
    account.tsx            # auth, profile, addresses và form
    orders.tsx             # model, trạng thái, query, UI
    cms-admin.tsx           # query, state, form CMS
    commerce-admin.tsx      # query, state, coupon và shipping
    editorial.tsx          # nội dung dự phòng và UI
    ...                    # header, footer, logo, upload, product card
  lib/{auth,catalog,cms,site}.ts
  data.ts                  # model suy ra từ fixture, ảnh và tiền tệ
  globals.css              # toàn bộ visual system
tests/store.spec.ts
```

Các file cần ưu tiên: store 1.162 dòng, admin 791, account 368, CMS 312, commerce 253. CSS 2.550 dòng được đánh giá nhưng giữ nguyên: thứ tự cascade, breakpoint và animation cần ổn định; không chia chỉ để giảm dòng. File `data.ts` chỉ 14 dòng nhưng nhiều dữ liệu bị nén, model đang phụ thuộc fixture. Route, CMS service, navigation và metadata cũng bị nén, gây khó review.

## Phụ thuộc và ràng buộc

- Route server gọi catalog/CMS bằng publishable key, sau đó truyền dữ liệu sang Store client. Giữ nguyên bộ lọc active/category, no-store, timeout và HTTP 404.
- Client dùng một Supabase instance có phiên người dùng; RLS và RPC là biên kiểm soát dữ liệu. Không đổi schema, grants, role, RPC hay tham số.
- Cart khách dùng `fashion-cart`/`fashion-fav`; cart đăng nhập dùng `customer_state`, không tự gộp. Giữ scope theo tài khoản, cleanup effect và debounce 250ms.
- Checkout dùng `quote_checkout` và `place_order_v09`, kiểm tra total tại DB, request UUID, khóa submit và loại quote cũ bằng sequence. Giữ nguyên hành vi.
- Admin đọc role trước dữ liệu; cập nhật đơn bằng `set_order_status` và `update_cod_order`. Không chuyển tính tồn kho/giá sang client.
- Header/footer/card/OrderDetails/MediaUpload hiện có phải được tái sử dụng.
- Không có script lint, cấu hình ESLint hoặc unit test; có 12 ca Playwright trên hai viewport. Kiểm thử đăng nhập và ghi DB thật không có fixture staging.

## Cấu trúc dự kiến

```text
app/
  [[...slug]]/page.tsx
  admin/page.tsx
  features/
    storefront/   # orchestration và homepage
    catalog/      # model, listing, detail, gallery, lựa chọn sản phẩm
    cart/         # model, persistence, hook, drawer và lines
    checkout/     # quote/place service, hook và form/tổng đơn
    account/      # auth/profile/address service, hook và UI
    orders/       # model, trạng thái, service và details/list
    admin/        # quyền, tải dữ liệu, hook, product/inventory/dashboard/customer tabs
    cms/          # model, service, editor theo loại nội dung
    commerce/     # coupon, shipping và form
  components/     # UI dùng chung: header/footer/logo/upload
  lib/            # Supabase client, server fetch, site config và helper dùng chung
```

Ưu tiên tách nguyên khối JSX để giữ cấu trúc DOM; tách hook theo lifecycle/nghiệp vụ, service theo bảng/RPC, validation thuần cho sản phẩm. Đổi setter và biến khó hiểu sang tên có nghĩa. Không thêm thư viện runtime. Giữ route hiện tại làm entry point, cập nhật import trực tiếp theo chủ sở hữu feature.

## Các vấn đề sẵn có cần ghi nhận

- Tạo sản phẩm rồi tạo biến thể là hai lần ghi, chưa atomic; không thay đổi trong refactor.
- UUID đặt hàng chỉ nằm trong bộ nhớ; reload chưa giữ idempotency key.
- Chưa có generated Database types/schema trong repo; không tự đoán RLS hoặc cấu trúc RPC.
- Các chính sách, ảnh và dữ liệu fallback chứa nội dung demo; không tự thay vì sẽ đổi nghiệp vụ/nội dung.
- Full auth, RLS, đồng thời tồn kho, hoàn tồn và email cần môi trường staging và tài khoản kiểm thử.

## Cách xác minh

Chạy typecheck, build và các test Playwright trước/sau. Lint chỉ báo đúng khả năng cấu hình hiện có, không gọi kiểm tra kiểu là ESLint. Thêm regression có ý nghĩa cho việc chuyển module: hợp đồng RPC, scope cart, quote lỗi thời và validation; dùng mock/fixture để tránh ghi DB thật. Đối chiếu CSS, dữ liệu fallback và truy vấn với bản nguồn gốc, kiểm tra các breakpoint bằng Playwright. Báo cáo phân biệt rõ kiểm tra tự động đã chạy và acceptance còn cần staging.

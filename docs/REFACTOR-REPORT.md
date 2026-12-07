# Báo cáo audit và refactor — 04/12/2026

## Kết quả và giới hạn

Đã refactor trực tiếp ứng dụng theo feature; tách component, hook, service, model, constants và các hàm nghiệp vụ thuần. Không thêm dependency; package-lock không đổi. Route, payload RPC, storage key và cấu trúc dữ liệu lưu trữ được giữ nguyên. Không chạy migration, sửa RLS, grants hoặc dữ liệu trên Supabase. Không triển khai production.

CSS giữ nguyên từng byte (SHA-256: `d77df00a88320b5c9b164d627782569ce835fb16b493c6d6eabc481b55770bfd`). Đối chiếu AST xác nhận 825 phần tử/thuộc tính JSX tĩnh và 316 đoạn chữ UI không đổi. Không có vòng phụ thuộc trong đồ thị import cục bộ. Không có khai báo `any` tường minh trong mã ứng dụng. SDK Supabase vẫn chưa có generated Database types vì repository không cung cấp schema.

Thư mục đầu vào không có Git. Bản nguồn đối chiếu được giữ tại `.refactor/baseline.json`; không chứa env hoặc dữ liệu khách hàng. Thư mục này được loại khỏi TypeScript và Git. Các đường dẫn cũ chỉ được bỏ sau khi đợt tách component vượt qua typecheck; bản đối chiếu vẫn được giữ để kiểm tra hồi quy.

## Cấu trúc trước

```text
app/
  [[...slug]]/page.tsx
  admin/{page,layout}.tsx
  components/
    store.tsx                 # UI + session + cart + checkout + catalog
    account.tsx               # auth + profile + address + UI
    orders.tsx                # model + constants + query + UI
    cms-admin.tsx             # CMS query + state + forms
    commerce-admin.tsx        # coupon + shipping + query + UI
    editorial.tsx             # fallback content + UI
    product-card.tsx
    navigation.ts             # legacy, không còn được import
    store-header.tsx, store-footer.tsx, brand-logo.tsx, media-upload.tsx
  lib/{auth,catalog,cms,site}.ts
  data.ts                     # fixture + model + media + format
  globals.css
tests/store.spec.ts
```

## Cấu trúc sau và trách nhiệm

```text
app/
  [[...slug]]/page.tsx        # server entry, metadata và notFound
  admin/page.tsx             # entry re-export
  features/
    storefront/               # shell, page selection, view state, home và route validation
    catalog/                  # Product/Variant, selectors, server catalog, listing/detail/modal/card
    cart/                     # CartLine, scope/session/persistence, totals, drawer và lines
    checkout/                 # quote/place RPC boundary, quote lifecycle, submit guard và UI COD
    account/                  # auth/profile/address queries, hook, account và address book
    orders/                   # Order, status constants, service, hook, list và reusable details
    admin/                    # role gate, data orchestration, validation và các tab nghiệp vụ
    cms/                      # CMS types, public/admin services, editors, editorial và media
    commerce/                 # coupon/shipping types, service, hook và UI
  components/                 # header/footer/logo/upload dùng chung
  lib/                        # Supabase client/server fetch, currency/date format, site config
  globals.css                 # nguyên trạng
tests/
  store.spec.ts               # 12 ca cũ, nguyên trạng
  refactor.spec.ts            # account scope, role gate, quote, RPC, admin tabs
  visual.spec.ts              # so sánh với baseline gốc khi có
  catalog-fixture.ts          # fixture cũ, không nằm trong bundle ứng dụng
  support/                    # backend giả lập và TypeScript loader cho Node test
  unit/domain.test.cjs
playwright.fixture.config.ts
```

| Module | Trách nhiệm và phụ thuộc |
| --- | --- |
| storefront | Kết hợp cart/checkout/catalog; reset state theo URL, carousel, Escape, scroll lock; render các trang và overlay. |
| catalog | Model sản phẩm/biến thể độc lập fixture; chọn danh sách, search không dấu, filter/sort; đọc catalog công khai và áp dụng sale window hiện tại. |
| cart | Tách khách và tài khoản bằng scope; giữ fashion-cart/fashion-fav, lọc sản phẩm cũ, debounce 250ms và cleanup effect; helper thêm dòng/tổng tiền không mutate đầu vào. |
| checkout | Giữ quote sequence, UUID trong bộ nhớ, expected total và khóa submit bằng ref; service giữ nguyên quote_checkout/place_order_v09. |
| account | Đăng ký, đăng nhập, reset, profile, địa chỉ và role lookup; giữ redirect và kiểm tra mật khẩu 12 ký tự như cũ. |
| orders | Dùng chung status labels/transitions và OrderDetails cho customer/admin; query customer vẫn lọc user_id; admin dùng RPC trạng thái/COD cũ. |
| admin | Kiểm tra getUser rồi role trước khi load; giữ generation/cleanup; mỗi tab là một component; validation sản phẩm được kiểm thử độc lập. |
| cms | Phân biệt public read với admin CRUD; giữ active filter, sort, fallback nội dung và settings; footer đọc policies từ data module thay vì UI module. |
| commerce | Giữ quản lý coupon và shipping COD; dùng chung helper datetime-local với product form. |
| lib/components | Chỉ chứa hạ tầng và UI dùng chung; không tạo abstraction hoặc dependency mới cho các handler nhỏ. |

## Độ dài các file lớn

Đếm số dòng vật lý, gồm dòng trống, bỏ newline cuối. Các số sau chỉ là entry/component tương ứng; phần logic đã chuyển được liệt kê riêng, không có tuyên bố giảm tổng LOC theo tỷ lệ này.

| File trước | Dòng trước | File tương ứng sau | Dòng sau | Phần đã tách |
| --- | ---: | --- | ---: | --- |
| `app/components/store.tsx` | 1162 | [app/features/storefront/store.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/store.tsx) | 124 | store-content, home, use-storefront, catalog UI, cart hook/UI, checkout hook/service/UI |
| `app/admin/page.tsx` | 791 | [app/features/admin/admin-page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/admin-page.tsx) | 192 | use-admin, product-validation, service, dashboard/product/inventory/order/history/customer tabs; route entry còn 1 dòng |
| `app/components/account.tsx` | 368 | [app/features/account/account.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/account.tsx) | 210 | use-account, address-book, service, types |
| `app/components/cms-admin.tsx` | 312 | [app/features/cms/cms-admin.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/cms-admin.tsx) | 84 | use-cms-admin, category/content/settings editor, admin-service và types |
| `app/components/commerce-admin.tsx` | 253 | [app/features/commerce/commerce-admin.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/commerce-admin.tsx) | 102 | use-commerce-admin, coupon-form, service và types |
| `app/components/orders.tsx` | 209 | [app/features/orders/customer-orders.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/customer-orders.tsx) | 85 | order-details, use-customer-orders, service, constants, types |
| `app/globals.css` | 2550 | `app/globals.css` | 2550 | Giữ nguyên cascade, breakpoint, màu, font và animation; không chia máy móc |

Tất cả file TypeScript/TSX trong app sau refactor đều dưới 250 dòng. Những file rất ngắn là model/constants/service có chủ sở hữu rõ ràng hoặc entry do Next.js yêu cầu.

## Bảo toàn nghiệp vụ và security boundary

- Vẫn chỉ COD. Không thêm cổng thanh toán hoặc tính giá/tồn kho thay DB.
- Giữ tên RPC và các key p_request, p_lines, p_coupon, p_expected_total, p_order, p_status, p_tracking, p_paid cùng thông tin người nhận. Giữ select fields, điều kiện user_id, active/category, order và limit hiện tại.
- Dùng cùng Supabase client và publishable key; giữ auth listener/unsubscribe, role check và scope tài khoản. Không dùng service-role key hoặc đường truy cập bypass RLS.
- Không gộp guest cart vào tài khoản. UUID thử lại, khóa submit, xóa cart và điều hướng sau đặt hàng giữ nguyên.
- Quản trị vẫn không xóa vĩnh viễn; bỏ màu đang có biến thể vẫn bị chặn; variant mới stock=0; hủy đơn và COD vẫn đi qua RPC.
- Giữ 404, metadata private noindex, canonical, sitemap, robots và các HTTP security header hiện có.

## Kiểm chứng

### TypeScript

`npm run typecheck`: đã qua. `npm run check:unused`: đã qua, kiểm tra thêm noUnusedLocals/noUnusedParameters trên app và test.

### Lint

`npm run lint` đã được thử và trả về Missing script: lint. Dự án đầu vào không có ESLint/config lint hoặc dependency tương ứng. Không thêm thư viện chỉ để có một kết quả lint hình thức; check:unused là kiểm tra bổ sung bằng TypeScript, không được gọi là ESLint. Build có bước “Linting and checking validity of types”, nhưng không coi đó là bằng chứng đã chạy một ruleset ESLint.

### Build

`npm run build`: build production cuối đã qua trên Next.js 15.5.29 sau khi dừng máy chủ E2E. Type validation, static page generation và build traces đều hoàn tất; route map giữ nguyên. Build gốc và build trung gian cũng đã qua. Log cuối được giữ tại `.refactor/final-build.log`. First Load JS catch-all: 173 kB (gốc 171 kB); admin: 165 kB (gốc 165 kB). Không có thay đổi dependency.

### Unit testing

`npm run test:unit`: 7/7 qua. Bao phủ search/category/sale/favorite, filter/sort không mutate, identity dòng giỏ hàng, validation sản phẩm/màu biến thể, routes/CMS fallback, trạng thái đơn và catalog query/sale boundaries/error. Dùng Node test runner và TypeScript hiện có; không thêm framework.

### E2E và regression

Bản gốc: 36/36 lượt của 12 test hiện có trên desktop/mobile/tablet đã qua với fixture cục bộ. Bổ sung 5 test × 3 viewport cho scope cart hai tài khoản/guest, customer bị chặn admin, đọc các tab admin, quote lỗi thời và RPC/double-submit. Các test chỉ dùng dữ liệu giả; không ghi database thật.

Đối chiếu visual: 9 route × 3 viewport, so sánh DOM class/text, vị trí/kích thước và computed color/background/font size/weight/line-height/display/radius/padding/margin. Public logo/font giữ nguyên; ảnh HTTPS được thay bằng cùng placeholder trong cả hai bản, carousel/reduced motion được cố định. Đây là kiểm tra layout/typography có kiểm soát, không phải cam kết pixel-perfect cho mọi dữ liệu/ảnh hoặc mọi trình duyệt. Screenshot nằm trong .refactor; test visual tự skip nếu không có baseline cục bộ.

`npm run test:e2e:fixture`: **54/54 qua**, không skip, không flaky, không lỗi ngoài dự kiến; thời gian khoảng 117 giây. Gồm 36 lượt của test cũ, 15 lượt kiểm tra hành vi bổ sung và 3 lượt visual, mỗi lượt visual đối chiếu 9 route: tổng 27 tổ hợp trang/kích thước đều khớp baseline. JSON kết quả ở `.refactor/refactored-e2e.json`, screenshot ở `.refactor/refactored-test-results/`. Đã xem thêm screenshot trang sản phẩm mobile. Một selector admin trùng tên và bản fixture thiếu public assets đã được sửa trong quá trình kiểm chứng; không sửa UI ứng dụng để làm test qua.

### Đối chiếu tĩnh và phụ thuộc

`node .refactor/verify.cjs`: CSS nguyên byte; 825 static JSX signatures, 316 UI text segments bằng bản gốc; 0 import cycle. Xác nhận package-lock và test store.spec.ts không đổi. Legacy navigation không có import đã được xóa sau kiểm tra phụ thuộc.

## Chạy lại

```powershell
npm run typecheck
npm run check:unused
npm run test:unit
npm run test:e2e:fixture
npm run build
```

Fixture config dùng Chrome giống cấu hình cũ, cổng 3100/3101; so sánh gốc dùng 3200/3201. Cần cho phép localhost/socket và Chrome subprocess trong môi trường sandbox. Lệnh live cũ `npm run test:e2e` vẫn giữ, cần mạng/config Supabase; không chạy các test refactor có ghi dữ liệu nếu không dùng fixture.

Để tạo lại baseline từ bản lưu trong workspace: `$env:REFACTOR_BASELINE='1'; npm run test:e2e:fixture`, sau đó xóa biến môi trường này trước khi chạy bản mới. Snapshot gốc chỉ là bằng chứng cục bộ, không đưa vào repository. Báo cáo này không chứa secret hoặc customer data.

## Vấn đề còn lại cần staging/cải thiện riêng

- Chưa kiểm chứng RLS thật, customer isolation tại DB, race tồn kho, hoàn tồn khi hủy, coupon hết hạn, thay đổi giá giữa quote/place, Auth email/SMTP và Storage policy trên staging. Fixture xác minh hành vi frontend/hợp đồng request, không thay thế các kiểm tra này.
- Tạo sản phẩm và biến thể chưa atomic; lỗi bước hai vẫn dùng thông báo xử lý lại như cũ. Không đổi transaction/database trong refactor.
- Idempotency key đặt hàng chỉ giữ trong bộ nhớ; reload chưa tái sử dụng key. Không tự thay đổi nghiệp vụ để sửa trong lần này.
- Chưa có generated Supabase Database types; SDK mặc định vẫn có vùng kiểu lỏng dù không dùng explicit any trong app.
- Thiếu lint ruleset/CI; nên thiết lập ESLint và staging acceptance ở công việc riêng phù hợp tiêu chuẩn repo.
- Nội dung policy demo, ảnh tham chiếu và cấu hình vận hành cần review theo hướng dẫn phát hành cũ; không tự đổi copy/UI.
- CSS monolithic được giữ có chủ đích. Chỉ nên tách sau khi có visual coverage rộng hơn, giữ thứ tự cascade.

## File tạo mới (66 trong app)

- [app/features/account/account.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/account.tsx)
- [app/features/account/address-book.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/address-book.tsx)
- [app/features/account/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/service.ts)
- [app/features/account/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/types.ts)
- [app/features/account/use-account.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/account/use-account.ts)
- [app/features/admin/admin-dashboard.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/admin-dashboard.tsx)
- [app/features/admin/admin-page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/admin-page.tsx)
- [app/features/admin/customer-table.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/customer-table.tsx)
- [app/features/admin/inventory-panel.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/inventory-panel.tsx)
- [app/features/admin/order-panel.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/order-panel.tsx)
- [app/features/admin/product-form.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/product-form.tsx)
- [app/features/admin/product-table.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/product-table.tsx)
- [app/features/admin/product-validation.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/product-validation.ts)
- [app/features/admin/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/service.ts)
- [app/features/admin/stock-history.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/stock-history.tsx)
- [app/features/admin/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/types.ts)
- [app/features/admin/use-admin.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/admin/use-admin.ts)
- [app/features/cart/cart-drawer.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/cart-drawer.tsx)
- [app/features/cart/cart-lines.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/cart-lines.tsx)
- [app/features/cart/cart-utils.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/cart-utils.ts)
- [app/features/cart/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/service.ts)
- [app/features/cart/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/types.ts)
- [app/features/cart/use-cart.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cart/use-cart.ts)
- [app/features/catalog/constants.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/constants.ts)
- [app/features/catalog/product-card.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/product-card.tsx)
- [app/features/catalog/product-detail.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/product-detail.tsx)
- [app/features/catalog/product-lightbox.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/product-lightbox.tsx)
- [app/features/catalog/product-listing.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/product-listing.tsx)
- [app/features/catalog/quick-add.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/quick-add.tsx)
- [app/features/catalog/selectors.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/selectors.ts)
- [app/features/catalog/server-service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/server-service.ts)
- [app/features/catalog/size-guide.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/size-guide.tsx)
- [app/features/catalog/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/catalog/types.ts)
- [app/features/checkout/checkout-page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/checkout/checkout-page.tsx)
- [app/features/checkout/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/checkout/service.ts)
- [app/features/checkout/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/checkout/types.ts)
- [app/features/checkout/use-checkout.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/checkout/use-checkout.ts)
- [app/features/cms/admin-service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/admin-service.ts)
- [app/features/cms/category-editor.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/category-editor.tsx)
- [app/features/cms/cms-admin.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/cms-admin.tsx)
- [app/features/cms/content-editor.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/content-editor.tsx)
- [app/features/cms/content.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/content.ts)
- [app/features/cms/editorial.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/editorial.tsx)
- [app/features/cms/media.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/media.ts)
- [app/features/cms/server-service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/server-service.ts)
- [app/features/cms/settings-editor.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/settings-editor.tsx)
- [app/features/cms/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/types.ts)
- [app/features/cms/use-cms-admin.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/cms/use-cms-admin.ts)
- [app/features/commerce/commerce-admin.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/commerce-admin.tsx)
- [app/features/commerce/coupon-form.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/coupon-form.tsx)
- [app/features/commerce/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/service.ts)
- [app/features/commerce/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/types.ts)
- [app/features/commerce/use-commerce-admin.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/commerce/use-commerce-admin.ts)
- [app/features/orders/constants.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/constants.ts)
- [app/features/orders/customer-orders.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/customer-orders.tsx)
- [app/features/orders/order-details.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/order-details.tsx)
- [app/features/orders/service.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/service.ts)
- [app/features/orders/types.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/types.ts)
- [app/features/orders/use-customer-orders.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/orders/use-customer-orders.ts)
- [app/features/storefront/home-page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/home-page.tsx)
- [app/features/storefront/routes.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/routes.ts)
- [app/features/storefront/store-content.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/store-content.tsx)
- [app/features/storefront/store.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/store.tsx)
- [app/features/storefront/use-storefront.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/features/storefront/use-storefront.ts)
- [app/lib/format.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/lib/format.ts)
- [app/lib/supabase-server.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/lib/supabase-server.ts)

Các file hỗ trợ mới: `playwright.fixture.config.ts`, `tests/catalog-fixture.ts`, `tests/refactor.spec.ts`, `tests/visual.spec.ts`, `tests/support/register-typescript.cjs`, `tests/support/start-fixture-server.cjs`, `tests/unit/domain.test.cjs`, `docs/REFACTOR-AUDIT.md`, `docs/REFACTOR-REPORT.md`. Công cụ/snapshot trong .refactor là bằng chứng cục bộ đã ignore.

## File chỉnh sửa (11 trong app)

- [app/admin/layout.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/admin/layout.tsx)
- [app/admin/page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/admin/page.tsx)
- [app/components/media-upload.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/components/media-upload.tsx)
- [app/components/store-footer.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/components/store-footer.tsx)
- [app/components/store-header.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/components/store-header.tsx)
- [app/layout.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/layout.tsx)
- [app/lib/auth.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/lib/auth.ts)
- [app/lib/site.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/lib/site.ts)
- [app/robots.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/robots.ts)
- [app/sitemap.ts](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/sitemap.ts)
- [app/[[...slug]]/page.tsx](C:/Users/leanh/Downloads/scarlet-rose-v1.0-rc2/fashion-store/app/[[...slug]]/page.tsx)

Ngoài app: `package.json` thêm script kiểm tra, `tsconfig.json` loại snapshot khỏi compilation, `.gitignore` loại snapshot/artifact, `next.config.ts` chỉ định dạng, `README.md` thêm chỉ dẫn refactor. Không thêm/bỏ dependency.

## File cũ đã bỏ (11)

- `app/components/account.tsx`
- `app/components/cms-admin.tsx`
- `app/components/commerce-admin.tsx`
- `app/components/editorial.tsx`
- `app/components/navigation.ts`
- `app/components/orders.tsx`
- `app/components/product-card.tsx`
- `app/components/store.tsx`
- `app/data.ts`
- `app/lib/catalog.ts`
- `app/lib/cms.ts`

Chức năng các file cũ đã chuyển sang feature tương ứng. Riêng navigation.ts là dữ liệu menu legacy không còn được import; fixture catalog cũ chuyển vào tests.

## Kích thước đầy đủ của các module mới

### storefront

- `app/features/storefront/home-page.tsx`: 147 dòng
- `app/features/storefront/routes.ts`: 31 dòng
- `app/features/storefront/store-content.tsx`: 156 dòng
- `app/features/storefront/store.tsx`: 124 dòng
- `app/features/storefront/use-storefront.ts`: 172 dòng

### catalog

- `app/features/catalog/constants.ts`: 3 dòng
- `app/features/catalog/product-card.tsx`: 81 dòng
- `app/features/catalog/product-detail.tsx`: 209 dòng
- `app/features/catalog/product-lightbox.tsx`: 46 dòng
- `app/features/catalog/product-listing.tsx`: 141 dòng
- `app/features/catalog/quick-add.tsx`: 84 dòng
- `app/features/catalog/selectors.ts`: 45 dòng
- `app/features/catalog/server-service.ts`: 26 dòng
- `app/features/catalog/size-guide.tsx`: 46 dòng
- `app/features/catalog/types.ts`: 27 dòng

### cart

- `app/features/cart/cart-drawer.tsx`: 28 dòng
- `app/features/cart/cart-lines.tsx`: 93 dòng
- `app/features/cart/cart-utils.ts`: 16 dòng
- `app/features/cart/service.ts`: 16 dòng
- `app/features/cart/types.ts`: 8 dòng
- `app/features/cart/use-cart.ts`: 116 dòng

### checkout

- `app/features/checkout/checkout-page.tsx`: 175 dòng
- `app/features/checkout/service.ts`: 5 dòng
- `app/features/checkout/types.ts`: 8 dòng
- `app/features/checkout/use-checkout.ts`: 76 dòng

### account

- `app/features/account/account.tsx`: 210 dòng
- `app/features/account/address-book.tsx`: 78 dòng
- `app/features/account/service.ts`: 44 dòng
- `app/features/account/types.ts`: 8 dòng
- `app/features/account/use-account.ts`: 138 dòng

### orders

- `app/features/orders/constants.ts`: 20 dòng
- `app/features/orders/customer-orders.tsx`: 85 dòng
- `app/features/orders/order-details.tsx`: 60 dòng
- `app/features/orders/service.ts`: 25 dòng
- `app/features/orders/types.ts`: 26 dòng
- `app/features/orders/use-customer-orders.ts`: 27 dòng

### admin

- `app/features/admin/admin-dashboard.tsx`: 75 dòng
- `app/features/admin/admin-page.tsx`: 192 dòng
- `app/features/admin/customer-table.tsx`: 35 dòng
- `app/features/admin/inventory-panel.tsx`: 77 dòng
- `app/features/admin/order-panel.tsx`: 112 dòng
- `app/features/admin/product-form.tsx`: 93 dòng
- `app/features/admin/product-table.tsx`: 97 dòng
- `app/features/admin/product-validation.ts`: 22 dòng
- `app/features/admin/service.ts`: 59 dòng
- `app/features/admin/stock-history.tsx`: 33 dòng
- `app/features/admin/types.ts`: 14 dòng
- `app/features/admin/use-admin.ts`: 213 dòng

### cms

- `app/features/cms/admin-service.ts`: 46 dòng
- `app/features/cms/category-editor.tsx`: 67 dòng
- `app/features/cms/cms-admin.tsx`: 84 dòng
- `app/features/cms/content-editor.tsx`: 107 dòng
- `app/features/cms/content.ts`: 55 dòng
- `app/features/cms/editorial.tsx`: 182 dòng
- `app/features/cms/media.ts`: 5 dòng
- `app/features/cms/server-service.ts`: 17 dòng
- `app/features/cms/settings-editor.tsx`: 50 dòng
- `app/features/cms/types.ts`: 29 dòng
- `app/features/cms/use-cms-admin.ts`: 111 dòng

### commerce

- `app/features/commerce/commerce-admin.tsx`: 102 dòng
- `app/features/commerce/coupon-form.tsx`: 84 dòng
- `app/features/commerce/service.ts`: 35 dòng
- `app/features/commerce/types.ts`: 16 dòng
- `app/features/commerce/use-commerce-admin.ts`: 59 dòng

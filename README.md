# v0.5.1 — Women only

Chỉ bán thời trang nữ. Catalog lọc category=Nữ; sản phẩm nam được ẩn bằng active=false và RLS. Menu, footer, New Arrival, bảng size và dữ liệu giỏ hàng cũ được cập nhật.

# Fashion Store v0.2
Independent Next.js fashion storefront prototype. Extract to a NEW directory to preserve your v0.1 edits. Run in PowerShell:

```
npm install
npm run dev
```

Visit http://localhost:3000. For validation:

```
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Stop the development server before production build. Tests use demo data and never contact a payment or authentication service. Screenshots are generated under test-results. No baseline pixel comparison is claimed.

Changes: extra product samples, scrollable home product strip, search normalization and query URL, category/color filters, product thumbnail gallery, sample size table, related items, mobile expandable navigation, checkout summary, local demo order creation and lookup, account form layouts (authentication not connected). Cart and favorites retain v0.1 storage keys. Demo order stores only code, date and total, not shipping details or passwords. Child catalog remains empty. Colors and sizes are mock data, not verified stock. Shipping and payment are not implemented. Backend and admin are pending. Reference image URLs may change; replace all with authorized assets prior to publication. No original website source or official branding copied into project. Exact visual matching not verified. TypeScript transpilation syntax checked, full dependency-aware build and E2E require local execution.

## v0.3 – UI refinement
- Header grid centered on desktop, adjusted search height and spacing.
- Separate navigation data; category links filter sample data by type.
- Mobile filter toggle, image lightbox, Escape to dismiss, reduced-motion support.
- Sale route currently uses a sample price threshold, not an actual discount campaign.
- Reference screenshot is the user's v0.2 localhost image; no verified live pixel-diff yet.
- Run `npm run build` and `npm run test:e2e` locally. No backend or real authentication added.

## v0.4
Editorial routes: /lookbook, /lookbook/beyond-effortless, /lifestyle, /lifestyle/phoi-do-cong-so, /about, /about/chinh-sach-doi-tra, /lien-he. Original demo editorial text and policies, not actual store terms. Unknown routes show an error screen (HTTP status remains 200 due to client routing). Homepage carousel has manual controls. No new dependencies. Run npm install, npm run build, npm run test:e2e. Actual visual matching and backend remain pending.

## v0.5 — SCARLET ROSE catalog
- Supabase project SCARLET_ROSE: three catalog tables created remotely, seeded with 15 reference products and 225 synthetic variants (20 units each, not actual inventory).
- `.env.local` includes the project's public publishable key, not a secret/service-role key. Do not commit local env files.
- `npm install`, `npm run dev`, `npm run build`; no new dependency. The server reads live active products using PostgREST, no silent mock fallback. Missing configuration/network errors show an explicit error page.
- Product names, prices, colors and image URLs are fetched from the database. Banners and editorial content remain local. Cart, checkout and account remain demo-only; variants are database groundwork and not yet enforced by checkout. Reference images require appropriate rights before commercial use.
- Test: modify a sample product price in Supabase Table Editor and reload the catalog; revert after testing. Test detail/search/cart, then run `npm run test:e2e`. Browser integration tests require network access and the configured project.

## v0.6 – Authentication
- `npm install` installs pinned Supabase JS SDK. Existing `.env.local` includes public URL/publishable key (not service role).
- Supabase Authentication > URL Configuration: set Site URL to http://localhost:3000 for local development; allow http://localhost:3000/customer/account and http://localhost:3000/customer/reset. Add exact production URLs when deploying. Enable Email provider and confirmation; configure SMTP for real customer email delivery.
- Customer account: register, verify email, login, reset/change password, profile, add/delete address, logout. Role is read-only; missing role means customer; admins are assigned manually by database administrator. No admin UI yet.
- Signed-in cart/wishlist use customer_state with RLS; guest cart stays separate, no automatic merge. Demo checkout is NOT a real order, stock and pricing must be enforced server-side in a later release.
- Test two accounts, reload, switch accounts, verify isolation. Verify confirmation/reset links with email delivery. Build and E2E not executed in authoring environment.

## v0.7 — Admin Dashboard

Mở `/admin` sau khi đăng nhập. Cấp quyền cho đúng UUID của tài khoản chủ cửa hàng bằng SQL Editor (chỉ chạy bởi chủ project):

```sql
insert into public.user_roles(user_id, role)
values ('UUID_CUA_TAI_KHOAN_CHU_CUA_HANG', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Lấy UUID tại Authentication > Users. Không cấp quyền cho tài khoản khách. RLS kiểm tra bảng user_roles khi đọc hồ sơ và ghi catalog. Sản phẩm mới mặc định ẩn; tồn kho mặc định 0. Giá và tồn kho cập nhật thật; checkout vẫn demo. Chỉ dùng URL ảnh có quyền sử dụng. Không có xóa vĩnh viễn hoặc doanh thu giả. Chưa triển khai quản lý đơn hàng, banner, coupon, danh mục con và upload Storage. Nếu tạo biến thể lỗi sau khi lưu sản phẩm, mở lại sản phẩm và lưu để bổ sung biến thể còn thiếu.

## v0.8 — Orders and inventory
- Login checks user_roles and routes admin to /admin, customers to /customer/account.
- Checkout requires login, COD only; shipping fees not yet calculated. Orders use place_order RPC with server-side prices, inventory locks and atomic writes. Order status changes use set_order_status RPC. Cancellation before shipping restores stock. Stock history records changes after this migration.
- Orders are visible at /customer/orders and /donhang/<UUID>; admin Orders and Stock History tabs use RLS.
- Remote migrations orders_inventory_v08 and stock_history_v08 have been applied to SCARLET_ROSE. No need to rerun them on that project.
- Test with non-production data: check admin redirect, customer access denial, create order, verify stock and history, cancel and check stock restored, verify other customer cannot read order. Do not use real customer details in tests.
- Remaining: production build/E2E, real shipping and payment, product storage, categories/collections/banners/coupons, atomic product editing, checkout retry across reloads, stock availability UX. Existing demo orders are not migrated. Guest carts are separate.

## v0.8.1 — CMS
Migration catalog_cms_v081 đã áp dụng trên SCARLET_ROSE. Admin → Nội dung & danh mục: quản lý danh mục nữ, banner, bộ sưu tập, bài viết và cài đặt. Upload ảnh JPEG/PNG/WebP tối đa 5 MB. Sản phẩm có SKU, mô tả, danh mục con. Nội dung mẫu vẫn được dùng khi chưa có nội dung công khai. Chỉ dùng ảnh có quyền sử dụng. Chưa tích hợp coupon, giá giảm, phí vận chuyển hoặc cổng thanh toán. Tạo sản phẩm và biến thể vẫn chưa atomic. Kiểm tra build và E2E trên máy có dependencies.

## v0.9 — COD, shipping and promotions
- Only COD; no QR, bank transfer, payment provider or webhook.
- Admin > Vận chuyển & ưu đãi: configure fixed shipping fee and free-shipping threshold (0 disables threshold), create/enable coupons. Default fee 0 and no active coupon. Coupons are reusable until disabled or expired.
- Admin > Sản phẩm: configure sale price and optional start/end times (browser local time).
- Checkout: enter optional coupon, click Tính tổng thanh toán, then confirm. DB quote validates stock and calculates all amounts; placement rechecks total. If price changes, recalculate before submitting. Shipping is fixed, not a carrier quotation.
- Admin > Đơn hàng > Chi tiết: set tracking code manually; mark COD collected only after completion. No carrier tracking API.
- Existing Supabase migrations applied remotely; previous checkout RPC revoked so old source versions cannot place new orders. Use v0.9 for checkout.
- Validation: SQL quote, percentage coupon, order creation tested in rollback transactions; TS transpilation syntax check only. Run npm install, npm run build and E2E locally. No real payment integration.

## v1.0 release candidate
See [release and deployment guide](docs/RELEASE-v1.0.md) for security, deployment, backups and outstanding acceptance checks. COD only.

## Feature architecture refactor

See [audit](docs/REFACTOR-AUDIT.md) and [refactor report](docs/REFACTOR-REPORT.md) for module ownership, preserved contracts, file changes and verification limits. Application code now lives under `app/features`; shared UI remains in `app/components`.

Run `npm run typecheck`, `npm run check:unused`, `npm run test:unit`, `npm run test:e2e:fixture`, then `npm run build` with the dev server stopped. Fixture E2E uses a local fake backend and never writes to the configured Supabase project. Visual comparisons run when a local original baseline exists; otherwise those three tests skip. The original live E2E command is unchanged. ESLint is configured for Next.js; `check:unused` is a separate TypeScript check.


## Google sign-in

Google login and registration setup, consent-screen branding and deployment checks: [Google Auth guide](docs/GOOGLE-AUTH.md). OAuth secrets belong in Supabase provider settings, never in the repository.


## Admin subdomain

Bản hiện tại dùng https://admin.scarletrose.vn/ cho quản trị và chặn /admin trên website bán hàng. Xem [cấu hình Admin subdomain](docs/ADMIN-SUBDOMAIN.md) để thiết lập Nginx, DNS/SSL, Supabase redirect URL và kiểm thử local.


## Technical SEO và Ecommerce SEO

Metadata và JSON-LD được tạo trên server từ cùng kết quả của các service catalog/CMS hiện có. React cache chỉ giữ snapshot trong một lần render; các fetch vẫn no-store và trang vẫn force-dynamic. Vì vậy cập nhật Admin được phản ánh ở lần request tiếp theo mà không cần rebuild hoặc webhook. Cookie, middleware, phân quyền và Google OAuth được giữ nguyên. Nâng cấp biến thể/chính sách bên dưới bổ sung database và dùng giá biến thể trong checkout.

- app/features/seo/seo.ts: Product + Offer, Organization, WebSite, BreadcrumbList, metadata/canonical/OG/Twitter và danh sách URL sitemap. Thương hiệu lấy tên SCARLET ROSE; nội dung, ảnh, SKU, giá hiệu lực, màu, size và tồn kho đến từ catalog thực tế.
- Giá Offer là giá đang bán sau khi service áp dụng lịch sale. Giá gốc chỉ đi vào StrikethroughPrice khi giao diện thực sự hiển thị giá gạch ngang. Không áp dụng mã giảm giá riêng của tài khoản vào giá công khai. Không bịa ngày hết hạn, review, rating, GTIN, MPN hoặc số lượng bán.
- Với dữ liệu cũ chưa có SKU biến thể, availability là tình trạng toàn sản phẩm, tính từ các cặp size/màu có thể mua trong UI. Chỉ cần một cặp còn hàng để sản phẩm là InStock; cặp hết hàng không được khai báo thành một Offer còn hàng riêng. Không có dữ liệu tồn kho thì bỏ availability. Thiếu tên/ảnh hợp lệ/giá nguyên dương thì không xuất node Product không hợp lệ.
- app/features/seo/structured-data.tsx: Server Component xuất application/ld+json trong HTML ban đầu. Dữ liệu được serialize bằng JSON.stringify rồi escape ký tự đóng script và các dấu phân cách Unicode; không nối chuỗi dữ liệu sản phẩm vào HTML thực thi.
- ProductGroup dùng các SKU duy nhất đã lưu trong product_variants, productGroupID ổn định và hasVariant cho từng cặp màu/size có thật. Mỗi Product con có ảnh, SKU, màu, size, giá hiệu lực và Offer riêng; availability lấy đúng tồn kho của biến thể. Canonical giữ URL sản phẩm gốc, còn Product/Offer.url có query chọn biến thể.
- ShippingService, OfferShippingDetails và MerchantReturnPolicy chỉ xuất khi chính sách tương ứng đã được xác nhận và đủ trường thực tế. Phí giao hàng/ngưỡng miễn phí lấy trực tiếp cấu hình checkout. Hàng may đo dùng chính sách riêng; không tự kế thừa điều kiện thông thường khi chính sách may đo chưa xác nhận.
- Sitemap đọc lại sản phẩm active thuộc catalog công khai ở mỗi request, bỏ sản phẩm ẩn/xóa, loại trùng URL, bao gồm danh mục, bài viết/bộ sưu tập và hai trang chính sách. Không bịa lastModified vì nguồn hiện không cung cấp timestamp cập nhật đáng tin cậy. Các trang riêng tư không có schema thương mại, bị noindex và không vào sitemap; cấu hình robots/Admin hiện tại được giữ nguyên.

### Kiểm tra trước triển khai

Chạy npm run lint, npm run typecheck, npm run check:unused, npm run test:unit, npm run build. Lint dùng ESLint thật với eslint-config-next khớp Next.js 15.5.29; hiện còn các cảnh báo img và dependency hook trong phần mã cũ, không tắt rule để che cảnh báo.

Chạy npx playwright test --config=playwright.fixture.config.ts tests/seo.spec.ts --project=desktop để kiểm tra SSR khi tắt JavaScript, giá sale theo lịch, tồn kho bằng 0, cập nhật qua Admin, thêm/ẩn/xóa khỏi sitemap, canonical bỏ tracking query, trang riêng tư và chống script injection. Backend của test là dữ liệu giả lập cục bộ; không ghi vào Supabase thật.

### Kiểm tra sau deploy

1. SITE_URL phải là origin HTTPS chính thức (https://scarletrose.vn), không dùng subdomain quản trị, localhost hay path có query. Giữ các khóa Supabase trong cấu hình triển khai; không đưa secret/service_role vào source.
2. Dùng View Page Source hoặc curl URL /sanpham/{id} khi chưa đăng nhập. Tìm script scarlet-rose-structured-data và so sánh Product/Offer với tên, ảnh, giá hiện hành và stock của sản phẩm đó. Canonical và og:url giữ URL sản phẩm gốc; mỗi Product/Offer.url trỏ query biến thể tương ứng. Không tạo canonical riêng cho query hoặc UTM.
3. Kiểm tra một sản phẩm đang sale, một sản phẩm hết hàng và một sản phẩm đã sửa thông tin trong Admin. Sau cập nhật, tải một request mới; xác nhận JSON-LD và UI cùng thay đổi. Không sửa dữ liệu bán thật chỉ để chạy kiểm thử; dùng sản phẩm thử được chủ cửa hàng cho phép.
4. Mở https://search.google.com/test/rich-results, chọn URL sản phẩm đã deploy hoặc dán HTML vào chế độ Code. Kiểm tra Product/Merchant listing và Breadcrumb; xử lý lỗi required, phân biệt cảnh báo về dữ liệu optional chưa có. Kiểm thử nội bộ không đồng nghĩa công cụ Google đã xác nhận URL hoặc sẽ hiển thị rich result.
5. Gửi /sitemap.xml trong Google Search Console; dùng URL Inspection > Test Live URL > View tested page để xác nhận HTML Google thấy có JSON-LD. Theo dõi mục Product snippets/Merchant listings và báo cáo indexing. Không xóa robots/noindex của trang tài khoản hay Admin để kiểm thử sản phẩm.
6. Trong Merchant Center, xác minh/claim website và kiểm tra nguồn dữ liệu sản phẩm cùng mục chẩn đoán/Needs attention. Nếu dùng feed, đối chiếu link, giá, VND, ảnh và availability với landing page và schema; schema không tự tạo hoặc thay thế feed hay bảo đảm phê duyệt tài khoản. Hoàn thiện vận chuyển và đổi trả bằng dữ liệu chủ website xác nhận, rồi mới khai báo tương ứng trong schema hoặc Merchant Center. Định danh biến thể, GTIN/MPN (nếu có) và điều kiện chính sách thiếu phải được bổ sung bằng dữ liệu thật.
7. Kiểm tra URL ảnh trả HTTP 200, không yêu cầu đăng nhập, không bị robots/CDN chặn Googlebot; ảnh phải đúng sản phẩm và đáp ứng yêu cầu chất lượng/kích thước Google. Rich Results Test đạt không bảo đảm được hiển thị rich result hoặc được duyệt Merchant Center.

Tài liệu đối chiếu: [Google merchant listings](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [Product variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants), [Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb), [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization), [WebSite/site names](https://developers.google.com/search/docs/appearance/site-names), [Next.js 15 JSON-LD](https://nextjs.org/docs/15/app/guides/json-ld), [Next.js 15 caching](https://nextjs.org/docs/15/app/guides/caching).


### Nâng cấp biến thể và chính sách (10/12/2026)

Migration [20261210050421_variant_commerce_policies.sql](supabase/migrations/20261210050421_variant_commerce_policies.sql) đã áp dụng lên SCARLET_ROSE. File được khởi tạo bằng Supabase CLI, sau đó đồng bộ version thực tế do MCP ghi trong migration history. Không chạy lại DDL đã áp dụng này trên dự án hiện tại.

- Tái sử dụng products, product_variants, store_settings, order_items; không tạo bảng trùng. 270 biến thể có SKU duy nhất (không phân biệt hoa/thường), mặc định SRV-{id}. Đây là mã quản lý được gán và lưu thật, không phải GTIN/MPN.
- Giá gốc riêng để trống: kế thừa toàn bộ giá/lịch sale của sản phẩm. Có giá gốc riêng: dùng giá và lịch sale riêng, không cộng thêm giảm giá sản phẩm. Ảnh riêng để trống: dùng ảnh sản phẩm. Cập nhật chi tiết biến thể không ghi đè tồn kho.
- Ví dụ URL trực tiếp: /sanpham/16?variant=SRV-226. Cũng hỗ trợ query color và size khi đúng cặp đang lưu trong database. URL SKU được tạo tự động khi khách chọn size; gallery, giá, số lượng còn lại và cart dùng cùng cặp màu/size. SKU không hợp lệ không tạo biến thể giả. Canonical vẫn /sanpham/16.
- Giỏ hàng giữ hợp đồng id + size + color + qty. SQL checkout tự tìm đúng biến thể và giá tại thời điểm giao dịch, kiểm tra expected_total và tồn kho dưới khóa hiện có. Đơn mới lưu snapshot variant_sku và unit_price; đơn cũ không bị viết lại. Giữ cơ chế request idempotency, giảm giá, welcome coupon và lịch sử stock.
- Chính sách lưu tại store_settings.commerce_policies, chia standard và made_to_order. Mỗi nhóm có shipping/returns và confirmed độc lập. Không có mức phí, quốc gia, thời hạn đổi trả hoặc lịch làm việc mặc định được seed.
- ShippingService khai báo đầy đủ lịch xử lý/vận chuyển và ngưỡng phí theo giá trị đơn. OfferShippingDetails khai báo phí cho một đơn mua riêng biến thể đó; ngưỡng miễn phí theo tổng đơn nằm tại ShippingService và trang chính sách. Khi hai lịch làm việc khác nhau, không suy diễn một lịch chung cho deliveryTime ở cấp Offer.
- Schema Organization chỉ công bố mặc định khi mọi loại sản phẩm đang bán có chính sách rõ ràng; các Offer luôn dùng đúng chính sách của loại sản phẩm. Không áp dụng ngầm chính sách thông thường cho hàng may đo chưa được xác nhận.
- Hai trang công khai dùng lại URL và Footer hiện có: /about/chinh-sach-giao-nhan và /about/chinh-sach-doi-tra. Chúng nằm trong sitemap, không yêu cầu đăng nhập, dùng Header/Footer và phong cách pháp lý của cửa hàng.

### Thao tác Admin

1. Mở **Tồn kho**, chọn sản phẩm, mở SKU của cặp màu/size để sửa SKU, giá, lịch sale hoặc tải ảnh riêng. Ô lưu tồn kho vẫn độc lập. SKU trùng sẽ bị database từ chối.
2. Trong form sản phẩm, bật **Sản phẩm may đo** nếu đúng loại sản phẩm thực tế.
3. Mở **Vận chuyển & ưu đãi**, điền chính sách cho sản phẩm thông thường và may đo. Nhập quốc gia ISO, số ngày và lịch làm việc thực tế; chọn đúng cách đổi trả, phí gửi trả, điều kiện và quy trình hoàn tiền. Chỉ bật **Xác nhận chính sách thực tế và công bố** khi đã xác nhận đầy đủ.
4. Phí COD và ngưỡng miễn phí tiếp tục dùng ô cấu hình hiện có phía trên. Không có hai nguồn giá vận chuyển khác nhau giữa schema và checkout. Thay đổi chính sách không tự tạo luồng hoàn tiền hoặc điều chỉnh nghiệp vụ giao hàng.

### Các file thay đổi

| Nhóm | File | Nội dung |
| --- | --- | --- |
| Catalog | app/features/catalog/types.ts, variants.ts, server-service.ts | Dữ liệu, giá hiệu lực và URL biến thể |
| Giao diện sản phẩm | app/features/catalog/product-detail.tsx, quick-add.tsx; app/features/storefront/use-storefront.ts, store.tsx | Chọn đúng biến thể qua URL, ảnh/giá/tồn kho và chọn nhanh |
| Cart | app/features/cart/cart-utils.ts, cart-lines.tsx | Giá, ảnh và link theo đúng cặp màu/size |
| Admin | app/features/admin/variant-editor.tsx, inventory-panel.tsx, product-form.tsx, use-admin.ts, admin.css | SKU/giá/sale/ảnh riêng, cờ may đo |
| Chính sách | app/features/policies/policies.ts, schema.ts, policy-admin.tsx, policy-page.tsx; app/features/commerce/commerce-admin.tsx; app/features/cms/types.ts; app/features/legal/policy-content.tsx | Xác thực dữ liệu, quản lý, trang công khai và schema chính sách |
| SSR/SEO | app/[[...slug]]/page.tsx; app/features/seo/seo.ts, structured-data.tsx; app/features/cms/server-service.ts; app/sitemap.ts; app/features/storefront/store-content.tsx | HTML server, ProductGroup, metadata, canonical và sitemap |
| SQL | supabase/migrations/20261210050421_variant_commerce_policies.sql | Cột bổ sung, SKU unique, RPC Admin, giá checkout và snapshot đơn hàng |
| Kiểm thử | tests/variants-policies.spec.ts, variant-database.cjs, support/variant-functions-baseline.sql, unit/variants-policies.test.cjs, unit/domain.test.cjs, support/start-fixture-server.cjs; tests/seo.spec.ts, unit/seo.test.cjs | Luồng mới và kiểm tra hồi quy |
| Công cụ | eslint.config.mjs, package.json, package-lock.json, README.md | Lint, lệnh kiểm thử và hướng dẫn; gồm thay đổi SEO đang có từ trước |

### Kết quả kiểm thử

- npm run test:unit: 27 ca qua. npm run test:variants-db: PostgreSQL/PGlite cô lập kiểm tra SKU, giá riêng/lịch sale, ảnh hợp lệ, quyền Admin, giữ stock, order snapshot, expected_total, welcome coupon, coupon thường, retry đơn hàng và rollback.
- Fixture desktop/mobile: các ca SEO, Admin, stock, đăng nhập email/Google, phân tách role, ownership giỏ hàng, checkout và biến thể đã qua. Thêm bốn luồng biến thể/chính sách trên tablet; dữ liệu kiểm thử không được ghi vào production.
- npm run lint: 0 lỗi, 23 cảnh báo img/dependency hook hiện có. Typecheck, check:unused và production build đã qua. npm audit: 0 lỗ hổng.
- Đối chiếu Supabase trước/sau: 36 sản phẩm, 270 biến thể, tổng stock 6949, hash stock, 1 đơn và 1 order item giữ nguyên. Phí hiện có 10000 VNĐ, ngưỡng 0 được giữ nguyên; 270 SKU unique, 0 sai khác giá kế thừa. commerce_policies vẫn {} vì chủ shop chưa xác nhận điều kiện.
- Production build local đọc Supabase thật: cả 8 sản phẩm công khai có ProductGroup trong HTML server, URL SKU chọn sẵn size/giá/stock, canonical gốc; hai trang chính sách trả HTTP 200. Desktop/mobile không tràn ngang. Không tạo đơn thử trên database thật.
- **Google Rich Results Test (Code): 8 mục hợp lệ** với HTML thực tế AURELIA SET: 1 Product snippet, 5 Merchant listings cho 5 biến thể, 1 Breadcrumb và 1 Organization. [Kết quả Google](https://search.google.com/test/rich-results/result?id=2h7cO_WcgGKqw2lSUWSnKw). Merchant listings chỉ còn cảnh báo optional shippingDetails/hasMerchantReturnPolicy vì chưa có chính sách được xác nhận. Đây là kết quả Code, chưa phải kiểm tra URL website đã deploy; chưa phải phê duyệt Merchant Center.
- Sau khi nhập và xác nhận chính sách thật, chạy lại Rich Results Test trên URL đã deploy để kiểm tra cả ba loại schema chính sách. Hiện các nhánh này được kiểm tra bằng dữ liệu fixture/PGlite, không công bố dữ liệu giả để xóa cảnh báo Google.
- Supabase advisor không phát sinh cảnh báo bảo mật mới. Cảnh báo Auth leaked-password protection đang tắt đã tồn tại trước nâng cấp; không thay đổi cấu hình Auth trong công việc này. [Tài liệu](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

Tham chiếu bổ sung: [ShippingService](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy), [MerchantReturnPolicy](https://developers.google.com/search/docs/appearance/structured-data/return-policy). Sau khi đẩy code lên main, theo dõi workflow triển khai và kiểm tra lại URL production theo hướng dẫn bên trên.

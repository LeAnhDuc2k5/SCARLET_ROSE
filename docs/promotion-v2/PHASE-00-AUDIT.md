# SCARLET ROSE — Promotion System V2
# PHASE 00 — Audit hệ thống hiện tại

Ngày audit: 11/12/2026 (Asia/Saigon). Source baseline: main, commit 112482d4db486e0bad49809b5052a9b4eec62d5a. Supabase project: dosswdqklskohiyfxiuu.

**Phạm vi: chỉ phân tích và kiểm thử local.** Không sửa code ứng dụng/test đã có, không tạo/chạy migration, không thay đổi dữ liệu/schema production, không đăng nhập tài khoản production, không tạo đơn/thanh toán thật, không commit/push/deploy và không triển khai Phase 1. Tệp tài liệu này là thay đổi được bàn giao. Log, bản sao metadata schema và harness kiểm thử bổ sung nằm trong .verification/promotion-v2/ bị Git bỏ qua.

Bằng chứng: đọc source và migration; index 111 file TS/TSX; đọc pg_catalog/information_schema, 35 policy public/storage và 26 function public/store_private/community_private qua truy vấn SELECT; đọc migration history, ACL cấp bảng/cột, advisor; GET/HEAD công khai không thay đổi dữ liệu. Không đưa email khách hàng, mã voucher riêng tư, địa chỉ đơn, mật khẩu hoặc secret vào báo cáo. Số lượng dữ liệu bên dưới là snapshot, không phải tải dữ liệu cá nhân.

Nhãn trạng thái:
- **Implemented**: có bằng chứng triển khai trong source/schema thực tế.
- **Partial**: có một phần hoặc chỉ đúng một loại ưu đãi, chưa đủ tính năng tổng quát.
- **Missing**: không tìm thấy cấu trúc/logic hỗ trợ trong phạm vi đã kiểm tra.
- **Unverified**: chưa có đủ quyền hoặc bằng chứng kiểm thử phù hợp.

## 1. Executive Summary

Hệ thống hiện tại là **sale ở cấp sản phẩm/biến thể + một coupon cho toàn bộ tiền hàng của đơn + phí ship cố định/ngưỡng miễn phí**, chưa phải campaign engine. Có thể mở rộng trên kiến trúc hiện có; không có lý do viết lại checkout hoặc chuyển sang microservice.

Điểm đang làm đúng:
- Giá thanh toán chính thức do PostgreSQL tính lại, lấy giá/stock từ database. Client chỉ gửi product ID, size, color, quantity, coupon và tổng dự kiến; không được quyết định đơn giá/số tiền giảm.
- Có percent/fixed, đơn tối thiểu, trần giảm, active, starts_at/ends_at; làm tròn xuống VND và chặn discount vượt subtotal.
- Đặt đơn có transaction, khóa tồn kho theo thứ tự, advisory lock theo user/request, unique(user_id, request_id), kiểm tra tổng dự kiến và snapshot tiền đơn.
- Mã chào mừng 5% ràng buộc đúng email đã xác thực, được tiêu dùng bằng trigger trong cùng transaction đặt đơn.
- RLS và RPC Admin yêu cầu role admin, cờ cấp tài khoản phía server, AMR password và session còn tồn tại. Bỏ màn hình “xác minh” không bỏ phân quyền.

Khoảng trống ưu tiên:
1. **High — V2 readiness:** coupon thường không có tổng quota/per-customer quota, ledger sử dụng, budget hoặc scope sản phẩm/danh mục.
2. **High — migration/release:** repo chỉ chứa 4 migration bổ sung, trong khi DB có 14 migration lịch sử. Không thể coi repo là baseline dựng database trống.
3. **Medium — privacy:** subscribe_community cho phép gọi lại ẩn danh theo email để lấy mã/trạng thái used và tự bật lại subscribed. Dùng mã của người khác vẫn bị chặn; không kết luận đây là bypass redemption.
4. **Medium — lifecycle:** hủy đơn hoàn tồn kho nhưng không hoàn quyền dùng mã welcome; không có chính sách hoàn quota/redemption chung.
5. **Medium — audit/refund:** chỉ snapshot tổng discount và coupon_code; thiếu rule version, phân bổ giảm giá theo dòng và lịch sử thay đổi.
6. **Medium — consistency:** sale hiển thị giữ snapshot đến khi tải lại; listing dùng giá cha ngay cả khi mọi biến thể có giá riêng; giá 0 được phép nhưng Schema bỏ qua giá 0.

**Không phát hiện lỗ hổng Critical đã xác nhận** trong phạm vi này. Không coi điều này là chứng nhận an toàn toàn hệ thống. Chưa stress-test PostgreSQL nhiều kết nối, chưa audit toàn bộ cấu hình Cloudflare/Nginx, lịch sử Git, secrets trên VPS/GitHub hoặc session production.

## 2. Current Architecture

~~~mermaid
flowchart LR
  A[Admin Next.js] -->|REST có RLS| B[coupons / store_settings]
  A -->|RPC có Admin gate| C[products / product_variants]
  D[SSR catalog + CMS] --> E[Client Cart: ước tính]
  E -->|quote_checkout| F[PostgreSQL checkout_amounts]
  F --> G[giá variant + sale + 1 coupon + ship]
  E -->|place_order_v09 + request ID| H[transaction đặt đơn]
  H --> I[orders / order_items / stock]
  H --> J[trigger redeem mã welcome]
  I --> K[COD: Admin xác nhận thu tiền]
  D --> L[Product / ProductGroup JSON-LD]
~~~

- Next.js App Router + TypeScript. Trang /[[...slug]] là Server Component nạp catalog/CMS rồi truyền dữ liệu cho Store client. Đường dẫn Admin được tách theo host.
- Services frontend gọi Supabase SDK trực tiếp. Không tìm thấy API/Server Action nghiệp vụ promotion trong Next.js; Route Handler hiện có là ảnh thương hiệu, không tham gia pricing.
- PostgreSQL là authority cho checkout. Public RPC thường SECURITY INVOKER, gọi helper SECURITY DEFINER trong schema private với search_path rỗng.
- Không có tầng repository/ORM riêng. Tái sử dụng các service hiện có, không cần tạo thêm tầng trừu tượng chỉ để đổi tên.
- Có coupon welcome phát từ đăng ký email cộng đồng, chưa có email delivery service/automation gửi campaign trong các module đã đọc.
- Payment hiện tại chỉ COD; không tìm thấy integration Stripe/VNPAY/MoMo/ZaloPay/PayPal, webhook thanh toán hoặc automated refund.
- Shipping policy/return policy trong commerce_policies phục vụ nội dung công khai và Schema khi shop xác nhận. Chúng không phải engine định giá vận chuyển theo địa chỉ.

## 3. Source Code Inventory

Đường dẫn ở phần này tính từ root repo. Phụ lục A liệt kê tên hàm và dòng nguồn cụ thể, bao gồm UI/type liên quan. Các mô tả dưới đây phân biệt logic có thẩm quyền với hiển thị.

| Luồng | File / hàm chính | Chức năng hiện tại |
| --- | --- | --- |
| Admin coupon | app/features/commerce/commerce-admin.tsx — CommerceAdmin; coupon-form.tsx — CouponForm | Liệt kê, tạo/sửa, bật/tắt mã; phí ship và coupon chung một khu vực UI nhưng lưu ở hai bảng, không phải cùng một rule |
| Admin state | app/features/commerce/use-commerce-admin.ts — useCommerceAdmin/load/run/save | Load song song coupon/ship; normalize code uppercase; đổi datetime-local sang ISO; upsert rồi reload |
| Coupon data | app/features/commerce/service.ts — listCoupons/getShipping/saveCoupon/updateShipping/setCouponActive; types.ts — Coupon/Shipping | Thin REST wrappers. Không validate đối tượng Coupon bằng generated DB types; kind là string |
| Welcome | app/features/community/service.ts — subscribeCommunity/listCommunitySubscribers/setCommunitySubscribed | RPC phát mã; client kiểm tra format SR5- và 5%; Admin xem tối đa 1000 subscriber, chỉ sửa subscribed |
| Welcome UI | app/features/community/community-popup.tsx — CommunityPopup/submit/dismiss/copy; community-admin.tsx — CommunityAdmin/load/unsubscribe | Consent, phát/chép mã, dismiss; Admin xem/export/opt-out. Client honeypot không phải chống bot phía server |
| Catalog | app/features/catalog/server-service.ts — getCatalog | Public REST có RLS, active + Nữ; tính effective product/variant price theo thời gian server một lần mỗi request |
| Variant | app/features/catalog/variants.ts — selectedVariant/variantUrl/variantProduct/salePrice | URL chọn sẵn SKU hoặc size/color; kế thừa giá cha nếu raw variant.price null; preview lấy giá đã được server materialize |
| Stock | app/features/catalog/stock.ts — variantStock/colorInStock/cartStockError | Kiểm tra đúng tổ hợp size/color, gộp dòng trùng, stock dương, tối đa 100/tổ hợp ở client; DB kiểm tra lại |
| Admin product | app/features/admin/use-admin.ts — save; service.ts — saveAdminProduct/updateStock và CRUD helpers | RPC save sản phẩm/size/color, REST stock; load lại dữ liệu sau lưu |
| Validation/edit | app/features/admin/product-validation.ts — readProductFields/validateProduct; product-form.tsx — ProductForm; variant-editor.tsx — VariantEditor | Giá nguyên VND, sale thấp hơn giá gốc, lịch, media/SKU; giá 0 được cho phép; variant riêng lưu bằng save_variant_details |
| Giá hiển thị | app/features/catalog/product-card.tsx — ProductCard; product-detail.tsx — ProductDetail; quick-add.tsx — QuickAdd | Badge % dựa original_price so với effective price, không dựa coupon. Listing hiện dùng giá sản phẩm cha |
| Cart | app/features/cart/cart-utils.ts — appendCartLine/cartCount/cartSubtotal; use-cart.ts — useCart/changeCart/load | Dòng chỉ id/size/color/qty; subtotal dùng variantProduct. Guest localStorage, tài khoản có state Supabase và scope riêng |
| Cart persistence | app/features/cart/service.ts — loadCustomerState/saveCustomerState; types.ts — CartLine | REST owner-scoped; cart JSONB không phải dữ liệu giá có thẩm quyền |
| Quote/order | app/features/checkout/use-checkout.ts — calculate/checkout; service.ts — quoteCheckout/placeOrder | RPC quote, sequence chống response cũ, ref chống double submit, UUID trong bộ nhớ, expected_total; reset quote/request khi cart/coupon/products/uid đổi |
| Checkout UI | app/features/checkout/checkout-page.tsx — CheckoutPage; types.ts — CheckoutQuote | Một input mã, một nút tính lại, subtotal/discount/ship/total từ quote. COD, địa chỉ text tự do |
| Order | app/features/orders/service.ts — setOrderStatus/updateCODOrder/listCustomerOrders; use-customer-orders.ts — useCustomerOrders | Khách đọc đơn của mình; đổi trạng thái và COD qua RPC Admin |
| Order history | app/features/orders/constants.ts — orderFields; types.ts — Order; order-details.tsx — OrderDetails | Hiển thị snapshot unit_price và tổng; query/type chưa chọn variant_sku, không có line discount/rule snapshot |
| Order Admin | app/features/admin/order-panel.tsx — AdminOrders; admin-dashboard.tsx — AdminDashboard; customer-table.tsx — CustomerTable | Status transition, vận đơn, paid/unpaid; thống kê completed + paid, không có báo cáo redemption/campaign |
| Policies | app/features/policies/policies.ts — shippingRates/validShipping/validReturns/policyError; policy-admin.tsx — PolicyAdmin/save | Xác nhận thông tin giao/đổi trả standard/made_to_order. Không tự đặt phí/lịch |
| Merchant Schema | app/features/policies/schema.ts — shippingService/returnPolicy/offerPolicies/organizationPolicies | Chỉ xuất khi có dữ liệu xác nhận; ship rate lấy cùng fee/threshold toàn cửa hàng |
| SEO pricing | app/features/seo/seo.ts — singleProductSchema/productSchema/productAvailability/pageSchema/serializeJsonLd | Product hoặc ProductGroup theo SKU thật; price từ catalog sale, stock thật, không trừ coupon riêng tư; escape JSON-LD |
| SSR/cache | app/[[...slug]]/page.tsx — generateMetadata/Page; app/features/cms/server-service.ts — getCMS; app/lib/supabase-server.ts — fetchSupabasePublic | force-dynamic, React cache trong request, fetch no-store; không thấy revalidateTag/revalidatePath/ISR pricing |
| Customer auth | app/features/account/service.ts — loginAccount/registerAccount/googleSignInUrl/verifiedAccountRole/getUserRole; use-account.ts — useAccount | Email/Google khách, profile/address; role xác minh từ DB, không tin user_metadata cho quyền |
| Admin auth | app/features/admin/server-auth.ts — adminIdentity; auth-service.ts — hasAdminAccess; admin-login.tsx — AdminLogin | SSR getUser + admin_access, form password-only; browser không phải authority cấp quyền |
| Host/session | middleware.ts — middleware; app/lib/auth.ts — supabase/authReady/onReadyAuthStateChange; auth-cookies.ts; admin-routing.ts | Cookie Admin host-only riêng; storefront cookie riêng, chặn /admin ở host khách; no-store/noindex cho quản trị |

Các type feature là type viết tay, không tìm thấy generated Database type từ Supabase. RPC quote được cast sang CheckoutQuote ở client; typecheck không chứng minh schema production khớp source.

## 4. Database Schema Analysis

### 4.1 Nguồn bằng chứng và độ lệch deployment

DB thực tế có 15 bảng public, RLS bật trên cả 15 (force_rls=false; điều này không tự nó là lỗi vì helper owner/SECURITY DEFINER được thiết kế có chủ đích). Có 80 constraint, 32 index trong public; 35 policy public/storage và 26 function trong ba schema đã nêu.

Migration source chỉ có:
- 20261207103416_admin_product_media_colors.sql.
- 20261208160922_community_newsletter_welcome.sql.
- 20261210050421_variant_commerce_policies.sql.
- 20261210070248_isolate_password_admin_auth.sql.

DB migration history có 14 bản, gồm catalog_v05, women_only_storefront, customer_accounts_v06, admin_catalog_v07, orders_inventory_v08, stock_history_v08, catalog_cms_v081, shipping_promotions_v09, checkout_cod_v09, fix_coupon_variable_v09, allow_inactive_product_drafts_and_import_catalog và ba bản bổ sung community/variant/auth. Version 20261207103416 trong source không xuất hiện dưới cùng version/name ở history. **Không từ đó suy ra tính năng media chưa triển khai**: cột/function tương ứng đã được kiểm tra là tồn tại thực tế.

Các SQL baseline dưới tests/support là snapshot dựng test, không phải lịch sử migration đầy đủ. Không chạy 4 file hiện có trên database trống rồi coi là bản sao production.


### 4.1.1 Snapshot dữ liệu tổng hợp (SELECT, không dữ liệu cá nhân)

| Chỉ số | Giá trị |
| --- | --- |
| Products / đang public active Nữ | 36 / 8 |
| Variants / tổng stock | 270 / 6949 |
| Orders / order_items | 1 / 1 |
| Coupons / đủ active + lịch tại thời điểm audit | 1 / 0 |
| Subscriber / welcome đã dùng | 0 / 0 |
| Variant có giá override | 0 |
| Base product 0 / product sale 0 / variant price hoặc sale 0 | 0 / 0 / 0 |
| Đơn có coupon_code / mismatch tiền hoặc item subtotal | 0 / 0 |

Coupon hiện có là percent 30, active=true, có cả start/end; không có mã đủ điều kiện thời gian ở snapshot. Không suy rằng active=true đồng nghĩa đang dùng được: bảng Admin chỉ hiển thị Bật/Tắt, chưa phân biệt scheduled/expired. Không đọc/công bố code. Phí ship thực tế 10.000 VND, free_shipping_min=0, commerce_policies={}. Các vấn đề welcome và override price được tái hiện bằng dữ liệu giả local vì production chưa có subscriber/override.

Số lượng sản phẩm/biến thể/tồn/đơn/coupon/subscriber sau audit bằng snapshot đầu. Đây là kiểm tra bổ sung; bảo đảm không ghi production đến từ việc chỉ chạy SELECT/GET/HEAD, không dựa vào count bằng nhau để chứng minh mọi row bất biến.

### 4.2 Bảng, quan hệ và lưu trữ giảm giá

| Bảng thực tế | Vai trò / quan hệ |
| --- | --- |
| coupons | code text PK; kind percent/fixed; amount/min_subtotal/max_discount int4; active bool; starts_at/ends_at timestamptz. Chỉ 8 cột. Không có ID campaign, scope, audience, quota hay used_count |
| products | int4 PK, price int4 >=0, sale_price và lịch; SKU unique; category FK categories(name), subcategory_slug FK women_categories(slug) |
| product_variants | int8 PK, FK product_id -> products ON DELETE CASCADE; unique(product_id,size,color); unique lower(sku) bằng index; stock >=0; nullable price/sale/media overrides |
| orders | UUID PK, FK user_id -> auth.users; unique(user_id,request_id); subtotal/discount/shipping_fee/total int8, coupon_code nullable text; COD, paid/unpaid, status |
| order_items | int8 identity PK, FK order_id -> orders và variant_id -> product_variants; quantity >0, unit_price >=0; product_name/size/color và variant_sku snapshot |
| community_subscribers | UUID PK; email unique đã normalize, coupon_code unique FK coupons(code), redeemed_order_id unique nullable FK orders(id); consent/subscribed timestamps/version |
| store_settings | singleton id=1; shipping_fee/free_shipping_min int4 >=0; commerce_policies JSONB được validate |
| user_roles | user_id PK/FK auth.users ON DELETE CASCADE; role chỉ customer/admin |
| customer_state | user_id PK/FK auth.users; cart và wishlist JSONB array; không lưu quyền định giá |
| profiles / addresses | owner-scoped, FK auth.users; không có customer group/VIP/tier để xét coupon |
| stock_history | Theo dõi stock trước/sau khi cập nhật, không phải coupon/redemption audit log |

Không có FK coupon -> product/variant/category/customer. Quan hệ audience welcome nằm ở community_subscribers.email và auth.users.email tại lúc validate; không phải coupon_customers.

orders.coupon_code **không có FK đến coupons**. Lợi ích: snapshot mã không phụ thuộc việc giữ nguyên row coupon. Hạn chế: không đủ để truy nguyên rule đã áp dụng sau khi Admin sửa mã. Không có order_discount_lines, coupon_redemptions hoặc payment transaction/refund tables.

### 4.3 Constraint, index và RLS

- coupons: code regex ^[A-Z0-9_-]{3,32}$; kind percent/fixed; amount >0; percent <=100; min_subtotal >=0; max_discount >0 hoặc null; ends_at > starts_at khi đủ hai mốc. PK/code unique chính là index lookup, chưa cần index quảng cáo/quota cho dữ liệu chưa có.
- orders: tiền >=0, discount <= subtotal, total = subtotal - discount + shipping_fee; status enum text; payment_method='cod', payment_status paid/unpaid; unique request key.
- Variant sale phải có price riêng nếu có sale riêng, sale >=0 và < price; lịch hợp lệ, SKU không whitespace dài 1–80. Giá gốc variant null có nghĩa kế thừa, khác với giá 0.
- Index đáng chú ý: orders_user_idx; order_items_order_idx, order_items_variant_idx; product_variants_product_id_size_color_key; product_variants_sku_unique; subscriber unique email/code/redeemed_order_id và created_at DESC. Không có orders(coupon_code) hoặc ledger index vì chưa có ledger.
- coupons chỉ authenticated có SELECT/INSERT/UPDATE grants nhưng cả ba policy admin_coupon_read/insert/update đều bắt Admin gate. Không có customer/anon read-list hoặc customer write policy; không có DELETE grant/policy.
- community_subscribers: Admin SELECT; chỉ UPDATE(subscribed) ở mức cột, cộng RLS Admin. Không cho client đổi email/code/redeemed_order_id.
- orders/order_items: authenticated chỉ SELECT, owner hoặc password Admin. order_item_read dựa visibility của order. Client không INSERT/UPDATE tiền đơn trực tiếp.
- user_roles: chỉ đọc role của chính mình, không tự cấp quyền. Customer state/profile/address có owner policies.
- Admin gate thực tế: user_roles.role=admin + auth.users.raw_app_meta_data.admin_auth_mode=password_only + auth.jwt().amr có password + session_id thuộc auth.sessions còn hiệu lực. Không dựa user_metadata.
- GET anon /rest/v1/coupons?select=code&limit=0 trả 401/42501. Accept-Profile store_private và community_private trả 406/PGRST106: hai schema này không được expose qua Data API trong kiểm tra hiện tại.
- Xem Phụ lục B/C cho tên cột, constraint, index, policy và function thực tế. Không suy đoán schema từ frontend type.

### 4.4 Function, RPC và trigger quan trọng

- public.quote_checkout(jsonb,text): gọi community_private.validate_coupon rồi store_private.checkout_amounts.
- store_private.checkout_amounts: kiểm tra auth/customer, 1–50 dòng, qty/tổ hợp 1–100; đọc/khóa shared variant/product/coupon/settings, tính tiền hàng/sale/coupon/ship.
- store_private.variant_effective_price(products,product_variants): SQL duy nhất hiện tại để tính giá mua của variant.
- public.place_order_v09 wrapper -> store_private.place_order_v09: advisory lock, idempotency, FOR UPDATE product/variant trước quote, kiểm tổng, INSERT order/items và trừ kho trong transaction.
- community_private.subscribe: consent/email format, global advisory lock, cấp một mã 5%/email, chặn tạo mới quá 30 subscriber/phút toàn hệ thống; trả mã hiện có trước bước rate limit.
- community_private.validate_coupon: đối chiếu email Auth đã confirmed và redeemed_order_id; không kiểm tra subscribed.
- community_coupon_redemption AFTER INSERT orders -> redeem_coupon: khóa subscriber FOR UPDATE, validate chủ email/single-use, gắn order. Sai coupon owner làm rollback cả đơn. Trừ kho lỗi sau đó cũng rollback redemption.
- set_order_status: Admin-only, khóa order; transition có kiểm soát; cancel trước shipping hoàn stock. Không hoàn coupon welcome.
- update_cod_order: Admin-only, chỉ đánh paid khi completed, không cập nhật tổng tiền; vẫn cho Admin đổi paid về unpaid, chưa có payment event log.
- assign_variant_sku, snapshot_variant_sku và stock_history_after_update: SKU mới, snapshot order item, lịch sử kho.
- place_order cũ còn tồn tại nhưng public wrapper không cấp execute cho anon/authenticated, private helper chỉ owner. Không thấy client hiện tại gọi; không coi đây là checkout bypass đang mở.

## 5. Existing Pricing Flow

### 5.1 Product → Variant → Cart

1. Admin lưu raw products.price/sale_price và lịch. Variant.price null kế thừa **toàn bộ giá/lịch sale cha**; có giá riêng thì chỉ dùng sale/lịch riêng, không cộng hoặc lấy min hai sale.
2. getCatalog lấy dữ liệu public và dùng salePrice với Date.now của server. Giá trả về cho client/SEO là giá hiệu lực; original_price giữ giá gốc.
3. ProductCard tính phần trăm badge bằng Math.round((original_price-price)/original_price*100). Đây là badge sale public, không phải coupon checkout. Coupon 30% không tự đổi ảnh/badge hay Product Schema.
4. Chọn SKU/size/color dùng selectedVariant và variantProduct. Cart lưu tổ hợp + qty, subtotal = tổng giá variant snapshot x qty. Giá client chỉ ước tính.

**Không nhất quán cần lưu ý:** card/listing dùng product parent.price, không suy ra min/max từ các variant. Ví dụ dữ liệu tổng hợp local: nếu cha đang sale 180.000 nhưng variant có raw price riêng 300.000 và không sale, card có thể hiện 180.000/-10%, chọn variant lại thành 300.000. Với snapshot production đã đọc, số variant có giá override là 0 nên đây là vấn đề tiềm ẩn khi bật sử dụng giá riêng, không khẳng định đã ảnh hưởng đơn thật.

### 5.2 Voucher → Shipping → Checkout

Nguồn giá có thẩm quyền là PostgreSQL:

~~~text
unit_price = variant_effective_price(product, variant)
subtotal   = SUM(unit_price * aggregated_qty_per_product_size_color)
discount   = percent ? floor(subtotal * amount / 100) : amount
discount   = min(subtotal, discount, max_discount hoặc subtotal)
shipping   = (free_shipping_min > 0 AND subtotal >= free_shipping_min)
             ? 0 : shipping_fee
total      = subtotal - discount + shipping
~~~

- Thời gian hiệu lực: starts_at <= now; ends_at > now. Không có mốc thì không giới hạn phía đó. DB dùng timestamptz và transaction now(); JS dùng ISO timestamps. UI nhập datetime-local theo múi giờ trình duyệt Admin, chưa gắn rõ timezone chiến dịch.
- Sale **đã trừ trước** khi xét min_subtotal, tính percent và xét ngưỡng ship. Ngưỡng ship dùng subtotal trước coupon, không dùng total/net sau coupon.
- Coupon luôn áp dụng toàn bộ subtotal, kể cả hàng đang sale. Không có scope/tier/stacking policy để loại trừ hay thay đổi hành vi này.
- Một coupon string/đơn; không có cộng hai code. Sale + coupon + ngưỡng miễn ship có thể cùng có hiệu lực.
- Shipping không đọc p_address, country, tỉnh/huyện, cân nặng, item may đo hoặc hãng vận chuyển. Địa chỉ chỉ được validate và lưu khi tạo đơn.
- quote_checkout không reserve stock/coupon và không ghi redemption. Quote không có TTL, quote_id, currency, line breakdown hoặc rule version.
- Client đổi cart/coupon/user/products sẽ bỏ quote và tăng quoteSeq. Response chậm không khôi phục quote cũ. Giá/stock đổi trong DB khi tab vẫn mở không tự tạo client refresh/timer.
- Khi total thay đổi lúc place_order, DB từ chối; client hiện thông báo. Catch chỉ tự bỏ quote với lỗi tồn kho/hết hàng; lỗi tổng tiền đổi cần khách bấm tính lại.

### 5.3 Order → Payment

1. Nhận UUID p_request, kiểm user và thông tin nhận hàng.
2. Advisory transaction lock theo user/request, tìm order tồn tại và trả ID nếu đã tạo. Không so payload hash khi cùng key.
3. FOR UPDATE khóa product và **mọi variant của các product được yêu cầu**, theo thứ tự ổn định; phạm vi khóa rộng hơn đúng các dòng size/color trong cart.
4. Tính lại quote, so p_expected_total; tạo order với snapshot số tiền và code.
5. Trigger welcome khóa/validate/gắn redemption ngay khi INSERT header. Sau đó trừ stock và tạo order item với giá/SKU snapshot. Một lỗi khiến cả transaction rollback.
6. Order bắt đầu pending/unpaid/cod. Không có gateway charge. Admin xử lý pending → confirmed → packing → shipping → completed; chỉ cancel trước shipping, cancel hoàn stock.
7. Admin đánh paid khi completed. Không có refund, payment authorization/capture, webhook idempotency hoặc payment ledger.

Idempotency có hiệu lực ở DB với **cùng user/request ID**. UUID chỉ nằm trong React ref: reload, đổi cart/coupon hoặc user/products sẽ thay key. Hai lần đặt có key khác vẫn tạo hai đơn, kể cả cùng sản phẩm. Đây là hạn chế end-to-end, không phải DB unique constraint bị hỏng.

### 5.4 Cache, revalidation và Schema

- getCatalog/getCMS dùng React cache trong một request; fetch no-store, page force-dynamic. Không có TTL/ISR/Redis cache pricing hoặc hook revalidate từ Admin.
- Header HEAD công khai của /, /sanpham/16 và /thanhtoan trong audit: 200, server cloudflare, CF-Cache-Status DYNAMIC, Cache-Control private/no-cache/no-store/max-age=0/must-revalidate. Không thấy HTML pricing bị edge cache tại ba mẫu này.
- Chưa đọc rule Cloudflare dashboard, Nginx -T, origin cache config hay mọi host/đường dẫn: trạng thái cấu hình đầy đủ là Unverified. Không suy từ 3 response rằng mọi tầng cache đều an toàn.
- Browser giữ dữ liệu SSR/router state đến request mới/refresh; sale có thể hiển thị cũ sau giờ bắt đầu/kết thúc, nhưng place_order vẫn dùng DB now().
- Product/ProductGroup dùng giá sale public và variant thực; coupon cá nhân không nằm trong public price/Schema — hành vi này đúng về tách audience. Promotion V2 không nên trừ một voucher riêng tư vào giá public cho crawler.
- App cho phép product/variant hoặc sale price 0, SQL quote chấp nhận. singleProductSchema bỏ giá <=0; một variant giá 0 có thể làm cả group không xuất Schema. Cần chốt quy tắc hàng miễn phí, không tự thay policy SEO trong Phase 0.

## 6. Feature Gap Analysis

| Chức năng | Trạng thái | Bằng chứng / giới hạn |
| --- | --- | --- |
| Giảm phần trăm | Implemented | coupons.kind=percent, amount 1–100, floor VND |
| Giảm số tiền cố định | Implemented | fixed, clamp không vượt subtotal |
| Voucher miễn phí vận chuyển | Partial | Có fee=0/ngưỡng toàn shop; không có coupon kind free_shipping hoặc shipping discount độc lập |
| Đơn hàng tối thiểu | Implemented | min_subtotal trên tiền sale trước coupon |
| Mức giảm tối đa | Implemented | max_discount nullable, clamp trong SQL |
| Thời gian bắt đầu/kết thúc | Implemented | timestamptz và SQL filter; timezone UI cần chốt |
| Tổng lượt sử dụng | Missing | Không quota/used_count/ledger cho mã thường; welcome mỗi email một lần là cơ chế riêng |
| Giới hạn mỗi khách hàng | Partial | Welcome theo email đã verified; mã thường không giới hạn |
| Scope sản phẩm | Missing | Không coupon_products hoặc điều kiện lọc dòng |
| Scope biến thể | Missing | Cart xác định biến thể, nhưng coupon không có rule theo variant |
| Scope danh mục | Missing | Không coupon_categories; toàn subtotal |
| Khách hàng mới/đơn đầu tiên | Missing | Welcome chỉ kiểm email và chưa dùng mã đó, không kiểm lịch sử mua/đơn đầu tiên |
| Voucher riêng tư/công khai | Partial | Welcome ràng buộc email; mã thường ai biết code và có tài khoản đều nhập được; không audience/visibility/wallet tổng quát |
| Khuyến mãi tự động | Partial | Product/variant sale theo lịch; không auto apply coupon/campaign eligibility/priority |
| Giảm theo số lượng/BXGY | Missing | Qty chỉ để tính tiền và stock, không tier/bundle/buy-X-get-Y |
| Cộng dồn nhiều voucher | Missing | Chỉ một p_coupon; chưa có engine ưu tiên/xung đột |
| Kết hợp voucher với giá sale | Implemented | Luôn kết hợp trên tiền đã sale; chưa có tùy chọn allow_sale_items |
| Hủy đơn hoàn lượt dùng | Missing | Stock hoàn, welcome redeemed_order_id vẫn giữ; coupon thường chưa có lượt để hoàn |
| Ví voucher/claim/ownership | Missing | Không wallet, claim token hoặc customer assignment tổng quát |
| Budget chiến dịch | Missing | Không budget monetary hoặc cap dựa doanh thu/discount |
| Audit thay đổi mã / snapshot rule | Missing | Không revision/history; chỉ order money snapshot |
| Phân bổ discount, hoàn một phần | Missing | Không line allocation/refund ledger |
| Thống kê mã đã dùng | Partial | Có thể suy số order theo coupon_code và welcome link, chưa có ledger/status chuẩn hoặc UI redemption |
| Payment online | Missing | Chỉ COD; không tự bổ sung gateway trong promotion phase |
| Shipping/return Schema | Partial | Code có, DB commerce_policies hiện {}; thiếu xác nhận shop nên chưa xuất policy có điều kiện |
| Concurrency nhiều kết nối production | Unverified | Có lock/transaction và local logic tests; chưa stress/race-test PostgreSQL nhiều session |

## 7. Security Risks

### 7.1 Đánh giá theo mức độ

| ID | Mức | Kết luận và ảnh hưởng | Bằng chứng / hướng xử lý đề xuất |
| --- | --- | --- | --- |
| C-00 | Critical | Chưa có finding Critical xác nhận; không bảo đảm không tồn tại lỗ hổng ngoài phạm vi | Không thử phá hoại production, không brute force hoặc gọi RPC ghi thật |
| H-01 | High — release | Schema nguồn thiếu migration gốc, không dựng lại DB trống đáng tin cậy; patch SQL phụ thuộc chuỗi function cũ | 4 migration local / 14 remote; tests dùng baseline tự dựng. Chốt baseline/schema diff trước migration V2 |
| H-02 | High — business | Một mã thường có thể dùng nhiều lần với nhiều request ID; không quota/user cap/budget khi chạy chiến dịch giới hạn | 8 cột coupons và place_order hiện tại; local audit tạo được nhiều đơn với mã thường. Đây là tính năng thiếu, không gọi là vượt một quota đang tồn tại |
| M-01 | Medium — privacy/consent | Người gọi ẩn danh biết email có thể lấy lại mã/used state và bật lại subscribed của email đó | subscribe trả row cũ trước rate-limit và có UPDATE re-opt-in; local tái hiện. Cần ownership challenge/generic response và consent policy |
| M-02 | Medium — business | Cancel đơn không hoàn mã welcome; khách có thể mất ưu đãi dù chưa hoàn tất mua | set_order_status chỉ hoàn stock; trigger chỉ tiêu khi INSERT. Local tái hiện |
| M-03 | Medium — order duplicate | Idempotency key chỉ sống trong React ref; reload hoặc đổi dữ liệu sau timeout có thể tạo key mới và đơn trùng ý định | useCheckout effect/request; DB chỉ dedupe cùng key. Cần phục hồi kết quả theo intent/key và quy tắc retry rõ ràng |
| M-04 | Medium — financial audit | Không thể tái dựng rule hoặc hoàn đúng discount từng dòng sau Admin sửa mã / partial return | Order chỉ snapshot aggregate + code; item chỉ net sale unit_price. Cần immutable applied-rule snapshot và allocation trước khi mở partial refund |
| M-05 | Medium — price/SEO | Listing giá cha có thể lệch variant thực; giá 0 được SQL/Admin chấp nhận nhưng Schema không xuất | variants/server-service/ProductCard/singleProductSchema. Chưa có price override trong snapshot DB; cần case baseline trước mở campaign |
| M-06 | Medium — UX | Sale/stock stale trong tab; lỗi total đổi không tự loại quote; khách phải bấm tính lại | useCheckout catch + SSR snapshot. DB tính lại nên chưa thấy bypass giá; cần xử lý re-quote có chủ đích |
| M-07 | Medium — availability | Signup mới dùng global lock và quota 30/phút toàn shop; người ngoài có thể chiếm quota, yêu cầu email cũ không qua quota | subscribe. Cần rate-limit/chống bot server và bảo vệ ownership; chưa xác minh WAF rate-limit hiện tại |
| M-08 | Medium — maintainability | Logic sale TS/SQL và validation/policy TS/SQL có hai bản; types không sinh từ DB; patch migration thay chuỗi | Cần contract tests + canonical SQL function definitions. Không cần tính coupon hai lần ở frontend |
| L-01 | Low — admin UX | Coupon form cho nhập percent đến int4 max rồi DB mới từ chối >100; không search/pagination/count/audit lịch sử rõ | CouponForm, listCoupons; active Bật/Tắt chưa tách scheduled/expired. Không chứng minh đang bị truncate ở production vì API max_rows chưa kiểm chứng |
| L-02 | Low — legacy | place_order cũ còn thân logic không có coupon/ship/variant pricing V2 | ACL hiện không mở cho khách; giữ chặn, đánh dấu deprecated và không tái cấp grant trong migration |
| L-03 | Low/Medium — vận hành | Advisor báo leaked-password protection disabled; nhiều permissive policy và index chưa được dùng | Cảnh báo đã có; không tự bật Auth hoặc xóa index dựa chỉ thống kê chưa dùng |

Không xếp thiếu scope hay stacking vào “lỗ hổng client sửa giá”: hiện chúng là giới hạn business. Không diễn giải global coupon không quota thành đã vượt quota. M-01 không cho phép tiêu mã của email khác theo kiểm thử; tách **disclosure**, **consent** và **redemption authorization**.

### 7.2 Threat checklist

| Nguy cơ yêu cầu kiểm tra | Kết quả hiện tại |
| --- | --- |
| Client đổi product price / discount | Bị chặn ở boundary checkout: SQL bỏ qua field thêm trong line, nạp giá từ DB; không có input discount amount. Local tái hiện |
| Coupon hết hạn/chưa bắt đầu/inactive | SQL quote và place đều filter lại; không phụ thuộc frontend |
| Vượt tổng quota/per-user quota | Missing cho mã thường, không có cơ chế để kiểm tra; welcome single-use riêng được khóa |
| Race coupon đồng thời | Welcome FOR UPDATE + revalidate trong transaction; logic được kiểm tra tuần tự local, nhiều session PostgreSQL vẫn Unverified |
| Double redemption | Cùng request trả order cũ trước redeem; request mới của welcome đã used bị từ chối. Mã thường được dùng lại theo thiết kế hiện tại |
| Đặt đơn/thanh toán trùng | Unique + advisory chống cùng key; key mới/reload chưa dedupe ý định. Không có online charge để kết luận payment double-charge |
| Đọc/dùng private voucher trái phép | Table/ACL chặn khách; email-owner validate chặn dùng welcome khác chủ; subscribe có disclosure M-01 |
| Khách vào Admin API | RLS/RPC gate giữ trên database, không chỉ host/UI; local admin-auth tests deny customer/OAuth/forged metadata/revoked session |
| Lộ key | Quét 172 tracked text file (gồm docs) với prefix secret, private-key marker và service_role JWT không có match; client/server public-read dùng publishable key. Chưa audit Git history, GitHub secrets, VPS env/logs, full secret-pattern coverage |
| Tổng âm / sai tiền | Clamp discount, nonnegative columns, orders_amounts_valid, integer VND, expected_total. Snapshot hiện không có mismatch/negative stock; không phải chứng minh mọi dữ liệu tương lai |
| Người gọi tự ghi order/payment | authenticated chỉ SELECT orders/items, Admin đổi status/COD bằng private-gated RPC; không grant trực tiếp sửa tiền đơn |
| Lock/stock abuse | Đơn pending COD trừ kho ngay, chưa có tự hết hạn reservation/quota đặt đơn trong source; không biết giới hạn edge hiện hành. Cần chính sách vận hành, không tự hủy đơn thật |

### 7.3 Advisor và giới hạn kiểm chứng

get_issues trả coverage complete cho security/performance/health. Cảnh báo:
- [Leaked Password Protection Disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- 6 trường hợp [Multiple Permissive Policies](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies).
- 3 [Unused Index](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index): order_items_variant_idx, products_subcategory_idx, stock_history_variant_idx.

Không tự động xóa index: dữ liệu nhỏ/chưa có workload không phải bằng chứng index vô ích. Không tự đổi RLS/Auth trong Phase 0. Mẫu SECURITY DEFINER được đánh giá cùng grant/schema/auth check, không chỉ nhìn tên schema private; đối chiếu [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 8. Existing Test Results

### 8.1 Baseline an toàn đã chạy

| Lệnh | Kết quả |
| --- | --- |
| npm run lint | PASS, 0 error / 23 warning có sẵn |
| npm run typecheck | PASS |
| npm run check:unused | PASS |
| npm run test:unit | PASS, 29/29 |
| npm run test:admin-db | PASS, PGlite local |
| npm run test:variants-db | PASS, PGlite local |
| npm run test:admin-auth-db | PASS, PGlite local |
| node tests/community-database.cjs | PASS, PGlite local; script này có file nhưng chưa có npm script riêng |
| npm audit --json | PASS, 0 vulnerability |
| E2E fixture desktop/mobile | PASS, 66/66, 0 skipped/flaky, khoảng 7,5 phút |
| npm run build | PASS, Next.js 15.5.29; SITE_URL chỉ đặt cho tiến trình build |

Không chạy npm run test:e2e mặc định với backend .env.local. Chỉ dùng playwright.fixture.config.ts: server thay Supabase URL/key bằng stand-in 127.0.0.1:3101, reset/cart/coupon/order chỉ ghi dữ liệu giả local. Bộ được chọn: admin-isolation, community-popup, refactor, seo, stock, variants-policies.

PGlite không mở network và không dùng tài khoản production. Các test database có schema dựng bằng fixture và các SQL baseline, không phải bản clone đầy đủ production. Bộ community/variant có phần test role theo baseline cũ; bộ admin-auth riêng kiểm tra hardening mới. Không coi một suite cũ PASS là chứng minh mọi ACL của deployment mới.

### 8.2 Kiểm thử bổ sung phục vụ audit

Harness tạm trong .verification/promotion-v2/targeted-audit.cjs dùng bảng giả, constraint tiền/coupon chọn lọc từ catalog thực tế và bản sao function đang triển khai đã lấy bằng SELECT. Không sửa file test/source đã có. 13 scenario đạt:

1. Giả client price/discount bị bỏ qua; sale + percent tính đúng.
2. Fixed vượt subtotal bị clamp, max_discount có hiệu lực, không trừ ship.
3. Min subtotal, inactive, expired, future start đều bị chặn.
4. Dòng duplicate với qty âm không bù trừ được dòng hợp lệ.
5. Expected total giả bị từ chối.
6. Cùng request key trả order cũ; key khác dùng lại coupon thường được.
7. Free ship threshold dùng subtotal sau sale, trước coupon.
8. Tái gọi subscribe ẩn danh lấy được code đã cấp — **xác nhận gap, không phải test fail**.
9. Email khác bị chặn ở quote và cả direct place trigger.
10. Welcome đã dùng bị chặn với request key mới.
11. Cancel không hoàn welcome — xác nhận gap.
12. Re-subscribe ẩn danh bật lại opt-in và trả used state — xác nhận gap.
13. Giá riêng variant 0 được SQL chấp nhận — quy tắc business/SEO cần quyết định.

Harness ban đầu thiếu public set_order_status wrapper trong fixture; đã bổ sung bằng bản sao function đọc từ DB để chạy đủ case. Đây là thiếu sót của môi trường audit local, không ghi nhận thành lỗi production.

**Chưa kiểm chứng:** concurrent redemption nhiều kết nối PostgreSQL thật; live Auth customer/Admin API black-box; payment online không có module; WAF/rate-limit đầy đủ; campaign load/performance. Không dùng PGlite một kết nối hoặc Promise tuần tự để tuyên bố không có race.

### 8.3 Baseline tồn tại trước nâng cấp

- 23 warning ESLint: chủ yếu no-img-element và dependencies của useEffect (account/use-cart/use-storefront). Build pass vẫn có warning này, không gộp thành regression Promotion V2.
- Thiếu migration nền, không có generated DB types, thiếu quota/ledger/scope và các finding M-01–M-08 là trạng thái có sẵn.
- Playwright dev có cảnh báo cross-origin/NO_COLOR; không phải fail nghiệp vụ.
- .env.local local không có SITE_URL theo cấu hình phát triển có sẵn; build kiểm chứng đặt biến SITE_URL vào tiến trình, không sửa .env hoặc siteOrigin.

## 9. Proposed Architecture

Đây là đề xuất, **chưa triển khai**.

### 9.1 Tái sử dụng các boundary đã có

- Giữ Next.js, Supabase/Postgres, Admin subdomain, cart shape, transaction đặt đơn và các service wrapper hiện tại.
- Tách rõ ba khái niệm: giá gốc/sale public của product/variant; điều kiện/quyền dùng voucher; phí ship/ưu đãi ship. Cùng một màn hình Admin không có nghĩa chúng phải dùng chung rule.
- Duy trì SQL variant_effective_price làm authority giá; TS salePrice chỉ preview/SSR và được kiểm bằng contract test. Không viết coupon engine phía client rồi tin kết quả.
- Bổ sung evaluator promotion private trong PostgreSQL nhận dữ liệu dòng đã resolve từ database, eligibility người dùng hiện tại và thời gian DB. Không expose p_user_id hoặc p_now để client giả mạo chủ thể/thời điểm.
- Giữ public.quote_checkout và public.place_order_v09 như compatibility boundary. Nếu mở RPC V2, wrapper cũ tiếp tục hoạt động với semantics cũ cho đến khi cả app được chuyển; không đổi required parameter ngay.
- Quote chỉ đọc và giải thích totals/eligible lines/reason code, không tiêu lượt. Tất cả kiểm tra eligibility, quota, stock và total phải chạy lại lúc tạo đơn.
- Rule tạo discount public dùng cho listing/SEO phải thống nhất với giá bất kỳ khách đủ điều kiện công khai có thể mua. Voucher cá nhân/first-order không tự đưa vào Product Schema của crawler.
- Admin quản lý coupon qua lớp service hiện có, thêm validation/audit có ý nghĩa; không thêm service layer/network hop/Redis chỉ để thay REST thành tên mới.

### 9.2 Transaction và redemption

Mô hình gọn cho quy mô hiện tại:
1. Resolve idempotency key theo user/checkout intent; một kết quả cũ trả đúng order cũ.
2. Khóa coupon/variant cần thiết theo **một thứ tự chuẩn dùng chung cho create, cancel và release**. Không thêm lock coupon vào cuối cancel nếu create khóa coupon trước variant; phải kiểm tra nguy cơ đảo thứ tự/deadlock.
3. Kiểm active/date/audience/scope; tính eligible subtotal và discount bằng integer VND.
4. Kiểm quota tổng và quota user trong cùng transaction ghi ledger. Có thể bắt đầu bằng khóa row coupon rồi đếm ledger còn hiệu lực; counter tối ưu chỉ thêm khi workload cần, phải có reconciliation với ledger.
5. Chèn order + applied-rule snapshot + redemption + items, cập nhật kho. Mọi failure rollback tất cả; không “tăng used_count” qua một request frontend độc lập.
6. Cancel/refund nếu được phép hoàn lượt thì chuyển trạng thái redemption một lần, cùng transaction đổi order/stock; unique constraint và state transition ngăn double release.

Với COD, đề xuất đơn giản nhất cần shop duyệt là consume khi tạo đơn, release khi hủy hợp lệ. Không tự thêm reservation TTL, hàng đợi hay charge state machine khi chưa có payment online và chính sách timeout. Không cho quote tự giữ quota vô thời hạn.

### 9.3 Observability và QA

- Audit log Admin: actor auth UID, thời điểm, revision, field thay đổi; không ghi token/mật khẩu hay địa chỉ khách không cần thiết.
- Log reason code có cấu trúc, request ID và order/redemption ID; không phản hồi code hoặc thông tin riêng của email không thuộc người gọi.
- Generated DB types + return contract cho Quote/Order. Không ép type bằng cast rồi coi API đã validate.
- Theo dõi quota usage, failed eligibility, duplicate requests, rollback/deadlock và mismatch snapshot. Bắt đầu bằng PostgreSQL queries/Admin hiện có, chưa cần data warehouse.
- Concurrency tests phải chạy trên PostgreSQL local nhiều connection, không dùng production hoặc PGlite một connection để thay thế.

## 10. Proposed Database Changes

**Không có SQL migration nào được tạo/chạy ở Phase 0.** Danh sách dưới đây là thiết kế cần duyệt; không tạo tất cả bảng ngay.

| Thay đổi dự kiến | Tái sử dụng / mục đích | Điều kiện trước khi làm |
| --- | --- | --- |
| Baseline schema/migration | Thu hồi schema/history thực tế làm tài liệu chuẩn, giữ đúng objects/grants đã có | Review diff, dựng DB local trống thành công, không xóa/đổi history production |
| Mở rộng coupons | Nullable tổng quota/per-customer quota; revision/audience/scope flags đủ nhu cầu | Giữ code PK và FK community hiện tại; null nghĩa unlimited để preserve mã cũ; chốt semantics 0/null |
| coupon_redemptions | Liên kết coupon, user, order; discount thực tế, consumed/released timestamps, trạng thái/reason | Một coupon/đơn hiện tại: unique order/coupon; nếu tương lai nhiều mã phải thiết kế unique phù hợp, không khóa vào assumption vĩnh viễn |
| Coupon counters (tùy nhu cầu) | Tránh đếm ledger khi traffic lớn | Không bắt buộc ở lần đầu; tuyệt đối không duy trì độc lập với ledger/transaction |
| coupon_products / coupon_variants / coupon_categories | Target theo FK có thật thay vì mảng ID không kiểm soát | Chỉ thêm phạm vi shop xác nhận; category dùng women_categories.slug, không nhầm categories(name) nhóm Nữ |
| coupon_customers hoặc assignment tương đương | Audience riêng theo auth UID, có thể bảo toàn mapping email welcome cũ | Chốt UID/email và chuyển quyền khi đổi email; không coi biết code là ownership |
| Applied promotion snapshot | Snapshot revision/type/amount/scope thực áp dụng, tiền giảm, nguồn ưu đãi trên order | Có thể bắt đầu với một snapshot JSONB có version/check tối thiểu hoặc bảng order_promotions nếu thật sự cần nhiều rule; không tạo cả hai làm hai authority |
| Line discount allocation | Gross/effective unit price, line discount, net amount đủ cho partial return | Chốt rounding VND, phân bổ và hoàn ship; order aggregate giữ nguyên để tương thích |
| Audit thay đổi Admin | Revision/history phụ trợ, không sửa lịch sử applied order | Chốt ai được publish/sửa rule đang chạy và retention |
| promotions/campaigns | Group nhiều voucher và auto campaign sau này | Phase sau khi có nhu cầu nhiều mã/priority/automatic thật; chưa bắt buộc thêm ở Phase 1 |
| Mở loại free_shipping | Có engine ship discount và điều kiện/giới hạn tương ứng | Hiện CHECK kind chỉ percent/fixed và amount>0; không chỉ thêm enum rồi để amount/free-ship mâu thuẫn |

Yêu cầu integrity cho thiết kế mới:
- FK/unique/check cho quota, currency/nguyên VND và state transitions; index theo truy vấn thật như coupon/user/status và order_id. Không tạo trùng PK/unique lower(sku)/index hiện có.
- Bảng ledger/audit không cho khách INSERT/UPDATE trực tiếp; owner chỉ đọc phần được phép. Admin gate hiện tại được giữ.
- Public wrapper SECURITY INVOKER; helper privileged đặt private, search_path cố định, revoke PUBLIC/anon và kiểm auth rõ. Không dựa riêng tên schema để bảo vệ.
- Orders/items và tiền lịch sử không bị recalculation sau Admin sửa coupon/product.
- Mã thường legacy không có usage history đầy đủ: nếu backfill từ order phải định nghĩa status nào tính usage. Không gán một rule snapshot hiện tại cho đơn lịch sử rồi khẳng định đó là rule thật đã dùng.
- Welcome redeemed_order_id cần backfill ledger có nguồn legacy và chống trùng; không tự clear hoặc “tặng lại” mã đã dùng/hủy trước khi shop chốt.
- Không bắt buộc đổi PK coupons sang UUID. Nếu cần ID ổn định cho campaign dài hạn, thêm unique ID song song rồi chuyển FK có kiểm soát; không đổi code/FK đang dùng trong một bước.

## 11. Implementation Roadmap

| Giai đoạn | Phạm vi | Exit criteria |
| --- | --- | --- |
| Phase 0 — hiện tại | Audit, schema read-only, baseline, quyết định business | Tài liệu này; dừng, không sửa nghiệp vụ |
| Phase 1 — nền tảng an toàn | Baseline migration local, contract tests; thiết kế quota/redemption/cancel đã duyệt; hardening privacy/consent boundary | Dựng local được; preservation tests và multi-session race tests đạt; migration draft được review, chưa tự deploy |
| Phase 2 — voucher quản lý được | Mở rộng coupon/ledger/quota/audience/scope tối thiểu; Admin service/form phù hợp; snapshot rule | Quote và place cùng rule; quota không vượt khi đồng thời, retry/cancel không double-consume/release; read-only shadow comparison nếu cần |
| Phase 3 — campaign/automatic/stacking | Chỉ phần shop xác nhận: auto apply, priority/exclusion, quantity tiers, shipping voucher | Định nghĩa xung đột/rounding rõ; public pricing/Schema nhất quán, không đưa private eligibility vào SEO |
| Phase 4 — vận hành mở rộng | Reporting/audit/reconciliation và tuning theo workload | Có monitoring/rollback; không thêm hệ thống phân tán nếu chưa có nút thắt |

Không thêm payment gateway vào Phase 1 chỉ để triển khai voucher. Khi có online payment sau này, cần unique payment intent/webhook event, signature verification, trạng thái reserve/consume/release và reconciliation riêng, nằm trong phạm vi được chủ shop duyệt.

## 12. Breaking Changes and Migration Risks

1. **Mã/PK/FK:** community_subscribers đang FK coupons(code), welcome format được client validate cứng. Đổi code/format/PK phá mapping và popup; cần adapter hoặc version API.
2. **Ưu đãi cũ:** mặc định hiện unlimited + all items + stack sale. Đặt cap/scope/allow_sale=false mặc định sẽ đổi đơn khách đang quote. New fields nullable/default tương thích; không silently đổi semantics.
3. **Tiền đơn cũ:** giữ subtotal/discount/shipping_fee/total và unit_price hiện có. Historical snapshot thiếu rule thì ghi unknown/legacy, không tự suy chính sách mới.
4. **Ship threshold:** chuyển trước coupon sang sau coupon có thể làm khách phát sinh ship; phải chốt business và metadata/public policy đồng bộ.
5. **Quota timing:** consume lúc paid thay vì lúc pending COD mà không reservation sẽ oversubscribe; không để check và consume ở hai transaction riêng.
6. **Hủy/hoàn:** release sai trạng thái hoặc gọi hai lần sẽ tạo quota giả; partial return cần allocation, không dùng mỗi aggregate discount.
7. **Khóa:** order cancel hiện khóa order rồi stock, create khóa product/variant và trigger subscriber. Thêm coupon/counter locks phải thiết kế lại thứ tự chung, stress-test và retry deadlock có giới hạn.
8. **Idempotency:** đổi input cần version/payload binding nhưng cùng key phải trả kết quả cũ khi response thất lạc. Persist token xuyên reload có hạn theo intent, không reuse cho cart khác.
9. **RPC/ACL:** patch function qua pg_get_functiondef + string replace hiện phụ thuộc literal. Migration mới phải kiểm baseline và reviewed CREATE OR REPLACE; giữ/reapply đúng grants, search_path, RLS và Admin password gate.
10. **Source không là schema chuẩn:** chưa có baseline đầy đủ/type generation. Không chạy reset/diff/apply lên production để “đồng bộ” trong audit.
11. **Scope changes:** sản phẩm đổi danh mục, variant bị ngừng bán, may đo đổi profile: chốt scope xác định tại thời điểm nào; eligibility lúc place phải kiểm lại.
12. **Cache/SEO:** nếu sau này thêm cache, key/TTL không được bỏ qua sale end/audience/variant; giá private không cache public. Giữ no-store ở checkout/Admin; không dùng purge CDN như cơ chế đảm bảo đúng tiền.
13. **Time/currency:** giữ timestamptz và integer VND; không chuyển số sang float hoặc timezone local không có offset. Datetime-local của Admin cần biểu thị rõ timezone.
14. **Data retention:** ledger FK auth.users/order phải phù hợp quy trình xóa tài khoản và lưu chứng từ; không cascade xóa toàn bộ lịch sử tài chính tùy tiện.
15. **Rollout:** backup, local/staging rehearsal với dữ liệu tổng hợp, reviewed migration, app compatibility window và rollback cho code. Rollback code không tự undo redemption/order đã tạo.

## 13. Business Rules cần chủ shop xác nhận

Không tự chọn câu trả lời thay shop. Đây là các quyết định phải có trước khi sửa nghiệp vụ:

| ID | Quyết định | Hành vi hiện tại / điểm cần chốt |
| --- | --- | --- |
| BR-01 | Loại voucher giai đoạn đầu | Percent/fixed; có cần free_shipping ngay hay Phase sau? |
| BR-02 | Scope | All/product/variant/category; scope bao gồm/loại trừ ưu tiên thế nào, có hàng may đo không? |
| BR-03 | Min order & max discount | Tính trên toàn cart hay eligible subtotal; trước/sau sale/coupon; trần theo đơn hay item? Hiện toàn cart sau sale |
| BR-04 | Sale + coupon | Hiện luôn kết hợp; có muốn chặn hàng sale hay lấy ưu đãi tốt hơn? |
| BR-05 | Stacking | Một code hay code + free ship/auto campaign; priority, exclusion và tổng trần ra sao? |
| BR-06 | Quota | Tổng lượt, mỗi auth UID/email, ngân sách; null unlimited và 0 disabled có chấp nhận không? |
| BR-07 | Thời điểm tiêu lượt | Khi tạo pending COD, confirmed, completed hay paid; quote có reserve không, timeout nào được phép? |
| BR-08 | Hủy/hoàn | Hủy hợp lệ có hoàn lượt không; ai hủy; partial return có hoàn lượt/ship và bao nhiêu tiền? Không tự backfill/clear mã welcome cũ |
| BR-09 | Khách mới | Chưa từng tạo order, chưa paid/completed, hay chưa từng dùng mã; canceled/guest/đổi email có tính không? |
| BR-10 | Audience & privacy | Public ai biết mã hay assigned theo UID/email; phát mã/email lại cần xác minh nào; xử lý M-01 và re-opt-in thế nào? |
| BR-11 | Consent | Hủy nhận tin có giữ quyền dùng voucher không? Hiện vẫn giữ; không buộc marketing consent và eligibility thành một trạng thái nếu chưa duyệt |
| BR-12 | Timezone | Chiến dịch dùng Asia/Ho_Chi_Minh hay timezone Admin; end exclusive như hiện tại có giữ không? |
| BR-13 | Shipping | Ngưỡng trước/sau discount, ship giảm tối đa, có cần gần/xa/quốc gia/sản phẩm may đo? Hiện phí toàn shop và trước coupon |
| BR-14 | Giá 0 và rounding | Cho hàng tặng/giảm 100% không; xử lý Schema/listing; floor tổng hay phân bổ theo dòng và phần dư? |
| BR-15 | Sửa mã đang chạy | Ai được sửa/publish; code có immutable không; đơn đang quote xử lý khi revision đổi? |
| BR-16 | Legacy/backfill | Mã cũ tiếp tục unlimited hay cấp quota mới; tính usage từ status nào; dữ liệu thiếu snapshot ghi unknown hay cần đối soát? |
| BR-17 | Duplicate intent | Sau timeout/reload muốn khôi phục đơn đã tạo bằng cách nào; chặn nhiều order giống nhau trong bao lâu mà không chặn mua hợp lệ? |
| BR-18 | Phạm vi Phase 1 | Chỉ nền tảng backend/test hay gồm Admin UI tối thiểu; thay đổi nào được duyệt trước migration/deploy? |

## 14. Đề xuất nội dung Phase 1

**Đề xuất tên: “Pricing & Redemption Foundation”. Chưa bắt đầu.**

Đầu vào bắt buộc: xác nhận tối thiểu BR-02 đến BR-08, BR-10/11, BR-13/14 và BR-16/18; ưu tiên xử lý quyền truy cập/consent của welcome và bảo toàn hành vi mã cũ.

Bàn giao dự kiến:
1. Baseline schema + migration plan nhất quán với DB thực tế, dựng local từ trống và sinh DB types.
2. Contract và threat tests cho quote/place/cancel: expiry boundaries, min/max, fixed > subtotal, sale inheritance, scope/stacking đã chốt, forged input, wrong email, retry/reload.
3. Thiết kế ledger/quota tối thiểu và immutable applied-rule snapshot; SQL draft additive, review constraints/index/ACL/RLS. Không thêm campaign DSL/queue/Redis.
4. Local PostgreSQL concurrency suite: hai khách dùng suất cuối, một khách hai request keys, cùng key retry, cancel cùng lúc tạo mới, disable/expire/sửa coupon giữa quote và place, rollback khi thiếu kho, double cancel/release.
5. Privacy/consent fix design cho subscribe_community và migration compatibility popup; không tự gửi email thật hoặc thay Google OAuth.
6. Phương án giữ public RPC cũ, Admin password gate, cart/COD/tồn kho và public price/Schema; kế hoạch deploy/rollback trình riêng khi được yêu cầu.

Exit criteria Phase 1: rule được duyệt, local tests/contract/concurrency pass, không có mismatch quote-place-order, không mất dữ liệu và có kế hoạch migration có thể review. **Không phải sự cho phép tự chạy migration hoặc deploy.**

---

**STOP CONDITION:** Phase 0 kết thúc tại tài liệu audit và báo cáo kết quả. Không tự triển khai Phase 1.


## Phụ lục A — Chỉ mục file và tên hàm

Chỉ mục lấy từ AST của 111 file TS/TSX; table ở mục 3 mô tả chức năng từng luồng. Dòng nguồn chỉ có giá trị tại baseline commit. Dấu chấm thể hiện hàm lồng trong hook/component; handler JSX ẩn danh không được đặt tên giả. Các module ngoài pricing được ghi để xác định dependency, không có nghĩa đã pentest mọi tương tác của UI.

| File | Hàm có tên / type / cấu hình | Vai trò liên quan |
| --- | --- | --- |
| `app/[[...slug]]/page.tsx` | `generateMetadata` (L15); `Page` (L24) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/sitemap.ts` | `sitemap` (L9) | Discovery; không tính promotion |
| `app/robots.ts` | `robots` (L4) | Discovery; không tính promotion |
| `app/not-found.tsx` | `NotFound` (L3) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/lib/supabase-server.ts` | `getSupabaseServerConfig` (L4); `fetchSupabasePublic` (L11) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/lib/site.ts` | `siteOrigin` (L3) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/lib/format.ts` | `money` (L3); `localDateTime` (L5) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/lib/auth.ts` | `onReadyAuthStateChange` (L38) | Auth/ownership/session/portal |
| `app/lib/auth-cookies.ts` | `authCookieOptions` (L5); `hasAuthCookies` (L13); `portalCookies` (L16) | Auth/ownership/session/portal |
| `app/lib/admin-routing.ts` | `hostnameOf` (L4); `isLocalHostname` (L12); `isAdminHostname` (L16); `adminEntryUrl` (L20); `adminLoginPath` (L29); `storefrontUrl` (L33); `adminHostRoute` (L43); `isStoreHostname` (L63); `isAdminPortal` (L66); `portalRoleRedirect` (L69) | Auth/ownership/session/portal |
| `app/layout.tsx` | `Layout` (L28) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/brand/social-preview.png/route.tsx` | `GET` (L10) | Asset social preview, không phải API pricing |
| `app/admin/page.tsx` | `AdminPage` (L8) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/admin/login/page.tsx` | `AdminLoginPage` (L8) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/admin/layout.tsx` | `AdminLayout` (L6) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/storefront/use-storefront.ts` | `useStorefront` (L15); `useStorefront.writeSelection` (L35); `useStorefront.setSize` (L42); `useStorefront.setColor` (L46); `useStorefront.handler` (L79); `useStorefront.addToCart` (L101); `useStorefront.addToCart.matches` (L110); `useStorefront.openQuickAdd` (L122) | Điều phối storefront/cart/checkout và route |
| `app/features/storefront/store.tsx` | `Store` (L20); `Store.renderCard` (L59) | Điều phối storefront/cart/checkout và route |
| `app/features/storefront/store-content.tsx` | `StoreContent` (L20) | Điều phối storefront/cart/checkout và route |
| `app/features/storefront/routes.ts` | `isAllowedRoutePattern` (L16); `isKnownRoute` (L20) | Điều phối storefront/cart/checkout và route |
| `app/features/storefront/home-page.tsx` | `HomePage` (L14) | Điều phối storefront/cart/checkout và route |
| `app/features/storefront/hero-carousel.tsx` | `HeroCarousel` (L8); `HeroCarousel.visibility` (L29); `HeroCarousel.preference` (L30); `HeroCarousel.start` (L52); `HeroCarousel.move` (L53); `HeroCarousel.endDrag` (L65) | Điều phối storefront/cart/checkout và route |
| `app/features/checkout/use-checkout.ts` | `useCheckout` (L11); `useCheckout.calculate` (L28); `useCheckout.checkout` (L49) | Quote/place và contract tiền đơn |
| `app/features/checkout/types.ts` | `CheckoutQuote` | Quote/place và contract tiền đơn |
| `app/features/checkout/service.ts` | `quoteCheckout` (L4); `placeOrder` (L5) | Quote/place và contract tiền đơn |
| `app/features/checkout/checkout-page.tsx` | `CheckoutPage` (L27) | Quote/place và contract tiền đơn |
| `app/features/seo/structured-data.tsx` | `StructuredData` (L4) | Metadata/Schema public; không áp coupon riêng tư |
| `app/features/seo/seo.ts` | `compactText` (L18); `absoluteImage` (L22); `productImages` (L32); `productAtPath` (L36); `isPrivatePage` (L40); `categoryName` (L44); `publicPageTitle` (L48); `pageBreadcrumbs` (L66); `productAvailability` (L84); `singleProductSchema` (L91); `productSchema` (L125); `pageSchema` (L151); `serializeJsonLd` (L173); `publicMetadata` (L177); `sitemapPaths` (L208) | Metadata/Schema public; không áp coupon riêng tư |
| `app/features/seo/branding.ts` | Constants/configuration, không có hàm có tên | Metadata/Schema public; không áp coupon riêng tư |
| `app/features/account/use-account.ts` | `useAccount` (L12); `useAccount.run` (L72); `useAccount.check` (L83); `useAccount.googleSignIn` (L89); `useAccount.submit` (L96) | Auth/ownership/session/portal |
| `app/features/account/types.ts` | `Address` | Auth/ownership/session/portal |
| `app/features/account/service.ts` | `getProfile` (L3); `getAddresses` (L7); `getUserRole` (L11); `updatePassword` (L15); `requestPasswordReset` (L19); `registerAccount` (L21); `loginAccount` (L23); `saveProfile` (L25); `deleteAddress` (L29); `addAddress` (L33); `googleSignInUrl` (L46); `verifiedAccountRole` (L68) | Auth/ownership/session/portal |
| `app/features/account/oauth.ts` | `googleCallbackError` (L1) | Auth/ownership/session/portal |
| `app/features/account/google-sign-in.tsx` | `GoogleSignIn` (L5) | Auth/ownership/session/portal |
| `app/features/account/address-book.tsx` | `AddressBook` (L18) | Auth/ownership/session/portal |
| `app/features/account/account.tsx` | `Account` (L20) | Auth/ownership/session/portal |
| `app/error.tsx` | `ErrorPage` (L3) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/features/community/community-admin.tsx` | `CommunityAdmin` (L7); `CommunityAdmin.load` (L13); `CommunityAdmin.unsubscribe` (L24) | Phát/redeem welcome và consent; logic quyết định ở DB |
| `app/features/community/service.ts` | `subscribeCommunity` (L4); `listCommunitySubscribers` (L15); `setCommunitySubscribed` (L18) | Phát/redeem welcome và consent; logic quyết định ở DB |
| `app/features/community/community-popup.tsx` | `CommunityPopup` (L14); `CommunityPopup.dismiss` (L37); `CommunityPopup.submit` (L42); `CommunityPopup.copy` (L55) | Phát/redeem welcome và consent; logic quyết định ở DB |
| `app/features/policies/policies.ts` | `integer` (L10); `validCountries` (L12); `validDays` (L13); `validShipping` (L14); `validReturns` (L17); `policyError` (L22); `shippingRates` (L29) | Policy ship/return và Schema, không thay pricing theo địa chỉ |
| `app/features/policies/schema.ts` | `money` (L5); `duration` (L6); `regions` (L7); `shippingService` (L8); `shippingService.condition` (L11); `returnPolicy` (L21); `offerPolicies` (L34); `organizationPolicies` (L47) | Policy ship/return và Schema, không thay pricing theo địa chỉ |
| `app/features/policies/policy-page.tsx` | `countryName` (L7); `PolicyPage` (L8) | Policy ship/return và Schema, không thay pricing theo địa chỉ |
| `app/features/policies/policy-admin.tsx` | `PolicyAdmin` (L5); `PolicyAdmin.edit` (L10); `PolicyAdmin.save` (L13); `PolicyAdmin.text` (L25); `PolicyAdmin.number` (L26); `PolicyAdmin.select` (L27) | Policy ship/return và Schema, không thay pricing theo địa chỉ |
| `app/features/legal/policy-content.tsx` | `OwnerNote` (L7); `policySections` (L127) | Nội dung chính sách; không phải engine hoàn tiền |
| `app/features/legal/pages.ts` | `isLegalPath` (L13) | Nội dung chính sách; không phải engine hoàn tiền |
| `app/features/legal/legal-page.tsx` | `LegalPage` (L9) | Nội dung chính sách; không phải engine hoàn tiền |
| `app/components/brand-logo.tsx` | `BrandLogo` (L11) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/components/store-header.tsx` | `StoreHeader` (L29); `StoreHeader.handleSubmit` (L49); `StoreHeader.handleMobileSearchToggle` (L54) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/components/store-footer.tsx` | `StoreFooter` (L8) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/components/media-upload.tsx` | `MediaUpload` (L18); `MediaUpload.upload` (L24) | UI/route/utility dùng chung, không có coupon evaluator |
| `app/features/commerce/use-commerce-admin.ts` | `useCommerceAdmin` (L8); `useCommerceAdmin.load` (L14); `useCommerceAdmin.run` (L26); `useCommerceAdmin.save` (L41); `useCommerceAdmin.save.date` (L44) | Coupon/ship Admin; xem mục 3 và 5 |
| `app/features/commerce/types.ts` | `Coupon`, `Shipping` | Coupon/ship Admin; xem mục 3 và 5 |
| `app/features/commerce/service.ts` | `listCoupons` (L4); `getShipping` (L8); `saveCoupon` (L12); `updateShipping` (L16); `setCouponActive` (L28) | Coupon/ship Admin; xem mục 3 và 5 |
| `app/features/commerce/coupon-form.tsx` | `CouponForm` (L14) | Coupon/ship Admin; xem mục 3 và 5 |
| `app/features/commerce/commerce-admin.tsx` | `CommerceAdmin` (L9) | Coupon/ship Admin; xem mục 3 và 5 |
| `app/features/cms/admin-service.ts` | `listCategories` (L6); `listContent` (L10); `getSettings` (L14); `updateCategory` (L18); `createCategory` (L22); `updateContent` (L26); `createContent` (L30); `updateSettings` (L34) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/category-editor.tsx` | `CategoryEditor` (L14) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/cms-admin.tsx` | `CMSAdmin` (L8) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/media.ts` | `heroBanners` (L16) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/use-cms-admin.ts` | `useCMSAdmin` (L7); `useCMSAdmin.load` (L18); `useCMSAdmin.run` (L35); `useCMSAdmin.saveCat` (L49); `useCMSAdmin.saveContent` (L63) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/types.ts` | `Category`, `Content`, `Settings`, `CMS` | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/content-editor.tsx` | `ContentEditor` (L17) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/settings-editor.tsx` | `SettingsEditor` (L16) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/server-service.ts` | `getCMS` (L5); `read` (L7) | CMS/category/settings dùng ở catalog/policy |
| `app/features/cms/editorial.tsx` | `Editorial` (L7) | CMS/category/settings dùng ở catalog/policy |
| `app/features/orders/constants.ts` | Constants/configuration, không có hàm có tên | Order snapshot, quyền đọc và status/COD |
| `app/features/cms/content.ts` | Constants/configuration, không có hàm có tên | CMS/category/settings dùng ở catalog/policy |
| `app/features/admin/admin-login.tsx` | `AdminLogin` (L9); `AdminLogin.submit` (L12) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/admin-page.tsx` | `Admin` (L36) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/admin-dashboard.tsx` | `AdminDashboard` (L16) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/orders/use-customer-orders.ts` | `useCustomerOrders` (L7) | Order snapshot, quyền đọc và status/COD |
| `app/features/orders/types.ts` | `Order` | Order snapshot, quyền đọc và status/COD |
| `app/features/orders/service.ts` | `setOrderStatus` (L4); `updateCODOrder` (L11); `listCustomerOrders` (L19) | Order snapshot, quyền đọc và status/COD |
| `app/features/orders/order-details.tsx` | `OrderDetails` (L5) | Order snapshot, quyền đọc và status/COD |
| `app/features/orders/customer-orders.tsx` | `CustomerOrders` (L9) | Order snapshot, quyền đọc và status/COD |
| `app/features/admin/order-panel.tsx` | `AdminOrders` (L21) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/media-utils.ts` | `describeMedia` (L15); `isHttpsUrl` (L24); `prepareImage` (L29) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/media-editor.tsx` | `MediaEditor` (L10); `MediaEditor.add` (L17); `MediaEditor.move` (L22) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/inventory-panel.tsx` | `InventoryPanel` (L17) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/export-csv.ts` | `csvCell` (L2); `downloadCSV` (L8) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/customer-table.tsx` | `CustomerTable` (L12) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/color-picker.tsx` | `ColorPicker` (L9); `ColorPicker.toggle` (L15) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/auth-service.ts` | `hasAdminAccess` (L2) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/server-auth.ts` | `adminIdentity` (L6) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/product-validation.ts` | `readProductFields` (L6); `validateProduct` (L25) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/product-table.tsx` | `ProductTable` (L22); `ProductTable.exportProducts` (L31); `ProductTable.bulk` (L34) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/product-form.tsx` | `ProductForm` (L22); `ProductForm.warn` (L34) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/stock-history.tsx` | `StockHistory` (L12) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/service.ts` | `saveAdminProduct` (L7); `setProductsActive` (L11); `listProducts` (L15); `listVariants` (L19); `listProfiles` (L23); `listOrders` (L27); `listStockHistory` (L31); `updateProduct` (L39); `createProduct` (L43); `createVariants` (L47); `setProductActive` (L51); `updateStock` (L60) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/types.ts` | `Profile`, `StockHistoryEntry` | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/admin/use-admin.ts` | `useAdmin` (L15); `useAdmin.navigate` (L34); `useAdmin.openEditor` (L39); `useAdmin.load` (L42); `useAdmin.verify` (L80); `useAdmin.verify.isCurrent` (L81); `useAdmin.current` (L138); `useAdmin.run` (L152); `useAdmin.save` (L165); `useAdmin.save.saleDate` (L174) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/cart/cart-lines.tsx` | `CartLines` (L20) | State/cart identity và subtotal preview |
| `app/features/cart/cart-drawer.tsx` | `CartDrawer` (L12) | State/cart identity và subtotal preview |
| `app/features/cart/cart-utils.ts` | `appendCartLine` (L5); `cartCount` (L12); `cartSubtotal` (L16) | State/cart identity và subtotal preview |
| `app/features/cart/service.ts` | `loadCustomerState` (L4); `saveCustomerState` (L12) | State/cart identity và subtotal preview |
| `app/features/catalog/constants.ts` | Constants/configuration, không có hàm có tên | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/colors.ts` | `colorName` (L13) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/product-card.tsx` | `ProductCard` (L16) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/product-detail.tsx` | `ProductDetail` (L33); `ProductDetail.selectMedia` (L66); `ProductDetail.start` (L109); `ProductDetail.move` (L113) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/product-lightbox.tsx` | `ProductLightbox` (L13) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/cart/use-cart.ts` | `useCart` (L11); `useCart.changeCart` (L23); `useCart.clean` (L57); `useCart.load` (L59); `useCart.toggleFavorite` (L111) | State/cart identity và subtotal preview |
| `app/features/admin/variant-editor.tsx` | `VariantEditor` (L7); `VariantEditor.local` (L11); `VariantEditor.nullable` (L16); `VariantEditor.date` (L17) | Admin product/variant/stock/order; RLS/RPC là authority |
| `app/features/cart/types.ts` | `CartLine` | State/cart identity và subtotal preview |
| `app/features/catalog/product-listing.tsx` | `ProductListing` (L37); `ProductListing.clearAllFilters` (L77) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/variants.ts` | `selectedVariant` (L4); `selectedVariant.one` (L6); `variantUrl` (L9); `variantProduct` (L14); `salePrice` (L21) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/types.ts` | `Product`, `AdminProduct`, `ProductVariant`, `Variant` | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/stock.ts` | `variantStock` (L4); `colorInStock` (L9); `cartStockError` (L13) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/size-guide.tsx` | `SizeGuide` (L10) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/server-service.ts` | `getCatalog` (L6) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/selectors.ts` | `normalizeSearch` (L3); `selectProducts` (L21) | Giá public/variant, stock và hiển thị lựa chọn |
| `app/features/catalog/quick-add.tsx` | `QuickAdd` (L22) | Giá public/variant, stock và hiển thị lựa chọn |

`middleware.ts` — `middleware` và matcher: host/session/cache; mô tả ở mục 3. Các SQL migration và test baseline được liệt kê ở mục 4/8. Không có repositories directory hoặc business Server Actions/API route riêng được tìm thấy trong source.

## Phụ lục B — Schema public thực tế (catalog snapshot)

Đây là metadata read-only của database đang triển khai, không phải SQL migration được phép chạy. Nullable YES tương ứng cột nhận NULL; default “—” là không có expression default (identity ghi riêng).

### addresses

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `uuid / uuid` | NO | `gen_random_uuid()` | NO |
| `user_id` | `uuid / uuid` | NO | — | NO |
| `recipient` | `text / text` | NO | — | NO |
| `phone` | `text / text` | NO | — | NO |
| `address` | `text / text` | NO | — | NO |

### categories

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `name` | `text / text` | NO | — | NO |
| `slug` | `text / text` | NO | — | NO |

### community_subscribers

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `uuid / uuid` | NO | `gen_random_uuid()` | NO |
| `email` | `text / text` | NO | — | NO |
| `coupon_code` | `text / text` | NO | — | NO |
| `created_at` | `timestamp with time zone / timestamptz` | NO | `now()` | NO |
| `consented_at` | `timestamp with time zone / timestamptz` | NO | `now()` | NO |
| `consent_version` | `text / text` | NO | `'community-v1'::text` | NO |
| `subscribed` | `boolean / bool` | NO | `true` | NO |
| `redeemed_order_id` | `uuid / uuid` | YES | — | NO |

### coupons

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `code` | `text / text` | NO | — | NO |
| `kind` | `text / text` | NO | — | NO |
| `amount` | `integer / int4` | NO | — | NO |
| `min_subtotal` | `integer / int4` | NO | `0` | NO |
| `max_discount` | `integer / int4` | YES | — | NO |
| `active` | `boolean / bool` | NO | `false` | NO |
| `starts_at` | `timestamp with time zone / timestamptz` | YES | — | NO |
| `ends_at` | `timestamp with time zone / timestamptz` | YES | — | NO |

### customer_state

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `user_id` | `uuid / uuid` | NO | — | NO |
| `cart` | `jsonb / jsonb` | NO | `'[]'::jsonb` | NO |
| `wishlist` | `jsonb / jsonb` | NO | `'[]'::jsonb` | NO |

### order_items

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `bigint / int8` | NO | — | YES |
| `order_id` | `uuid / uuid` | NO | — | NO |
| `variant_id` | `bigint / int8` | NO | — | NO |
| `product_name` | `text / text` | NO | — | NO |
| `size` | `text / text` | NO | — | NO |
| `color` | `text / text` | NO | — | NO |
| `quantity` | `integer / int4` | NO | — | NO |
| `unit_price` | `integer / int4` | NO | — | NO |
| `variant_sku` | `text / text` | YES | — | NO |

### orders

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `uuid / uuid` | NO | `gen_random_uuid()` | NO |
| `user_id` | `uuid / uuid` | NO | — | NO |
| `request_id` | `uuid / uuid` | NO | — | NO |
| `recipient` | `text / text` | NO | — | NO |
| `phone` | `text / text` | NO | — | NO |
| `address` | `text / text` | NO | — | NO |
| `note` | `text / text` | NO | `''::text` | NO |
| `total` | `bigint / int8` | NO | `0` | NO |
| `status` | `text / text` | NO | `'pending'::text` | NO |
| `created_at` | `timestamp with time zone / timestamptz` | NO | `now()` | NO |
| `subtotal` | `bigint / int8` | NO | `0` | NO |
| `discount` | `bigint / int8` | NO | `0` | NO |
| `shipping_fee` | `bigint / int8` | NO | `0` | NO |
| `coupon_code` | `text / text` | YES | — | NO |
| `payment_method` | `text / text` | NO | `'cod'::text` | NO |
| `payment_status` | `text / text` | NO | `'unpaid'::text` | NO |
| `tracking_code` | `text / text` | NO | `''::text` | NO |

### product_variants

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `bigint / int8` | NO | — | YES |
| `product_id` | `integer / int4` | NO | — | NO |
| `size` | `text / text` | NO | — | NO |
| `color` | `text / text` | NO | — | NO |
| `stock` | `integer / int4` | NO | `0` | NO |
| `sku` | `text / text` | NO | — | NO |
| `price` | `integer / int4` | YES | — | NO |
| `sale_price` | `integer / int4` | YES | — | NO |
| `sale_starts_at` | `timestamp with time zone / timestamptz` | YES | — | NO |
| `sale_ends_at` | `timestamp with time zone / timestamptz` | YES | — | NO |
| `images` | `ARRAY / _text` | YES | — | NO |

### products

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `integer / int4` | NO | — | YES |
| `name` | `text / text` | NO | — | NO |
| `price` | `integer / int4` | NO | — | NO |
| `category` | `text / text` | NO | — | NO |
| `images` | `ARRAY / _text` | NO | — | NO |
| `colors` | `ARRAY / _text` | NO | — | NO |
| `active` | `boolean / bool` | NO | `true` | NO |
| `subcategory_slug` | `text / text` | YES | — | NO |
| `sku` | `text / text` | YES | — | NO |
| `description` | `text / text` | NO | `''::text` | NO |
| `sale_price` | `integer / int4` | YES | — | NO |
| `sale_starts_at` | `timestamp with time zone / timestamptz` | YES | — | NO |
| `sale_ends_at` | `timestamp with time zone / timestamptz` | YES | — | NO |
| `video_urls` | `ARRAY / _text` | NO | `'{}'::text[]` | NO |
| `color_names` | `jsonb / jsonb` | NO | `'{}'::jsonb` | NO |
| `made_to_order` | `boolean / bool` | NO | `false` | NO |

### profiles

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `user_id` | `uuid / uuid` | NO | — | NO |
| `full_name` | `text / text` | NO | `''::text` | NO |
| `phone` | `text / text` | NO | `''::text` | NO |

### stock_history

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `bigint / int8` | NO | — | YES |
| `variant_id` | `bigint / int8` | NO | — | NO |
| `previous_stock` | `integer / int4` | NO | — | NO |
| `new_stock` | `integer / int4` | NO | — | NO |
| `actor_id` | `uuid / uuid` | YES | — | NO |
| `created_at` | `timestamp with time zone / timestamptz` | NO | `now()` | NO |

### store_content

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `bigint / int8` | NO | — | YES |
| `kind` | `text / text` | NO | — | NO |
| `slug` | `text / text` | NO | — | NO |
| `title` | `text / text` | NO | — | NO |
| `body` | `text / text` | NO | `''::text` | NO |
| `image_url` | `text / text` | NO | — | NO |
| `position` | `integer / int4` | NO | `0` | NO |
| `active` | `boolean / bool` | NO | `false` | NO |

### store_settings

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `id` | `integer / int4` | NO | — | NO |
| `brand` | `text / text` | NO | `'SCARLET ROSE'::text` | NO |
| `logo_url` | `text / text` | NO | `''::text` | NO |
| `hotline` | `text / text` | NO | `''::text` | NO |
| `about` | `text / text` | NO | `''::text` | NO |
| `shipping_fee` | `integer / int4` | NO | `0` | NO |
| `free_shipping_min` | `integer / int4` | NO | `0` | NO |
| `commerce_policies` | `jsonb / jsonb` | NO | `'{}'::jsonb` | NO |

### user_roles

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `user_id` | `uuid / uuid` | NO | — | NO |
| `role` | `text / text` | NO | — | NO |

### women_categories

RLS=true, FORCE RLS=false.

| Cột | Type / UDT | Nullable | Default | Identity |
| --- | --- | --- | --- | --- |
| `slug` | `text / text` | NO | — | NO |
| `name` | `text / text` | NO | — | NO |
| `active` | `boolean / bool` | NO | `true` | NO |

### B.1 Constraint thực tế (80)

Kind: p=primary key, f=foreign key, u=unique, c=check. Unique SKU variant theo lower(sku) là index ở B.2, không phải pg_constraint row.

| Bảng | Tên | Kind | Định nghĩa |
| --- | --- | --- | --- |
| `products` | `products_category_fkey` | f | `FOREIGN KEY (category) REFERENCES categories(name)` |
| `categories` | `categories_pkey` | p | `PRIMARY KEY (name)` |
| `categories` | `categories_slug_key` | u | `UNIQUE (slug)` |
| `products` | `products_price_check` | c | `CHECK ((price >= 0))` |
| `products` | `products_pkey` | p | `PRIMARY KEY (id)` |
| `product_variants` | `product_variants_size_check` | c | `CHECK ((size = ANY (ARRAY['S'::text, 'M'::text, 'L'::text, 'XL'::text, 'XXL'::text])))` |
| `product_variants` | `product_variants_stock_check` | c | `CHECK ((stock >= 0))` |
| `product_variants` | `product_variants_pkey` | p | `PRIMARY KEY (id)` |
| `product_variants` | `product_variants_product_id_size_color_key` | u | `UNIQUE (product_id, size, color)` |
| `product_variants` | `product_variants_product_id_fkey` | f | `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE` |
| `profiles` | `profiles_pkey` | p | `PRIMARY KEY (user_id)` |
| `profiles` | `profiles_user_id_fkey` | f | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| `addresses` | `addresses_pkey` | p | `PRIMARY KEY (id)` |
| `addresses` | `addresses_user_id_fkey` | f | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| `customer_state` | `customer_state_cart_check` | c | `CHECK ((jsonb_typeof(cart) = 'array'::text))` |
| `customer_state` | `customer_state_wishlist_check` | c | `CHECK ((jsonb_typeof(wishlist) = 'array'::text))` |
| `customer_state` | `customer_state_pkey` | p | `PRIMARY KEY (user_id)` |
| `customer_state` | `customer_state_user_id_fkey` | f | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| `user_roles` | `user_roles_role_check` | c | `CHECK ((role = ANY (ARRAY['customer'::text, 'admin'::text])))` |
| `user_roles` | `user_roles_pkey` | p | `PRIMARY KEY (user_id)` |
| `user_roles` | `user_roles_user_id_fkey` | f | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| `orders` | `orders_total_check` | c | `CHECK ((total >= 0))` |
| `store_content` | `store_content_slug_check` | c | `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))` |
| `orders` | `orders_status_check` | c | `CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'packing'::text, 'shipping'::text, 'completed'::text, 'cancelled'::text])))` |
| `orders` | `orders_pkey` | p | `PRIMARY KEY (id)` |
| `orders` | `orders_user_id_request_id_key` | u | `UNIQUE (user_id, request_id)` |
| `orders` | `orders_user_id_fkey` | f | `FOREIGN KEY (user_id) REFERENCES auth.users(id)` |
| `order_items` | `order_items_quantity_check` | c | `CHECK ((quantity > 0))` |
| `order_items` | `order_items_unit_price_check` | c | `CHECK ((unit_price >= 0))` |
| `order_items` | `order_items_pkey` | p | `PRIMARY KEY (id)` |
| `order_items` | `order_items_order_id_fkey` | f | `FOREIGN KEY (order_id) REFERENCES orders(id)` |
| `order_items` | `order_items_variant_id_fkey` | f | `FOREIGN KEY (variant_id) REFERENCES product_variants(id)` |
| `stock_history` | `stock_history_pkey` | p | `PRIMARY KEY (id)` |
| `stock_history` | `stock_history_variant_id_fkey` | f | `FOREIGN KEY (variant_id) REFERENCES product_variants(id)` |
| `women_categories` | `women_categories_slug_check` | c | `CHECK ((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text))` |
| `women_categories` | `women_categories_name_check` | c | `CHECK (((length(name) >= 1) AND (length(name) <= 100)))` |
| `women_categories` | `women_categories_pkey` | p | `PRIMARY KEY (slug)` |
| `products` | `products_sku_key` | u | `UNIQUE (sku)` |
| `products` | `products_subcategory_slug_fkey` | f | `FOREIGN KEY (subcategory_slug) REFERENCES women_categories(slug)` |
| `store_content` | `store_content_kind_check` | c | `CHECK ((kind = ANY (ARRAY['banner'::text, 'collection'::text, 'article'::text])))` |
| `store_content` | `store_content_title_check` | c | `CHECK (((length(title) >= 1) AND (length(title) <= 200)))` |
| `store_content` | `store_content_image_url_check` | c | `CHECK ((image_url ~ '^https://'::text))` |
| `store_content` | `store_content_pkey` | p | `PRIMARY KEY (id)` |
| `store_content` | `store_content_kind_slug_key` | u | `UNIQUE (kind, slug)` |
| `store_settings` | `store_settings_id_check` | c | `CHECK ((id = 1))` |
| `store_settings` | `store_settings_pkey` | p | `PRIMARY KEY (id)` |
| `store_settings` | `store_settings_shipping_fee_check` | c | `CHECK ((shipping_fee >= 0))` |
| `store_settings` | `store_settings_free_shipping_min_check` | c | `CHECK ((free_shipping_min >= 0))` |
| `products` | `products_check` | c | `CHECK (((sale_price >= 0) AND (sale_price < price)))` |
| `products` | `sale_window_valid` | c | `CHECK (((sale_ends_at IS NULL) OR (sale_starts_at IS NULL) OR (sale_ends_at > sale_starts_at)))` |
| `coupons` | `coupons_code_check` | c | `CHECK ((code ~ '^[A-Z0-9_-]{3,32}$'::text))` |
| `coupons` | `coupons_kind_check` | c | `CHECK ((kind = ANY (ARRAY['percent'::text, 'fixed'::text])))` |
| `coupons` | `coupons_amount_check` | c | `CHECK ((amount > 0))` |
| `coupons` | `coupons_min_subtotal_check` | c | `CHECK ((min_subtotal >= 0))` |
| `coupons` | `coupons_max_discount_check` | c | `CHECK ((max_discount > 0))` |
| `coupons` | `coupons_check` | c | `CHECK (((kind <> 'percent'::text) OR (amount <= 100)))` |
| `coupons` | `coupons_check1` | c | `CHECK (((ends_at IS NULL) OR (starts_at IS NULL) OR (ends_at > starts_at)))` |
| `coupons` | `coupons_pkey` | p | `PRIMARY KEY (code)` |
| `orders` | `orders_subtotal_check` | c | `CHECK ((subtotal >= 0))` |
| `orders` | `orders_discount_check` | c | `CHECK ((discount >= 0))` |
| `orders` | `orders_shipping_fee_check` | c | `CHECK ((shipping_fee >= 0))` |
| `orders` | `orders_payment_method_check` | c | `CHECK ((payment_method = 'cod'::text))` |
| `orders` | `orders_payment_status_check` | c | `CHECK ((payment_status = ANY (ARRAY['unpaid'::text, 'paid'::text])))` |
| `product_variants` | `variant_price_valid` | c | `CHECK (((price IS NULL) OR (price >= 0)))` |
| `orders` | `orders_amounts_valid` | c | `CHECK (((discount <= subtotal) AND (total = ((subtotal - discount) + shipping_fee))))` |
| `products` | `products_media_valid` | c | `CHECK (valid_product_media(video_urls, color_names))` |
| `products` | `products_images_check` | c | `CHECK (((NOT active) OR (cardinality(images) >= 2)))` |
| `products` | `products_colors_check` | c | `CHECK (((NOT active) OR (cardinality(colors) > 0)))` |
| `community_subscribers` | `community_subscribers_email_check` | c | `CHECK (((email = lower(btrim(email))) AND ((length(email) >= 3) AND (length(email) <= 254))))` |
| `community_subscribers` | `community_subscribers_pkey` | p | `PRIMARY KEY (id)` |
| `community_subscribers` | `community_subscribers_email_key` | u | `UNIQUE (email)` |
| `community_subscribers` | `community_subscribers_coupon_code_key` | u | `UNIQUE (coupon_code)` |
| `community_subscribers` | `community_subscribers_redeemed_order_id_key` | u | `UNIQUE (redeemed_order_id)` |
| `community_subscribers` | `community_subscribers_coupon_code_fkey` | f | `FOREIGN KEY (coupon_code) REFERENCES coupons(code)` |
| `community_subscribers` | `community_subscribers_redeemed_order_id_fkey` | f | `FOREIGN KEY (redeemed_order_id) REFERENCES orders(id)` |
| `product_variants` | `variant_sku_valid` | c | `CHECK ((((length(sku) >= 1) AND (length(sku) <= 80)) AND (sku !~ '[[:space:]]'::text)))` |
| `product_variants` | `variant_sale_valid` | c | `CHECK (((sale_price IS NULL) OR ((price IS NOT NULL) AND (sale_price >= 0) AND (sale_price < price))))` |
| `product_variants` | `variant_sale_dates` | c | `CHECK ((((sale_price IS NOT NULL) OR ((sale_starts_at IS NULL) AND (sale_ends_at IS NULL))) AND ((sale_starts_at IS NULL) OR (sale_ends_at IS NULL) OR (sale_starts_at < sale_ends_at))))` |
| `product_variants` | `variant_images_valid` | c | `CHECK (valid_variant_images(images))` |
| `store_settings` | `commerce_policies_valid` | c | `CHECK (valid_commerce_policies(commerce_policies))` |

### B.2 Index thực tế (32)

| Bảng | Tên | Định nghĩa |
| --- | --- | --- |
| `products` | `products_pkey` | `CREATE UNIQUE INDEX products_pkey ON public.products USING btree (id)` |
| `products` | `products_category_idx` | `CREATE INDEX products_category_idx ON public.products USING btree (category)` |
| `products` | `products_sku_key` | `CREATE UNIQUE INDEX products_sku_key ON public.products USING btree (sku)` |
| `products` | `products_subcategory_idx` | `CREATE INDEX products_subcategory_idx ON public.products USING btree (subcategory_slug)` |
| `categories` | `categories_pkey` | `CREATE UNIQUE INDEX categories_pkey ON public.categories USING btree (name)` |
| `categories` | `categories_slug_key` | `CREATE UNIQUE INDEX categories_slug_key ON public.categories USING btree (slug)` |
| `product_variants` | `product_variants_pkey` | `CREATE UNIQUE INDEX product_variants_pkey ON public.product_variants USING btree (id)` |
| `product_variants` | `product_variants_product_id_size_color_key` | `CREATE UNIQUE INDEX product_variants_product_id_size_color_key ON public.product_variants USING btree (product_id, size, color)` |
| `product_variants` | `product_variants_sku_unique` | `CREATE UNIQUE INDEX product_variants_sku_unique ON public.product_variants USING btree (lower(sku))` |
| `profiles` | `profiles_pkey` | `CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (user_id)` |
| `addresses` | `addresses_pkey` | `CREATE UNIQUE INDEX addresses_pkey ON public.addresses USING btree (id)` |
| `addresses` | `addresses_user_idx` | `CREATE INDEX addresses_user_idx ON public.addresses USING btree (user_id)` |
| `customer_state` | `customer_state_pkey` | `CREATE UNIQUE INDEX customer_state_pkey ON public.customer_state USING btree (user_id)` |
| `order_items` | `order_items_pkey` | `CREATE UNIQUE INDEX order_items_pkey ON public.order_items USING btree (id)` |
| `order_items` | `order_items_order_idx` | `CREATE INDEX order_items_order_idx ON public.order_items USING btree (order_id)` |
| `order_items` | `order_items_variant_idx` | `CREATE INDEX order_items_variant_idx ON public.order_items USING btree (variant_id)` |
| `user_roles` | `user_roles_pkey` | `CREATE UNIQUE INDEX user_roles_pkey ON public.user_roles USING btree (user_id)` |
| `stock_history` | `stock_history_pkey` | `CREATE UNIQUE INDEX stock_history_pkey ON public.stock_history USING btree (id)` |
| `stock_history` | `stock_history_variant_idx` | `CREATE INDEX stock_history_variant_idx ON public.stock_history USING btree (variant_id)` |
| `women_categories` | `women_categories_pkey` | `CREATE UNIQUE INDEX women_categories_pkey ON public.women_categories USING btree (slug)` |
| `store_content` | `store_content_pkey` | `CREATE UNIQUE INDEX store_content_pkey ON public.store_content USING btree (id)` |
| `store_content` | `store_content_kind_slug_key` | `CREATE UNIQUE INDEX store_content_kind_slug_key ON public.store_content USING btree (kind, slug)` |
| `coupons` | `coupons_pkey` | `CREATE UNIQUE INDEX coupons_pkey ON public.coupons USING btree (code)` |
| `orders` | `orders_pkey` | `CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)` |
| `orders` | `orders_user_id_request_id_key` | `CREATE UNIQUE INDEX orders_user_id_request_id_key ON public.orders USING btree (user_id, request_id)` |
| `orders` | `orders_user_idx` | `CREATE INDEX orders_user_idx ON public.orders USING btree (user_id)` |
| `community_subscribers` | `community_subscribers_pkey` | `CREATE UNIQUE INDEX community_subscribers_pkey ON public.community_subscribers USING btree (id)` |
| `community_subscribers` | `community_subscribers_email_key` | `CREATE UNIQUE INDEX community_subscribers_email_key ON public.community_subscribers USING btree (email)` |
| `community_subscribers` | `community_subscribers_coupon_code_key` | `CREATE UNIQUE INDEX community_subscribers_coupon_code_key ON public.community_subscribers USING btree (coupon_code)` |
| `community_subscribers` | `community_subscribers_redeemed_order_id_key` | `CREATE UNIQUE INDEX community_subscribers_redeemed_order_id_key ON public.community_subscribers USING btree (redeemed_order_id)` |
| `community_subscribers` | `community_subscribers_created_at_idx` | `CREATE INDEX community_subscribers_created_at_idx ON public.community_subscribers USING btree (created_at DESC)` |
| `store_settings` | `store_settings_pkey` | `CREATE UNIQUE INDEX store_settings_pkey ON public.store_settings USING btree (id)` |

### B.3 Policy public/storage thực tế (35)

Các policy permissive kết hợp theo OR; grant bảng/cột vẫn cần độc lập với policy. Điều kiện dưới đây được chuẩn hóa whitespace từ pg_policies, không phải diễn giải thay cho biểu thức thực.

| Schema.bảng | Policy | Command / roles | USING | WITH CHECK |
| --- | --- | --- | --- | --- |
| `public.categories` | `catalog_categories_read` | `SELECT anon,authenticated` | `(name = 'Nữ'::text)` | — |
| `public.products` | `catalog_products_read` | `SELECT anon,authenticated` | `(active AND (category = 'Nữ'::text))` | — |
| `public.product_variants` | `catalog_variants_read` | `SELECT anon,authenticated` | `(EXISTS ( SELECT 1    FROM products p   WHERE ((p.id = product_variants.product_id) AND p.active AND (p.category = 'Nữ'::text))))` | — |
| `public.profiles` | `owner_access` | `ALL authenticated` | `(( SELECT auth.uid() AS uid) = user_id)` | `(( SELECT auth.uid() AS uid) = user_id)` |
| `public.addresses` | `owner_access` | `ALL authenticated` | `(( SELECT auth.uid() AS uid) = user_id)` | `(( SELECT auth.uid() AS uid) = user_id)` |
| `public.customer_state` | `owner_access` | `ALL authenticated` | `(( SELECT auth.uid() AS uid) = user_id)` | `(( SELECT auth.uid() AS uid) = user_id)` |
| `public.user_roles` | `own_role` | `SELECT authenticated` | `(( SELECT auth.uid() AS uid) = user_id)` | — |
| `public.order_items` | `order_item_read` | `SELECT authenticated` | `(EXISTS ( SELECT 1    FROM orders o   WHERE (o.id = order_items.order_id)))` | — |
| `public.women_categories` | `public_read` | `SELECT anon,authenticated` | `active` | — |
| `public.store_content` | `public_read` | `SELECT anon,authenticated` | `active` | — |
| `public.store_settings` | `public_read` | `SELECT anon,authenticated` | `true` | — |
| `public.products` | `admin_products_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.products` | `admin_products_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.products` | `admin_products_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (category = 'Nữ'::text) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.product_variants` | `admin_variants_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1    FROM products p   WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.product_variants` | `admin_variants_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1    FROM products p   WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text) AND (product_variants.color = ANY (p.colors))))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.product_variants` | `admin_variants_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1    FROM products p   WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND (EXISTS ( SELECT 1    FROM products p   WHERE ((p.id = product_variants.product_id) AND (p.category = 'Nữ'::text) AND (product_variants.color = ANY (p.colors))))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.profiles` | `admin_profiles_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.stock_history` | `admin_stock_history_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.orders` | `order_read` | `SELECT authenticated` | `((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.women_categories` | `admin_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.women_categories` | `admin_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.women_categories` | `admin_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.store_content` | `admin_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.store_content` | `admin_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.store_content` | `admin_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.store_settings` | `admin_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.store_settings` | `admin_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.store_settings` | `admin_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `storage.objects` | `scarlet_admin_media_insert` | `INSERT authenticated` | — | `((bucket_id = 'store-media'::text) AND (EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.coupons` | `admin_coupon_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.coupons` | `admin_coupon_insert` | `INSERT authenticated` | — | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.coupons` | `admin_coupon_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |
| `public.community_subscribers` | `community_admin_read` | `SELECT authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | — |
| `public.community_subscribers` | `community_admin_update` | `UPDATE authenticated` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` | `((EXISTS ( SELECT 1    FROM user_roles r   WHERE ((r.user_id = ( SELECT auth.uid() AS uid)) AND (r.role = 'admin'::text)))) AND ( SELECT store_private.is_password_admin() AS is_password_admin))` |

### B.4 Table grants public cho anon/authenticated

| Bảng | Grantee | Quyền |
| --- | --- | --- |
| `products` | `authenticated` | `INSERT` |
| `products` | `authenticated` | `SELECT` |
| `products` | `authenticated` | `UPDATE` |
| `categories` | `authenticated` | `SELECT` |
| `product_variants` | `authenticated` | `INSERT` |
| `product_variants` | `authenticated` | `SELECT` |
| `product_variants` | `authenticated` | `UPDATE` |
| `profiles` | `authenticated` | `INSERT` |
| `profiles` | `authenticated` | `SELECT` |
| `profiles` | `authenticated` | `UPDATE` |
| `profiles` | `authenticated` | `DELETE` |
| `addresses` | `authenticated` | `INSERT` |
| `addresses` | `authenticated` | `SELECT` |
| `addresses` | `authenticated` | `UPDATE` |
| `addresses` | `authenticated` | `DELETE` |
| `customer_state` | `authenticated` | `INSERT` |
| `customer_state` | `authenticated` | `SELECT` |
| `customer_state` | `authenticated` | `UPDATE` |
| `customer_state` | `authenticated` | `DELETE` |
| `order_items` | `authenticated` | `SELECT` |
| `user_roles` | `authenticated` | `SELECT` |
| `stock_history` | `authenticated` | `SELECT` |
| `women_categories` | `authenticated` | `INSERT` |
| `women_categories` | `authenticated` | `SELECT` |
| `women_categories` | `authenticated` | `UPDATE` |
| `store_content` | `authenticated` | `INSERT` |
| `store_content` | `authenticated` | `SELECT` |
| `store_content` | `authenticated` | `UPDATE` |
| `coupons` | `authenticated` | `INSERT` |
| `coupons` | `authenticated` | `SELECT` |
| `coupons` | `authenticated` | `UPDATE` |
| `orders` | `authenticated` | `SELECT` |
| `community_subscribers` | `authenticated` | `SELECT` |
| `store_settings` | `authenticated` | `INSERT` |
| `store_settings` | `authenticated` | `SELECT` |
| `store_settings` | `authenticated` | `UPDATE` |
| `products` | `anon` | `SELECT` |
| `categories` | `anon` | `SELECT` |
| `product_variants` | `anon` | `SELECT` |
| `women_categories` | `anon` | `SELECT` |
| `store_content` | `anon` | `SELECT` |
| `store_settings` | `anon` | `SELECT` |

Column grant bổ sung đã SELECT từ information_schema.column_privileges: authenticated có UPDATE(subscribed) trên community_subscribers, không có UPDATE các cột coupon_code/email/redeemed_order_id. Table grant không hiện quyền riêng cột này; không được kết luận Admin không thể unsubscribe chỉ dựa role_table_grants.

## Phụ lục C — Function/RPC/trigger thực tế

26 function: signature/result/security/search_path/ACL được đọc từ pg_proc. Thân pricing, welcome, status và Admin gate đã đọc để lập flow ở mục 4/5. ACL NULL nghĩa dùng default ACL (không đồng nghĩa “không ai được EXECUTE”); còn phụ thuộc schema USAGE/exposure và kiểu trigger.

| Function | Arguments | Returns | Security / volatility | Config | ACL |
| --- | --- | --- | --- | --- | --- |
| `public.admin_access` | `` | `boolean` | `INVOKER / s` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `public.place_order` | `p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb` | `uuid` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres` |
| `public.valid_product_media` | `p_videos text[], p_names jsonb` | `boolean` | `INVOKER / i` | `search_path=""` | `postgres=X/postgres; anon=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `public.set_order_status` | `p_order uuid, p_status text` | `void` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres; authenticated=X/postgres` |
| `store_private.log_stock_change` | `` | `trigger` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres` |
| `public.save_admin_product` | `p_product jsonb, p_id bigint, p_sizes text[]` | `bigint` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `store_private.set_order_status` | `p_order uuid, p_status text` | `void` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |
| `store_private.place_order` | `p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb` | `uuid` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres` |
| `public.place_order_v09` | `p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb, p_coupon text, p_expected_total bigint` | `uuid` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres; authenticated=X/postgres` |
| `public.quote_checkout` | `p_lines jsonb, p_coupon text` | `jsonb` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres; authenticated=X/postgres` |
| `public.update_cod_order` | `p_order uuid, p_tracking text, p_paid boolean` | `void` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres; authenticated=X/postgres` |
| `store_private.update_cod_order` | `p_order uuid, p_tracking text, p_paid boolean` | `void` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |
| `community_private.subscribe` | `p_email text, p_consent boolean` | `jsonb` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; anon=X/postgres; authenticated=X/postgres` |
| `public.subscribe_community` | `p_email text, p_consent boolean` | `jsonb` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; service_role=X/postgres; anon=X/postgres; authenticated=X/postgres` |
| `community_private.validate_coupon` | `p_coupon text` | `void` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |
| `community_private.redeem_coupon` | `` | `trigger` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres` |
| `public.valid_variant_images` | `value text[]` | `boolean` | `INVOKER / i` | `search_path=""` | `=X/postgres; postgres=X/postgres; anon=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `public.assign_variant_sku` | `` | `trigger` | `INVOKER / v` | `search_path=""` | `=X/postgres; postgres=X/postgres; anon=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `store_private.snapshot_variant_sku` | `` | `trigger` | `INVOKER / v` | `search_path=""` | — |
| `store_private.variant_effective_price` | `p products, v product_variants` | `integer` | `INVOKER / s` | `search_path=""` | `postgres=X/postgres` |
| `public.valid_commerce_policies` | `value jsonb` | `boolean` | `INVOKER / i` | `search_path=""` | `=X/postgres; postgres=X/postgres; anon=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `store_private.is_password_admin` | `` | `boolean` | `DEFINER / s` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |
| `public.save_variant_details` | `p_variant bigint, p_values jsonb` | `void` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `public.save_store_policies` | `p_policies jsonb` | `void` | `INVOKER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres; service_role=X/postgres` |
| `store_private.checkout_amounts` | `p_lines jsonb, p_coupon text` | `jsonb` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |
| `store_private.place_order_v09` | `p_request uuid, p_recipient text, p_phone text, p_address text, p_note text, p_lines jsonb, p_coupon text, p_expected_total bigint` | `uuid` | `DEFINER / v` | `search_path=""` | `postgres=X/postgres; authenticated=X/postgres` |

### Trigger public/auth không phải internal (4 trong kết quả)

| Bảng | Trigger | Định nghĩa |
| --- | --- | --- |
| `product_variants` | `stock_history_after_update` | `CREATE TRIGGER stock_history_after_update AFTER UPDATE OF stock ON public.product_variants FOR EACH ROW EXECUTE FUNCTION store_private.log_stock_change()` |
| `orders` | `community_coupon_redemption` | `CREATE TRIGGER community_coupon_redemption AFTER INSERT ON public.orders FOR EACH ROW WHEN ((new.coupon_code IS NOT NULL)) EXECUTE FUNCTION community_private.redeem_coupon()` |
| `product_variants` | `assign_variant_sku` | `CREATE TRIGGER assign_variant_sku BEFORE INSERT ON public.product_variants FOR EACH ROW EXECUTE FUNCTION assign_variant_sku()` |
| `order_items` | `snapshot_variant_sku` | `CREATE TRIGGER snapshot_variant_sku BEFORE INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION store_private.snapshot_variant_sku()` |

Snapshot chỉ bao gồm public/store_private/community_private và trigger auth/public đã query; không suy diễn về extension/internal schema không liên quan. Không có auth.users row/email khách hàng trong phụ lục.

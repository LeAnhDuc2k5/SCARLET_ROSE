# SCARLET ROSE — Phase 1B: Voucher Rules & Constraints

Ngày: 11/12/2026, Asia/Saigon. Branch: feature/promotion-v2.
Base commit vẫn là 112482d; Phase 0/1A và thay đổi Phase 1B đều chưa commit/push.

## 1. Executive Summary

Hoàn thành Phase 1B trong phạm vi source và PostgreSQL local:
- Mở rộng bảng coupons hiện có, không tạo hệ thống voucher thứ hai.
- Thêm 13 cột cấu hình và ba bảng target có FK/PK/RLS: coupon_categories, coupon_products, coupon_variants.
- Phân biệt legacy rules_version=1 và V2 rules_version=2. Coupon cũ giữ giá/sale/ship/ownership; coupon V2 mới mặc định draft và không áp dụng cho hàng sale.
- SQL validator dùng auth.uid(), Auth row và now() của database, tái sử dụng variant_effective_price. Không nhận client subtotal, giá, discount, user ID hoặc thời gian.
- Quota/budget chỉ là cấu hình. Không có ledger/reservation/counter/budget accounting. V2 chưa được publish và bị chặn trong quote/place, kể cả gọi trực tiếp helper hoặc sửa request.
- Voucher V2 riêng tư dùng durable Auth user ID. Welcome cũ và welcome phát mới theo chương trình 5% hiện có tiếp tục dùng verified-email ownership; không chuyển quyền hoặc thay consent.
- 26/26 RULE cases, 41 unit tests, 70 E2E, các DB suite và 13 audit scenarios sau upgrade đạt. Build/typecheck/lint đạt; 23 lint warnings cũ, npm audit 0 vulnerability.
- 17 migration trước đó và hai tài liệu Phase 0/1A giữ nguyên SHA-256 (19 file, không drift). Full replay hiện là 18 migration.

Production chỉ đọc schema/migration metadata/advisors. Không đọc customer rows/credentials, không ghi production, db push, repair, reset, replay media migration, deploy, commit hoặc push.

CLI --version vẫn bị Windows Application Control chặn: **CLI BLOCKED**. Sử dụng phương án tạo file local thủ công đã được chủ website xác nhận và được yêu cầu tiếp tục trong Phase 1B. Không thay đổi hoặc né Windows Application Control.

## 2. Business Rules Implemented

### Configuration và monetary rules

| Rule | Cách triển khai |
|---|---|
| Percent | amount integer >0 và <=100; tái sử dụng percent cap hiện có |
| Fixed | amount integer >0 |
| Free shipping | Chuẩn bị kind=free_shipping, amount=0, max_discount=NULL, chỉ V2 draft; không được áp dụng |
| Max discount | NULL = không có trần cấu hình; nếu có phải >0, integer VND. Engine legacy vẫn clamp theo subtotal |
| Min spend | min_subtotal cũ >=0; V2 validator xét tiền hàng đủ điều kiện theo giá bán hiện hành, trước voucher, không có ship |
| Min quantity | min_quantity 1..5000; đếm đúng các dòng đủ scope/sale, gộp tổ hợp trùng |
| Currency | Chỉ VND |
| Quota | total_usage_limit/per_customer_usage_limit: nullable positive int4. NULL = không cấu hình giới hạn, 0 không hợp lệ |
| Budget | Nullable positive bigint <=9.007.199.254.740.991 để giữ chính xác qua JSON/TypeScript; không có số dư ngân sách giả |
| Lifecycle | draft/published/archived; tất cả V2 bị CHECK chặn published trong phase này |
| Scheduling | starts_at <= now(), ends_at > now(), timestamps có timezone; không cron |
| Sale | V2 mặc định false; có allow_sale_items=true. Legacy giữ true |
| First order | Đọc completed orders theo UID hiện tại; pending-order reservation chưa làm, V2 không thể áp dụng |
| Stacking | Chỉ có allow_shipping_voucher cho cấu hình tương lai; chưa thực thi. Một voucher tiền hàng/đơn như hiện tại |

5000 là trần số lượng mà cart hiện tại có thể biểu diễn (50 dòng, tối đa 100/tổ hợp), không phải quota chiến dịch. Tổng tiền được xử lý bằng integer/bigint/numeric SQL; không tính discount bằng floating-point trong TypeScript.

NULL owner của voucher private **không** có nghĩa mở cho mọi người: validator từ chối như mã không tồn tại. NULL start/end và max_discount giữ ý nghĩa cũ. Giá trị 0 chỉ hợp lệ tại các trường có nghĩa rõ ràng: min spend không yêu cầu tối thiểu; amount=0 chỉ cho free shipping chưa kích hoạt.

Cấu hình không phải thực thi: số lượng quota/budget hợp lệ không chứng minh còn lượt/còn ngân sách. Không trả quota PASS khi chưa có ledger.

## 3. Existing Schema Reused

- coupons.code vẫn là PK; kind/amount/min_subtotal/max_discount/active/starts_at/ends_at tiếp tục được dùng.
- products.id, product_variants.id là target keys, không dùng tên/SKU làm định danh scope.
- women_categories.slug là FK danh mục bán hàng; categories(name) hiện là nhóm Nữ, không dùng nhầm làm danh mục con.
- auth.users.id cho owner V2; community_subscribers giữ mapping email/code cũ và toàn bộ consent.
- orders.user_id/status cho first-order history; orders/order_items không thêm cột, không cập nhật tiền lịch sử.
- store_private.variant_effective_price giữ nguyên làm nguồn giá/sale schedule.
- store_private.checkout_amounts vẫn tính discount/ship/tổng chính thức; place_order_v09 giữ transaction, inventory, idempotency và COD.
- store_private.is_password_admin giữ nguyên để bảo vệ cấu hình qua RLS.

Schema production đọc ở đầu lượt vẫn là 15 public tables, coupons 8 cột và 14 migration history entries; các migration Phase 1A chưa được chạy trên production. Không giả định source local mới đã có trên deployment.

## 4. New Database Structure

### coupons: 13 cột mới

| Cột | Kiểu / default mới | Legacy |
|---|---|---|
| rules_version | smallint, 2 | Backfill 1 |
| lifecycle | text, draft | published |
| currency | text, VND | VND |
| min_quantity | integer, 1 | 1, không đổi hành vi cart hợp lệ |
| total_usage_limit | integer, NULL | NULL |
| per_customer_usage_limit | integer, NULL | NULL |
| budget_limit | bigint, NULL | NULL |
| scope | text, ALL_PRODUCTS | ALL_PRODUCTS |
| allow_sale_items | boolean, false | true |
| visibility | text, public | public; code có community mapping được phân loại private |
| owner_user_id | uuid nullable FK auth.users | NULL, không chuyển email ownership sang UID |
| first_order_only | boolean, false | false |
| allow_shipping_voucher | boolean, false | false |

Owner FK ON DELETE SET NULL: khi xóa một user chưa có ràng buộc khác, voucher private trở thành orphan và không ai dùng được; không chuyển quyền hay tự trở thành public. Phase 1C/Admin cần quy trình thu hồi/gán lại rõ ràng. Các FK giữ đơn hàng của hệ thống hiện có không thay đổi.

### Scope tables

- coupon_categories(coupon_code, category_slug)
- coupon_products(coupon_code, product_id)
- coupon_variants(coupon_code, variant_id)

Mỗi bảng có composite PK ngăn duplicate, FK tới coupon và target thật. Coupon deletion/update cascade sang target; xóa target đang được tham chiếu bị FK chặn để không biến scoped voucher thành all-products. Không thêm generic JSON rule language.

Index: dùng leading coupon_code trong PK; thêm reverse-target index cho từng FK và partial owner index phục vụ FK/user removal. Không tạo duplicate index của coupon PK.

Catalog local cuối: 18 public tables, 128 columns, 100 constraints, 39 indexes, 38 policies public/storage, 31 functions public/private, 5 non-internal public triggers.

## 5. Migration Changes

Migration mới duy nhất:
supabase/migrations/20261210182426_promotion_v2_phase1b_rules.sql

Thứ tự trong transaction:
1. Thêm cột với defaults tương thích để toàn bộ coupon hiện có là legacy.
2. Phân loại legacy community code là private qua mapping có thật; không sửa 8 giá trị coupon cũ, code hoặc owner mapping.
3. Đổi defaults cho INSERT mới sang V2 draft/không sale.
4. Mở cấu hình free_shipping và thêm constraints, FK, indexes, RLS.
5. Thêm protect_coupon_rules trigger: khách/Admin không thể INSERT legacy mới hoặc đổi rules_version để né V2 gate. Trusted issuer hiện có được tạo fixed welcome benefit theo hợp đồng cũ.
6. Patch có kiểm tra needle vào community_private.subscribe để INSERT rõ legacy/published/allow-sale/private. Toàn bộ ownership/consent/privacy/rate-cap Phase 1A được giữ.
7. Thêm predicate ownership và checkout guard; patch checkout_amounts để dùng guard; quote wrapper gọi guard trước legacy welcome validation.
8. Tạo validator read-only và public invoker RPC; khóa EXECUTE/search_path; notify schema cache.

Không thay bất kỳ byte nào trong 17 migration trước đó. Hai tài liệu Phase 0/1A cũng giữ nguyên. Fingerprint trước/sau lưu trong .verification/promotion-v2/phase1b/.

Các function patch dựa vào định nghĩa baseline đã kiểm chứng và fail transaction nếu không tìm thấy needle/gate mong đợi. Đây vẫn là điểm cần preflight trên staging trước rollout, không phải lý do replay SQL lịch sử.

### Files thay đổi chính xác trong Phase 1B

| File | Trạng thái / mục đích |
|---|---|
| supabase/migrations/20261210182426_promotion_v2_phase1b_rules.sql | Mới: toàn bộ schema, rules, guards, validator |
| app/features/commerce/voucher-rules.ts | Mới: typed configuration/result, runtime parser, timezone contract |
| app/features/commerce/service.ts | Sửa: thêm validateVoucherRules, gọi RPC theo kiến trúc service hiện có; che lỗi thô |
| package.json | Sửa: thêm test:voucher-rules-db và file unit test vào script |
| tests/promotion-foundation.cjs | Sửa: Phase 0 fingerprint loop chỉ lấy historical chain; full clean loop vẫn chạy mọi migration, hiện 18 |
| tests/voucher-rules-database.cjs | Mới: 26 RULE + upgrade/fresh/RLS/13 audit/race tests trên native PG |
| tests/unit/voucher-rules.test.cjs | Mới: 7 contract/service tests |
| docs/promotion-v2/PHASE-01B-REPORT.md | Mới: tài liệu này |

Không thêm dependency, không sửa package-lock trong Phase 1B. Git vẫn hiển thị nhiều thay đổi/untracked từ Phase 0/1A; chúng không phải tất cả được tạo trong lượt này. Không ghi đè hoặc dọn chúng.

## 6. Promotion Scope Design

- ALL_PRODUCTS: toàn bộ dòng cart có product active, category=Nữ và variant còn đủ stock.
- CATEGORY: **exact match** women_categories.slug có active=true. Schema hiện không có parent_id/hierarchy; ao không tự bao gồm ao-khoac. Muốn nhiều danh mục thì thêm từng target row.
- PRODUCT: products.id, gồm các tổ hợp thực của sản phẩm đó.
- VARIANT: đúng product_variants.id, không suy theo SKU/tên.
- Restricted scope rỗng hoặc chứa target type khác scope cấu hình: PRODUCT_NOT_ELIGIBLE, không fallback toàn shop.
- Hidden product, variant không tồn tại/stock=0/không đủ stock: OUT_OF_STOCK theo nguyên tắc cart hiện tại. DB không có variant.active; không tự bịa trạng thái này.
- Một dòng cart không đủ scope không tham gia eligible subtotal/quantity. Toàn cart vẫn phải hợp lệ về dòng/stock/quantity như checkout.
- Hàng sale bị loại khi allow_sale_items=false. Sale được nhận diện từ effective price so với raw base/variant price, cùng nguồn SQL hiện tại.
- Scope được resolve theo catalog tại thời điểm validation, không snapshot tên hay SKU.

Ví dụ kiểm thử: cart gồm hàng sale 180.000 và hàng thường 100.000. Scope PRODUCT chỉ nhắm hàng thường trả eligible subtotal=100.000; min spend=100.001 bị từ chối dù toàn cart=280.000. ALL_PRODUCTS + allow_sale_items=false cũng chỉ xét 100.000.

Chưa tính discount hoặc line allocation cho V2 trong phase này; chưa có V2 nào được áp dụng để giảm nhầm các dòng ngoài scope.

## 7. Validation Module

Backend:
- store_private.validate_voucher_rules(p_code text,p_lines jsonb): STABLE, read-only, privileged lookup có auth/owner checks, search_path rỗng.
- public.validate_voucher_rules(p_code text,p_lines jsonb): SECURITY INVOKER, signature không nhận subtotal/discount/customer ID/p_now.
- store_private.voucher_owner_allowed(c public.coupons): internal invoker, không grant cho client.
- store_private.guard_checkout_voucher(p_code text): dùng chung ở quote và authoritative checkout helper để chặn V2/private-owner bypass.

Service validateVoucherRules chỉ gọi RPC và parse contract, không tính giá/eligibility độc lập.

Response gồm:
- code: ELIGIBLE, INVALID_CODE, DISABLED, ARCHIVED, NOT_STARTED, EXPIRED, NOT_ELIGIBLE, FIRST_ORDER_ONLY, PRODUCT_NOT_ELIGIBLE, SALE_NOT_ELIGIBLE, MIN_SPEND_NOT_MET, MIN_QUANTITY_NOT_MET, INVALID_CART, OUT_OF_STOCK.
- can_apply: chỉ true cho legacy đủ điều kiện; **luôn false cho V2**.
- eligible_subtotal, eligible_quantity, eligible_variant_ids (BIGINT IDs dạng string), currency=VND.
- quota_status/budget_status: NOT_EVALUATED khi chưa được phép nhìn dữ liệu, NOT_CONFIGURED nếu không có cap, UNVERIFIED nếu có cap nhưng chưa có ledger.
- activation_code: DRAFT/ARCHIVED/QUOTA_NOT_AVAILABLE/BUDGET_NOT_AVAILABLE/FREE_SHIPPING_NOT_READY/STACKING_NOT_READY tùy cấu hình.

**ELIGIBLE chỉ là kết quả kiểm tra rule. Không được diễn giải là đủ quyền áp dụng hoặc quota còn khả dụng khi can_apply=false.** Runtime parser từ chối payload mâu thuẫn như can_apply=true nhưng quota UNVERIFIED hoặc activation DRAFT.

Module không trả discount/total mới; original checkout_amounts tiếp tục tính tiền và place_order tính lại lúc ghi đơn. Validator không giữ stock, lượt hoặc budget, không tạo đơn. Không có hai authority tính discount.

Scheduling dùng database now()/timestamptz. Storage giữ thời điểm tuyệt đối; contract Admin đặt Asia/Ho_Chi_Minh cho UI tương lai. Không đổi timezone/browser datetime UI hiện tại.

## 8. Security and RLS

- Ba bảng mới có RLS và một policy ALL cho authenticated: USING yêu cầu is_password_admin; WITH CHECK còn yêu cầu coupon cha là V2 và đúng scope type. Admin không gắn target mới vào legacy coupon. Nếu privileged maintenance tạo target legacy, validator vẫn giữ semantics ALL_PRODUCTS cũ. Anonymous không có table grants; customer SELECT rỗng, INSERT bị chặn, UPDATE cấu hình coupon không có row.
- Coupon Admin RLS/password/session gate cũ không đổi. Validator trả NOT_ELIGIBLE cho tài khoản Admin trước khi lookup code, đồng nhất với quy tắc Admin không mua hàng; không cho ra can_apply=true sai với checkout.
- Private V2 chỉ UID đã xác thực đúng owner. Legacy community vẫn verified email; không có tự động backfill UID. Predicate chỉ xét community email cho rules_version=1: mapping legacy không thể thay thế UID của V2.
- Ownership kiểm tra trước state/date/scope/quota. Sai owner và code không tồn tại trả cùng toàn bộ response INVALID_CODE.
- Checkout quote và place trực tiếp cũng che sự tồn tại của mã sai owner bằng cùng lỗi generic như unknown code.
- Client không EXECUTE được owner predicate/trigger; anon không EXECUTE được private validator/guard. Public invoker RPC có generic anonymous branch.
- Các private SECURITY DEFINER chỉ dùng cho lookup đọc cấu hình/Auth mà customer bị RLS chặn; không thêm definer để cấp quyền ghi cấu hình cho khách. Trigger/predicate là invoker.
- Search_path rỗng được kiểm tra qua pg_proc cho cả 5 function mới; PUBLIC EXECUTE được revoke. Không dùng user_metadata.
- New validation RPC theo POST; khi request.method=GET, cả wrapper/private validator trả generic trước lookup, tránh cung cấp preview riêng tư cho đường GET có thể bị cache. SQL test độc lập không có request.method được coi là local POST contract.
- Service không log/cache/localStorage/code URL hay hiển thị raw RPC/transport details. Response không trả code voucher thực, owner, email hoặc usage count.
- Không thay Cloudflare, Nginx, OAuth, cookies, session management hoặc Admin subdomain.

UNVERIFIED: full managed Supabase advisors chạy trên schema local cuối vì CLI/Docker không sẵn. Đã kiểm tra ACL/RLS/search_path trực tiếp trên PostgreSQL. Production advisor chỉ đọc, vẫn có cảnh báo Auth leaked-password protection và performance notices cũ:
[Auth password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## 9. Backward Compatibility

- Snapshot trước upgrade có legacy percent/fixed, welcome 5%, opt-out, completed order/items, catalog và settings giả.
- Sau migration, projection 8 cột coupon cũ bằng chính xác trước; toàn bộ snapshot products/variants/orders/items/community/settings không đổi.
- Legacy coupon 10% trên 280.000 tiền hàng sale trả discount=28.000, ship=30.000, total=282.000 như trước. Fixed và welcome 5% cũng giữ kết quả.
- New welcome signup sau upgrade vẫn issue legacy 5%, published, allow sale; không bị defaults V2 làm mất quyền.
- Lấy lại mã với consent=false giữ opt-out. Anonymous không đọc mã/used hoặc tự opt-in; request retry và single-use giữ nguyên.
- Legacy new fields bị CHECK giữ ALL_PRODUCTS/allow-sale/unlimited; không tự đặt quota, scope mới hoặc first-order cho chương trình cũ.
- Old-field-only Admin upsert lên mã cũ đã được kiểm tra giữ version/giá như trước.
- Không sửa giá/order snapshots, COD lifecycle, shipping threshold, schema SEO hoặc catalog.
- Zero-price variant vẫn được chấp nhận, cancellation community vẫn không hoàn lượt: hai gap cũ được test và giữ nguyên theo yêu cầu.

Giới hạn UI có chủ đích: Admin hiện chỉ có active flag, chưa có editor/publish cho rule V2. Mã thường **mới tạo** bằng form cũ sẽ là V2 draft dù active=true, không sử dụng được ở checkout. Không triển khai UI quản lý chương trình trong phase nền; phải có quản lý state rõ ràng ở phase Admin trước khi vận hành V2. Mã cũ và welcome program không bị đổi hành vi này.

## 10. Test Results

| Check | Baseline 1A | Phase 1B final |
|---|---|---|
| Unit | 34 | 41 pass (giữ 34 + 7 mới) |
| E2E desktop/mobile | 70 | 70 pass, 0 failed/skipped/flaky |
| RULE-01..26 | Chưa có | 26/26 pass |
| Local audit | 13 | 13 pass sau Phase 1B upgrade, giữ gap cũ 11/13 |
| Existing DB suites | Pass | admin/community/variants/admin-auth/promotion-db pass |
| Native clean replay | 17 migrations | 18 migrations pass |
| Legacy upgrade/data preservation | Pass | Pass, coupon projection và toàn row snapshots |
| Multi-session community redemption | Pass | Pass lại sau Phase 1B, đúng một order |
| Typecheck / check:unused | Pass | Pass |
| Lint | 23 warnings, 0 errors | 23 warnings, 0 errors |
| Build | Pass | Pass, Next.js 15.5.29 |
| npm audit | 0 | 0 vulnerability |
| 17 migrations + 2 prior docs hashes | Baseline | 19/19 unchanged |
| Full Supabase CLI/GoTrue/PostgREST/Storage local | UNVERIFIED | UNVERIFIED; CLI BLOCKED |
| Atomic quota/budget enforcement | Chưa có | NOT IMPLEMENTED — Phase 1C |

### RULE mapping

| Cases | Đã thực thi |
|---|---|
| 01–04 | Percent 100 hợp lệ, >100 bị chặn; fixed <=0, max <=0 bị chặn |
| 05–06 | Min spend/quantity trên eligible subset, không toàn cart |
| 07–09 | Chưa bắt đầu, đã hết hạn, disabled và archived |
| 10–14 | All/category/product/variant, cart mixed; FK và duplicate targets |
| 15 | Cả ba scope giới hạn rỗng đều không fallback |
| 16 | Quota/budget 0/âm/unsafe, currency sai, min quantity sai bị DB chặn |
| 17 | Wrong owner/unverified owner/orphan, unknown code same response; V2 không bị email mapping legacy thay owner |
| 18–19 | V2 default không sale, bật sale; variant price/sale schedule lấy từ SQL hiện có |
| 20 | Completed order loại first-order; pending vẫn chưa reserve và can_apply=false; verified identity bắt buộc |
| 21–22 | Legacy percent/fixed, old-field upsert, old/new welcome 5%, opt-out, anon privacy, retry/single use |
| 23 | Customer/OAuth Admin không ghi rule/target; password Admin được phép; không giả legacy version |
| 24–25 | Clean full replay 18; upgrade có dữ liệu giả giữ nguyên |
| 26 | Publish/quote/place chặn mọi V2; quota/budget UNKNOWN, free shipping và stacking chưa được áp dụng |

Không xóa hoặc skip test. Historical fingerprint trong promotion-foundation vẫn chạy riêng trên schema Phase 0, sau đó kiểm tra Phase 1A; vòng full-replay chạy tất cả 18 migration. New rules suite kiểm tra riêng upgrade 17→18 và audit sau upgrade, không coi baseline cũ PASS là bằng chứng cho schema mới.

Lệnh chính:
~~~powershell
npm run test:unit
npm run test:voucher-rules-db
npm run test:promotion-db
npm run test:community-db
npm run test:variants-db
npm run test:admin-db
npm run test:admin-auth-db
npx playwright test tests/refactor.spec.ts tests/stock.spec.ts tests/community-popup.spec.ts tests/variants-policies.spec.ts tests/admin-isolation.spec.ts tests/seo.spec.ts --config=playwright.fixture.config.ts --project=desktop --project=mobile
npm run typecheck
npm run check:unused
npm run lint
npm audit --json
npm run build
~~~

Artifacts Git ignored: .verification/promotion-v2/phase1b/{rules-results.json,rules-db-final.log,local-audit.json,catalog.json,unit.log,e2e.log,promotion-db.log,community-db.log,variants-db.log,admin-db.log,admin-auth-db.log,typecheck.log,unused.log,lint.log,npm-audit.json,build.log,preserved-hashes.json}. Playwright artifacts ở .refactor/.

Fixtures chỉ example.test/Synthetic identities, random local password, cổng loopback ngẫu nhiên; không đọc .env hoặc nhận remote connection URL. Managed Auth/Storage contract fixture không thay thế GoTrue/Storage thật.

## 11. Production Migration Risks

**Chưa có bất kỳ mutation hoặc rollout production.**

- Phase 1A vẫn chưa deploy: privacy fix trên production chưa có cho đến rollout được duyệt riêng.
- Giữ nguyên preflight/history reconciliation của báo cáo 1A. Không chạy lại 20261207103416 hoặc db push --include-all để “đồng bộ” history.
- Chỉ apply 1B sau full baseline + Phase 1A và kiểm tra function definitions trên staging. Stop nếu patch baseline không khớp.
- ADD COLUMN/CHECK/constraint validation cần lock bảng coupons; dù dữ liệu hiện nhỏ, phải review trên staging và chọn cửa sổ vận hành phù hợp.
- Backfill visibility chỉ đổi classification của code có community mapping, không UID/consent/pricing. Kiểm tra projections/snapshots trước/sau.
- New insert defaults và draft gate ảnh hưởng **mã mới** của form Admin cũ; phải thông báo vận hành rõ, không quảng bá mã V2 trước khi có activation/enforcement/UI.
- FK target RESTRICT có thể chặn xóa catalog được tham chiếu. Hiện Admin chủ yếu ẩn sản phẩm; cần quy trình archival/detach target được duyệt.
- ON DELETE SET NULL của owner phải được quản lý như orphan private, không tự cấp lại quyền.
- Không coi read-only validation là reservation hoặc chống hai đơn đầu tiên đồng thời. Chỉ quote/place gate chặn V2 hiện tại.
- Local PostgreSQL đã chạy, nhưng HTTP PostgREST + Auth managed + Storage integration/advisors vẫn UNVERIFIED, cần staging trước production.

Rollback plan: migration transaction thất bại thì rollback; sau rollout ưu tiên disable/revoke validator V2 hoặc forward fix, giữ checkout guard/Phase 1A privacy. Rollback frontend không tự xóa cột/target/rule đã lưu. Không DROP kiểu coupon composite/new columns khi functions còn phụ thuộc. Mọi down migration/data cleanup cần review riêng; không cung cấp auto-destructive rollback.

## 12. Pending Business Decisions

Những mặc định đã được user chỉ định trong Phase 1B được áp dụng; không yêu cầu xác nhận lại.

Còn cần quyết định trước các phase tương ứng:
- Reservation TTL, thời điểm tự hết hạn khi có online payment, và nguồn sự kiện payment đáng tin cậy.
- Hủy/hoàn **sau giao hàng** hoặc partial return có hoàn lượt/budget không; hiện không tự hoàn.
- Chính sách cho mọi pending order khi kiểm first-order qua nhiều mã, nhiều thiết bị và đơn không dùng voucher.
- Category hierarchy thực sự nếu muốn parent tự bao gồm children; hiện exact slug.
- Có cho edit/publish rule đang chạy hay tạo immutable revision; quyền reassign owner V2 và xử lý account deletion/merge.
- Duyệt activation/publish UI, rate-limits cho preview, shipping voucher stacking details và line allocation/rounding khi triển khai pricing.
- Cách backfill ledger từ legacy orders/welcome: không tự diễn giải lịch sử thiếu rule snapshot hoặc hoàn quyền voucher cũ.

Không tự sửa zero price hoặc hoàn lượt community trong phase này.

## 13. Unimplemented and Unverified Features

NOT IMPLEMENTED:
- Reservation/redemption ledger, atomic quota/per-customer limit/budget accounting.
- Actual V2 discount calculation/application/line allocation; public V2 activation.
- Pending-first-order reservation, automated release/TTL, online payment events/refund.
- Free shipping voucher, stacking, automatic promotion, Admin Promotion UI, public voucher listing/wallet.

UNVERIFIED:
- Full managed Supabase clean reset, REST/RPC HTTP authorization with actual GoTrue tokens.
- Local platform advisors via CLI/Docker (CLI BLOCKED).
- Production migration execution/history repair, infrastructure cache/log settings, WAF rate limits; không suy đoán từ local tests.

Validated configuration không phải atomic enforcement. quota_status/budget_status=UNVERIFIED không được chuyển thành PASS hoặc “còn lượt”.

## 14. Proposed Phase 1C Redemption Ledger Design

Chỉ contract/đề xuất, **chưa tạo bảng hoặc thay lifecycle**.

1. Một ledger duy nhất liên kết coupon (code PK hiện có), auth UID, order UUID và rule revision/snapshot. Unique theo order/coupon và idempotency key; không tạo counter rời làm authority.
2. State reserved khi tạo đơn thành công trong cùng transaction order/inventory. Quote/preview không giữ lượt.
3. Chuyển confirmed/captured khi payment thành công hoặc **xác nhận đơn COD**, bằng sự kiện/state transition idempotent. Current COD update/payment flow chưa bị thay ở 1B.
4. Release reservation khi kết thúc do payment failed hoặc expiry đã được phê duyệt. Cancel hợp lệ trước giao hoàn lượt đúng một lần; không tự release sau giao/return khi chưa có policy.
5. Budget availability phải trừ cả reserved và captured, không chỉ paid/captured; cancellation/release điều chỉnh đúng một lần. Lưu số tiền giảm thực tế/line allocations, không suy lại theo giá hoặc rule hiện tại.
6. Khóa coupon và UID cho first-order/per-user eligibility theo một thứ tự chuẩn với variant/order/cancel; kiểm tra completed history và active reservations trong transaction.
7. Những rule/scope/owner/date/price/stock được kiểm lại tại reservation. Tái sử dụng validator nhưng Pricing Engine phải có authoritative eligible-line calculation, clamp, expected-total check và immutable snapshot trước khi bỏ draft gate.
8. Data backfill phải đánh dấu legacy provenance/unknown rule revision; không clear redeemed_order_id, không tự hoàn voucher cũ hoặc thay consent.
9. Kiểm thử PostgreSQL nhiều phiên: suất cuối, budget cuối, cùng UID nhiều key, retry, rollback thiếu kho, confirm/release/cancel lặp, quote→disable/expire/edit, deadlocks và unique enforcement.
10. Chỉ thay coupon_v2_activation_pending sau khi cơ chế tương ứng và integration tests đầy đủ. Free shipping/stacking còn gate riêng đến khi Pricing/Shipping hỗ trợ thật.

Tham chiếu kỹ thuật đã đối chiếu:
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Database functions](https://supabase.com/docs/guides/database/functions)
- [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)

**STOP tại Phase 1B. Không triển khai Phase 1C, không commit/push/deploy và không thay production.**

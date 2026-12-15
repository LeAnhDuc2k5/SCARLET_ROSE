# SCARLET ROSE — Promotion System V2
## Phase 1D: Pricing Engine & Checkout Integration

Ngày: 12/12/2026, Asia/Saigon. Branch: `feature/promotion-v2`. HEAD nền: `112482d`. Phạm vi: source và PostgreSQL 17.12 local độc lập, synthetic identities/catalog/orders. **Không đọc khách hàng/credentials production, không migration/reset/repair/db push production, không commit/push/merge/deploy.**

## 1. Executive Summary

**PASS — backend V2 local:** một authoritative PostgreSQL pricing engine cho percentage/fixed, scope/sale/minimum rules, VND half-up, largest remainder allocation, revision quote, real quote/place_order, immutable snapshot và reserve ledger trong transaction tạo đơn/trừ kho. Tái sử dụng schema/nguồn giá/ownership/validator/khóa/lifecycle Phase 1A–1C; không ledger/counter thứ hai.

**Gate mặc định OFF.** Không kích hoạt V2 cho khách. Gate private, không client/service_role quyền sửa hoặc public activation RPC. Admin form cũ không publish V2. Test bật gate bằng trusted SQL trên DB synthetic riêng, rồi gọi implementation/RPC thật; không discount giả hoặc sửa pricing/guard body để test PASS.

Kết quả: 17 PRICE + 24 CHECKOUT + 8 integration = **49 native cases PASS**, **13 audit scenarios trên schema D PASS**; 50 unit (41 cũ + 9 mới), 70 E2E desktop/mobile, 26 RULE baseline, 30 LEDGER baseline, các DB suites và full replay 19 nền/20 toàn chain đạt. Build/typecheck/check:unused đạt; lint 0 lỗi, 23 warnings cũ; npm audit 0 vulnerability.

Supabase CLI **3.6.0 chạy được trong lượt này**; migration tạo tên bằng CLI sau đọc help. Các báo cáo trước ghi CLI bị Application Control là trạng thái trước và giữ nguyên. Full local Supabase stack/advisors vẫn **BLOCKED/UNVERIFIED**; không thay experimental config/Windows hoặc dùng production advisors thay thế.

## 2. Existing Architecture Review

Đã đối chiếu báo cáo 0/1A/1B/1C, implementation SQL và cart/checkout/commerce services. Contracts thực:

| Thành phần | Nguồn / vai trò |
| --- | --- |
| Catalog/variants | products.id int4, product_variants.id int8, unique product/size/color, stock integer, nullable price/sale overrides |
| Sale inheritance | Variant price NULL kế thừa toàn bộ product price/schedule; price riêng dùng schedule riêng |
| V1 authority | checkout_amounts(jsonb,text), percent floor/cap, fixed/clamp, phí ship/ngưỡng toàn cửa hàng |
| Eligibility | validate_voucher_rules, voucher_owner_allowed, scope tables typed FK, exact category slug |
| Quote | public.quote_checkout(jsonb,text), legacy bốn trường tiền |
| V1 order | public.place_order_v09 → protected helper; UID/request/coupon/inventory locks, expected total, header/items/stock/claim cùng transaction |
| V2 history | private coupon_redemptions/order_request_claims; immutable snapshot, unique order/request, không counters |
| Lifecycle | COD pending→confirmed→packing→shipping→completed; hủy từ pending/confirmed/packing, hoàn kho |
| Admin | is_password_admin kiểm role/provisioned app metadata/AMR password/live Auth session, không user_metadata |
| Frontend | Selection/quantity/code, checkout/service.ts và use-checkout.ts; không ORM/repository mới |

Một RPC SQL là một transaction, exception rollback statements và trigger effects. Quote không phải reservation. Giữ private COD transitions và inventory restoration. Không payment webhook/TTL.

Không đọc deployment schema/customer data trong phase này. Mô tả DB áp dụng source/replay local, **không** xác nhận deployment đang có migration mới.

## 3. Authoritative Pricing Architecture

`store_private.pricing_quote_at(p_lines,p_code,p_at,p_order)` là nguồn duy nhất tính **V2 amount/allocation**. Public quote và order cùng gọi engine. p_at/p_order chỉ nội bộ, không RPC client nhận time/UID/discount/snapshot tùy ý.

1. Kiểm UID, verified identity, không Admin, POST.
2. Resolve coupon/owner trước state/quota; activation, publish, supported kind, rules.
3. Gộp cart, lấy variant/stock/raw base/effective price và scope/sale eligibility từ DB.
4. Tính eligible subtotal/quantity, discount/caps, benefit, limits/budget.
5. Allocate discount, net merchandise, shipping và grand total.
6. Hash rules/facts thành revision, trả evaluation time/expiry.

Trích exact body `variant_effective_price` thành `pricing_effective_price_at(products,product_variants,timestamptz)`. Wrapper V1 gọi cùng công thức với now(), giữ transaction-time semantics; V2 dùng DB instant sau khóa. Không công thức discount TypeScript/UI.

Validator B được trích thành `pricing_validate_at(text,jsonb,timestamptz,uuid)`, cùng nguồn giá timestamp-aware và first-order xét mọi đơn chưa cancelled, loại chính order đang reserve. Wrapper hai tham số giữ preview contract B; `can_apply=false`/quota UNVERIFIED không chứng minh availability V2. Phase 2/3 phải dùng authoritative quote.

## 4. Monetary Rules

| V2 | Triển khai |
| --- | --- |
| Percentage | round(eligible_subtotal::numeric * amount / 100), nonnegative half-up VND |
| Fixed | amount integer từ coupon DB |
| Cap | least(discount, eligible_subtotal, configured max_discount) |
| No benefit | Actual discount≤0 → PT001/NO_BENEFIT, không order/claim/ledger/usage/budget |
| Shipping | Phí hiện có; merchandise voucher không giảm phí |
| Totals | merchandise=subtotal-discount, grand=merchandise+shipping, không âm |
| Precision | integer/bigint/numeric, không floating-point tiền |
| JSON | Tiền≤9,007,199,254,740,991; variant int8 ID string; parser safe integer |

Quantity/tổ hợp≤100, tối đa 50 input lines; đơn giá int4 không âm. Trần 5,000×2,147,483,647 tiền hàng + phí int4 dưới MAX_SAFE_INTEGER/bigint; vẫn kiểm explicit boundary. Test giá int4 tối đa, quantity 100/cast overflow, TypeScript unsafe/fractional/negative money.

**V1 rounding giữ nguyên:** giá 105đ ×10% → V1 10đ floor, V2 11đ half-up. V1 zero-price vẫn như cũ; V2 no-benefit chỉ ngăn tiêu voucher không giảm tiền. Budget thiếu không partial discount, không tự bỏ mã rồi tạo đơn.

## 5. Discount Allocation Algorithm

`pricing_allocate(jsonb,bigint,bigint)` dùng largest remainder với div/mod numeric chính xác:

- numerator_i=discount×eligible line subtotal; base_i=div(numerator_i,eligible subtotal), remainder_i=mod(numerator_i,eligible subtotal).
- leftover=discount−SUM(base_i); thêm 1đ cho leftover dòng theo remainder giảm dần, tie-break variant ID bigint tăng dần.
- Output sort variant ID; cart đảo hoặc split/gộp tổ hợp không đổi allocation. Ineligible có base 0/remainder -1.

Discount≤eligible subtotal đảm bảo base không vượt tiền dòng. Remainder dương đứng trước zero-subtotal, tổng allocations đúng discount, net từng dòng không âm. Không dùng numeric division làm tròn để suy floor ở ranh giới gần số nguyên.

100k/200k/300k giảm 100k → **16,667 / 33,333 / 50,000**. Tie ba dòng bằng nhau giảm 1đ → ID nhỏ nhất nhận 1đ. Quantity/mixed/full100%/zero/đảo cart kiểm qua real quote.

History allocations chỉ trong `ledger.rule_snapshot.line_allocation.lines`, liên kết order_items qua variant ID/tổ hợp đã gộp; không thêm bản sao allocations thứ hai vào order_items.

## 6. Eligibility Integration

- Exists/owner/active/published, starts≤evaluation<ends, percent/fixed, không stacking.
- V2 private dùng durable authenticated UID và verified email. Community V1 giữ verified-email ownership.
- Exact women_categories.slug, không hierarchy. Restricted scope rỗng/sai target type/không còn hợp lệ không fallback toàn shop.
- Sale so effective/base tại cùng instant; minimum spend/quantity trên eligible subset.
- Toàn cart phải active/Nữ, variant tồn tại, quantity/stock hợp lệ, kể cả dòng ngoài scope.
- First-order: đơn khác status≠cancelled (pending/confirmed/completed đều tính) chặn; UID lock chung với đơn thường.
- RESERVED/CONFIRMED chiếm quota/budget, RELEASED không chiếm; NULL unlimited; không counter riêng.

Unknown/private-wrong-owner có cùng generic quote error body/code; V2 place của hai trường hợp cùng INVALID_CODE/PT001. Service chuẩn hóa INVALID_CODE, không owner/code/ledger. Không tuyên bố constant-time network.

## 7. Quote Contract

Giữ signature `quote_checkout(p_lines jsonb,p_coupon text default '')`:

- Empty code/V1: response bốn trường subtotal/discount/shipping_fee/total và công thức cũ.
- V2 hợp lệ khi trusted test gate bật: contract bên dưới. Gate tắt trả V2_DISABLED, không applied quote V2.

| Trường | Ý nghĩa |
| --- | --- |
| quote_version=2, currency=VND | Routing/precision |
| subtotal, eligible_subtotal, eligible_quantity | DB facts |
| discount, merchandise_total, shipping_fee, total | Tổng authoritative |
| lines | product/variant ID string, size/color/quantity, base/effective unit price, subtotal, eligible, discount/net |
| voucher_status=APPLIED, reason=ELIGIBLE | Thành công; lỗi có machine-readable reason |
| quota_status, budget_status | AVAILABLE/NOT_CONFIGURED, không private counts/balance |
| rules_revision, pricing_revision | SHA-256 config/terms |
| evaluated_at, expires_at | DB instant; deadline cuối cửa sổ 5 phút hiện tại, cắt sớm ở relevant coupon/sale boundaries |

Revision bind UID, owner/config, targets, prices/schedules, eligibility/allocations, stock facts, shipping config và deadline, không chỉ grand total. Rule thay đổi dù cap giữ tổng bằng nhau hoặc hai giá đổi chỗ vẫn đổi revision. Không public raw owner/facts/rule snapshot.

Revision là acknowledgment/freshness, không chữ ký cho phép client định giá. Có revision mới vẫn phải tính lại/authorization tại DB; không thêm secret/quote table/counter. Quote không cam kết quota/budget đến lúc đặt; availability kiểm lại.

Public failures SQLSTATE PT001, reason trong message/details (`refresh_quote=true`); success có status/reason JSON. Invalid/no-benefit không giả một applied quote 0đ. Error adapter che chi tiết ngoài contract. POST-only, không order/items/claim/redemption/stock/usage/budget write.

## 8. Order Transaction Flow

Additive RPC: `public.place_order_v2(uuid,text,text,text,text,jsonb,text,bigint,text)`; thêm p_quote_revision, không amount/time/UID/snapshot tùy ý.

1. Validate customer, POST, address và canonical cart.
2. UID advisory → request advisory.
3. Existing UID/request: so payload fingerprint và immutable claim.pricing_revision; match trả ID cũ **trước** expiry/gate check, mismatch từ chối.
4. Shared activation row lock; coupon FOR UPDATE; relevant target category rows FOR SHARE; inventory tăng product/variant ID; settings FOR SHARE. Không order-before-inventory.
5. clock_timestamp sau khóa, gọi engine; kiểm stock/eligibility/quota/budget/revision/expected total.
6. INSERT header/items từ engine; SKU snapshot trigger cũ.
7. pricing_reserve(order,quote) kiểm lại **cùng engine/cùng instant**, loại chính order khỏi first-order history, đối chiếu prices/quantities/totals, INSERT ledger.
8. Trừ stock, INSERT request claim fingerprint/revision, COMMIT.

Exception rollback mọi thứ. Test-only claim-reject trigger tạo lỗi **sau** ledger/stock để chứng minh không lưu header/items/stock/ledger/claim dở; không sửa pricing/guard body.

Core lock order C: UID→request→coupon→inventory→order→redemption. Activation/category/settings là khóa config thêm, không đường Admin ngược từ coupon sang UID. Admin state/COD giữ protocol C.

Không automatic transaction retry. Conflict map TRANSACTION_CONFLICT; retry tương lai phải cả transaction, cùng key, giới hạn lần, không retry business errors.

## 9. Redemption Integration

Dùng lại bảng/indexes/unique/immutable triggers và transitions C; không ledger/counter thứ hai.

`pricing_reserve(uuid,jsonb)` adapter nội bộ recompute từ actual order_items và DB tại quote instant; so header subtotal/discount/shipping/total và từng variant/quantity/unit price. Ghi actual rule/pricing revision/allocation snapshot.

`ledger_reserve(uuid,text,bigint,bigint)` C nhận trusted amount được **đóng trên schema mới** bằng PRICED_RESERVATION_REQUIRED. Trước đây không public caller có EXECUTE; không để đường reserve arbitrary discount ngoài engine. Signature/ACL private còn, harness C chạy đúng 19 migration giữ primitive assertions, không coi đó là real pricing proof.

State không đổi: order→RESERVED; actual Admin COD confirmed→CONFIRMED; hủy hợp lệ→RELEASED. Confirm không tăng usage lần hai; release đúng actual amount một lần; shipping/completed không tự release. Disable/expiry không phá order đã tạo; retry trả old result kể cả gate-off. Không chuyển/hoàn mã community legacy.

## 10. Snapshot Structure

New real V2 snapshot:

- snapshot_version=2, coupon_code, rules_version/revision, pricing_revision, evaluated_at, VND.
- Kind/amount/max cap, scope/targets, allow sale, min spend/quantity, starts/ends, active/lifecycle, visibility, first-order, quota/budget configs.
- Subtotal, eligible subtotal/quantity, actual discount, shipping/grand total.
- Eligible lines; `line_allocation={status:ALLOCATED,algorithm:LARGEST_REMAINDER_V1,lines:[...]}` với variant ID/quantity/base/effective/subtotal/discount/net.

Không email/address/secret/owner_user_id; user/order relations cần thiết ở ledger columns. Names/SKU snapshot giữ ở order_items. New snapshots không DEFERRED_PHASE_1D; old snapshots không rewrite/backfill. Rule/price/target edits không đổi history. Trigger C ngăn immutable UPDATE/DELETE/TRUNCATE; không tuyên bố chống DBA/superuser DDL.

## 11. Activation Gate

Private promotion_activation: singleton boolean PK/CHECK(singleton), merchandise_v2_enabled boolean NOT NULL DEFAULT false. Migration INSERT false; row thiếu cũng fail closed. RLS bật, không policies/client/service_role grants/activation RPC.

Thay absolute CHECK coupon_v2_activation_pending bằng:

- coupon_v2_supported_publish: published V2 chỉ percent/fixed, không allow_shipping_voucher.
- pricing_publish_guard BEFORE INSERT/UPDATE lifecycle: published phải trusted owner session (session_user+role, không chỉ definer current_user) và gate enabled. Old Admin REST form không publish ngay cả gate on.
- Engine kiểm gate; không parameter/environment/client GUC bypass.

Test chỉ owner UPDATE singleton/INSERT configs trên isolated DB rồi SET ROLE authenticated gọi real RPC. Không special test grants, DROP CHECK, sửa function body để PASS. DB fresh thứ hai full20: gate false, zero redemptions, publish bị chặn. Không bật production; gate off không xóa history hoặc phá replay/lifecycle order đã có.

## 12. Backend API/Service Contracts

pricing-contract.ts cung cấp AuthoritativeQuote/PricingLine/CheckoutReason/CheckoutFailure, parseCheckoutQuote và error mapping. Parser giữ legacy totals; V2 kiểm safe integers, exact line totals/sums, eligible totals/quantity, unique bigint-string IDs, revision/time/status. Là consistency validation, **không discount/eligibility calculation frontend**. Whitelist public fields, bỏ snapshot/owner/unknown data; không raw error details/transport secrets.

Reasons: INVALID_CODE, FIRST_ORDER_ONLY, OUT_OF_STOCK, NO_BENEFIT, QUOTA_NOT_AVAILABLE, BUDGET_NOT_AVAILABLE, QUOTE_CHANGED, TOTAL_CHANGED, QUOTE_REVISION_REQUIRED, IDEMPOTENCY_PAYLOAD_MISMATCH, TRANSACTION_CONFLICT và state/min/scope/unsupported errors.

checkout/service.ts parse quote, route V1→place_order_v09, revision-aware V2→place_order_v2. use-checkout truyền revision; business rejection clear quote/request, transport failure giữ key/quote cho lost-response retry. Không auto retry/private code URL/log/storage/cache.

CheckoutQuote union V1/V2; VoucherRules.lifecycle thêm published đúng contract, **không** thêm publish UI/quyền. Browser request key vẫn memory: reload/đổi thiết bị chưa có durable recovery UX. Phase 3 phải xử lý uncertainty/recovery nếu cần; backend idempotency không đồng nghĩa exactly-once UX qua mọi thao tác client.

## 13. Security Review

| Hạng mục | Kết luận/bằng chứng local |
| --- | --- |
| Private tables | Gate/history không anon/authenticated/service_role SELECT/INSERT/UPDATE/DELETE/TRUNCATE; RLS |
| Functions | search_path rỗng, revoke default PUBLIC/client EXECUTE |
| Entry points | Chỉ authenticated EXECUTE pricing_quote/pricing_place_order và public invoker wrappers cho nghiệp vụ; direct helper vẫn cùng auth/owner/gate |
| Definer | pricing_quote/pricing_place_order/pricing_validate_at cần Auth/private ledger/order writes; explicit guards; public INVOKER |
| Money/tampering | Engine không dùng client price/discount/eligibility/customer ID; extra cart fields bị bỏ qua |
| Snapshot | So actual order items/engine; C immutability/constraints giữ |
| Privacy | Unknown/wrong owner parity, không public ledger/owner/full config, POST quote |
| Idempotency | UID/request lock, unique, canonical hash + immutable revision, concurrent same key một order |
| Admin | Role/provisioned password/AMR/live session giữ; OAuth Admin denied |
| Quota/budget | Coupon lock cùng transaction, không SELECT-count/INSERT khác transaction |

Không browser secret/service_role, dependency mới, client gate flag hoặc public test RPC. Full GoTrue/PostgREST/Cloudflare/Nginx cache/log config **UNVERIFIED**, không suy từ native/fixtures thành kiểm production.

## 14. Migration Changes

Migration mới duy nhất: **supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql**, tên tạo bằng CLI 3.6.0 `migration new promotion_v2_phase1d_pricing` sau đọc help. BEGIN/COMMIT, không customer/catalog/order seed/backfill.

Schema thêm private singleton và nullable claim.pricing_revision. Constraints mới: promotion_activation_pkey, promotion_activation_singleton_check, order_request_claims_pricing_revision_check, coupon_v2_supported_publish (thay absolute publish CHECK). Index thêm chỉ singleton PK. Trigger pricing_publish_guard; các C triggers giữ, claim guard thêm revision check.

10 store_private functions mới:

- pricing_enabled(), pricing_fail(text), pricing_publish_guard().
- pricing_effective_price_at(products,product_variants,timestamptz).
- pricing_validate_at(text,jsonb,timestamptz,uuid).
- pricing_allocate(jsonb,bigint,bigint).
- pricing_quote_at(jsonb,text,timestamptz,uuid default null).
- pricing_quote(jsonb,text), pricing_reserve(uuid,jsonb).
- pricing_place_order(uuid,text,text,text,text,jsonb,text,bigint,text).

Public mới place_order_v2(uuid,text,text,text,text,jsonb,text,bigint,text). CREATE OR REPLACE giữ signature/ACL cũ cho variant_effective_price, validate_voucher_rules, public.quote_checkout, ledger_reserve bốn tham số, ledger_claim_insert_guard, private.place_order_v09. Không viết lại V1 discount formula/COD/state helpers.

### Files thuộc Phase 1D

| File | Nội dung |
| --- | --- |
| supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql | Mới, engine/gate/snapshot/order integration |
| app/features/commerce/pricing-contract.ts | Mới, typed quote/breakdown/errors/parser |
| app/features/commerce/voucher-rules.ts | Lifecycle published type có DB gate |
| app/features/checkout/types.ts | Union V1/V2 |
| app/features/checkout/service.ts | Parse/route/sanitize |
| app/features/checkout/use-checkout.ts | Revision và refresh/retry contract |
| tests/pricing-database.cjs | Mới, native pricing/checkout/concurrency/current audit/replay/upgrade |
| tests/unit/pricing-contract.test.cjs | Mới, 9 contract/precision/privacy/adapter tests |
| tests/redemption-database.cjs | Pin C đúng 19 migration, giữ mọi assertion |
| tests/voucher-rules-database.cjs | Giữ B assertions, 18 baseline/19 stage C mode; D riêng |
| package.json | test:pricing-db và 9 unit mới, không dependency/lockfile mới |
| docs/promotion-v2/PHASE-01D-REPORT.md | Báo cáo |

19 migration và bốn báo cáo cũ nguyên byte (SHA-256 manifest). Không dọn/ghi đè thay đổi phase trước. Không UI component/CSS/SEO/Schema/auth/cookie/middleware/Admin subdomain/CI-CD workflow changes.

## 15. Backward Compatibility

V1 percent/fixed/cap/sale/pre-voucher shipping/zero-price và bốn quote fields giữ nguyên. Community 5% giữ verified-email, consent/opt-out/single-use, hủy không hoàn code. Không migrate legacy version/entitlement hoặc đưa lịch sử vào ledger thiếu bằng chứng.

Header/items/price/SKU history không tính lại. Native 19→20 đối chiếu orders/items/coupons trước/sau, ledger trống; claim revision nullable không backfill. COD/stock dùng helper/trigger cũ.

V2 revision bắt buộc, không âm thầm đặt bằng request cũ thiếu acknowledgment. Internal C reserve arbitrary trusted amount đóng là thay đổi có chủ đích, không API khách đã triển khai. E2E layout/flow giữ 70 pass, không editor/picker mới.

Historical test harness pin stage để giữ nguyên assertions. Không xóa/skip/đổi assertion thành permissive regex. Absolute CHECK B/C không còn mô tả gate D nên D có real native suite. Không lấy 30 synthetic-discount cases C làm bằng chứng engine D.

## 16. Test Results

Ignored artifacts: `.verification/promotion-v2/phase1d/`.

| Check | Kết quả cuối | Artifact |
| --- | --- | --- |
| PRICE | PASS 17/17 real quote/engine | pricing-final.log, pricing-results.json |
| CHECKOUT | PASS 24/24 real public quote/place_order_v2 | pricing-final.log |
| Current extras | PASS 8/8 | pricing-final.log |
| Current legacy audit | PASS 13/13 trên schema D | local-audit.json |
| Unit | PASS 50/50 (41 cũ +9 mới), 0 skipped | unit.log |
| E2E desktop/mobile | PASS 70/70, 0 failed/skipped | e2e.log, .refactor/refactored-e2e.json |
| RULE | PASS 26/26, 18 baseline +13 audit | rules.log |
| LEDGER | PASS 30/30, 19 stage C | ledger.log |
| Foundation/security | PASS fingerprints/audit/race/full new chain | foundation.log |
| Existing DB suites | Admin/community/variants/admin-auth PASS | admin-db.log, community-db.log, variants-db.log, admin-auth-db.log |
| Native replay/upgrade | PASS fresh20 + upgrade19→20, default gate OFF | pricing-final.log |
| Typecheck/unused | PASS | typecheck.log, unused.log |
| Lint | PASS, 0 errors, 23 old warnings | lint.log |
| Build | PASS synthetic Supabase URL/key overrides | build.log |
| npm audit | PASS 0 total vulnerabilities khi chạy | npm-audit.json |
| Preservation | PASS 19 migration+4 reports nguyên byte, không mất file | preservation.json |
| CLI generation | PASS 3.6.0 | CLI-generated filename |
| Full local stack/advisors | BLOCKED/UNVERIFIED | advisors.log |
| Production/staging rollout | NOT RUN/UNVERIFIED theo scope | không production artifacts |

Advisor attempt chỉ local task stack, không remote. Error `ExperimentalStackTargetError: --stack requires the experimental stack backend`. Native cluster không registered Supabase stack. Không enable flag/config/Windows để vượt qua. SQL RLS/ACL/search_path được kiểm trực tiếp, không coi là full advisor PASS.

### Coverage

| Cases | Kiểm chứng |
| --- | --- |
| PRICE-01..05 | Percent/fixed/cap/over-eligible/100% |
| PRICE-06..09 | Mixed sale/non-sale, exact category/product/variant |
| PRICE-10..11 | Min spend/quantity eligible subset |
| PRICE-12 | Half-up VND, V1 floor không đổi |
| PRICE-13..14 | Largest remainder/ties/cart reorder/split-merge |
| PRICE-15..17 | Zero benefit, large quantity/int4/overflow, không tiêu lượt 0đ |
| CHECKOUT-01..02 | Quote no-write, real atomic order/items/stock/claim/ledger |
| CHECKOUT-03..08 | Price/expiry-after-lock/disable/rule/stock changes, tampered expected total/discount fields |
| CHECKOUT-09..12 | Last quota/budget, same UID, hai first-order codes concurrent |
| CHECKOUT-13..15 | Lost response after expire/gate-off, payload/revision mismatch, failure sau stock/ledger rollback |
| CHECKOUT-16..18 | Actual Admin confirmation/cancel, idempotent transitions, immutable snapshot |
| CHECKOUT-19..21 | Privacy parity, gate/old RPC/form/GUC bypass denied, shipping/stacking denied |
| CHECKOUT-22..24 | Legacy/community5%, equal-total revision changes, line/ledger/order consistent |

Extras: ordinary/first-order hai chiều; concurrent same key; Admin budget edit hai chiều; sale expiry khi chờ inventory; owner change; completed COD không release; clean replay/upgrade; ACL/password-Admin/privacy.

### Rerun local

```powershell
npm run test:pricing-db
npm run test:redemption-db
npm run test:voucher-rules-db
npm run test:promotion-db
npm run test:admin-db
npm run test:community-db
npm run test:variants-db
npm run test:admin-auth-db
npm run test:unit
npx playwright test tests/refactor.spec.ts tests/stock.spec.ts tests/community-popup.spec.ts tests/variants-policies.spec.ts tests/admin-isolation.spec.ts tests/seo.spec.ts --config=playwright.fixture.config.ts --project=desktop --project=mobile
npm run typecheck
npm run check:unused
npm run lint
npm audit --json
```

Build dùng process-only SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL=https://example.test, hai publishable keys=sb_publishable_SYNTHETIC_LOCAL_ONLY rồi npm run build. Không sửa .env hoặc dùng artifact test để deploy. Native harness không nhận remote URL/production credentials; browser fixtures local-only.

## 17. Concurrency Evidence

Hai connections PG a/b độc lập + control. A chưa commit, B thực gọi RPC/chờ khóa, control thấy pg_stat_activity.wait_event_type=Lock rồi mới commit A. Statement/lock timeouts; không Promise trên một PGlite connection.

concurrency.json ghi outcomes và observed waits, không PII/code thật:

- Last quota một commit/một QUOTA_NOT_AVAILABLE, active count1.
- Last budget cap15k: commit10k, request kia BUDGET_NOT_AVAILABLE, không partial5k.
- Same UID serialize limit; hai first-order codes một ưu đãi.
- Ordinary trước chặn first-order; first-order trước cho ordinary theo sau nhưng không ưu đãi thứ hai.
- Same key hai response cùng ID, một ledger/order.
- Admin hạ budget dưới usage bị LIMIT_BELOW_COMMITTED_USAGE; edit trước reserve đọc lại và BUDGET_NOT_AVAILABLE.
- Coupon/sale expiry khi B chờ lock → EXPIRED/QUOTE_CHANGED, không transaction-start timestamp cũ.

Không tuyên bố stress-test mọi bulk writer/deadlock. RC contract C giữ, isolation khác fail closed. Không partial transaction retry.

## 18. Remaining Risks

| Mức | Trạng thái | Nội dung |
| --- | --- | --- |
| High | UNVERIFIED | Production schema/history drift và managed Auth/PostgREST/Storage/infra chưa kiểm; không tự rollout/mở gate |
| Medium | BLOCKED/UNVERIFIED | Full local Supabase stack/advisors chưa cấu hình; SQL checks không thay managed staging |
| Medium | DEFERRED | Bulk Admin/import/payment writers tương lai phải cùng locking/idempotency; chưa stress-test/full-transaction retry |
| Medium | DEFERRED | Pending COD chiếm quota/budget đến hủy hợp lệ; không TTL/webhook/refund/partial return |
| Medium | DEFERRED | Browser key in-memory, cần recovery UX sau reload/uncertain response ở Phase3 |
| Medium | DEFERRED | FK RESTRICT/history bất biến cần retention/anonymization khi xóa account/order |
| Low | IMPLEMENTED | Quote có thể hết hạn/bị changed facts dù tổng không đổi, khách phải xác nhận lại |
| Low | RETAINED | Legacy zero-price và community cancel không hoàn code theo yêu cầu |
| Low | RETAINED | 23 lint warnings cũ, không dependency/warning mới |

Không acceptance real-pricing D nào được thay bằng synthetic discount hoặc primitive C PASS. Cố ý chưa triển khai Phase2/3 UI, automatic promotion, shipping voucher, multiple vouchers/stacking, BXGY, online payment/TTL và production activation.

## 19. Production Migration and Rollback Plan

**Kế hoạch, chưa thực hiện; rollout cần authorization riêng.** Không bật gate thử trên website đang chạy.

1. Backup/restore rehearsal, read-only reconcile actual schema/functions/ACL/history với baseline đã review. Phases A–D mới local; không copy khách thật vào source/test.
2. Không replay 20261207103416, không batch20 lên DB hiện hữu hoặc reset/repair/db push tùy tiện. Historical source là DDL reconstruction, không deploy mới các version đã chạy.
3. Staging tổng hợp/ẩn danh được duyệt: apply đúng phần thiếu sau preflight, gate D false. Đối chiếu history và legacy quote/COD/stock trước/sau.
4. Kiểm real managed Auth/PostgREST tokens/RLS/advisors/client V1 và revision V2 trên staging. DB trước adapter frontend; client cũ vẫn được bốn trường V1.
5. Trusted activation/publish là thao tác vận hành riêng sau readiness/review Phase2/3, không browser env/old form. Không script auto-enable production trong phase này.
6. Monitor lock waits, quote/conflict/limit errors và stock/order/ledger reconciliation; không log code/snapshot/PII. Chưa monitoring UI trong scope.

Trước COMMIT, SQL failure rollback transaction. Sau COMMIT ưu tiên trusted gate-off đã được duyệt, chặn V2 mới nhưng giữ replay/lifecycle/history. Không DROP ledger/claims hoặc rewrite snapshots; ưu tiên forward fix. Frontend rollback giữ V1. Không khôi phục arbitrary-amount reserve hoặc anonymous disclosure. Down migration cần review theo dữ liệu/dependencies thực, không xóa history để rollback.

## 20. Proposed Phase 2 Admin Management

Đề xuất, **chưa triển khai**:

- Form promotion riêng percent/fixed, exact targets, sale/minimum/quota/budget/owner, state/timezone Asia/Ho_Chi_Minh.
- Draft preview qua authoritative quote/typed contract, không hiểu validator B can_apply=false/UNVERIFIED là availability.
- Publish workflow/backend authorization review riêng, không client gate/old upsert form.
- Read-only ledger reporting/redaction, phân biệt RESERVED/CONFIRMED/RELEASED/spending, không counter authority rời.
- Chủ shop duyệt rule-edit/assignment/retention/COD-pending policies, giữ snapshot history.
- Shipping/stacking/automatic promotions tiếp tục disabled đến phase riêng.

Tài liệu chính thức đã đối chiếu trước triển khai:

- [Supabase changelog](https://supabase.com/changelog.md): scan thay đổi/breaking changes liên quan, không nâng dependency.
- [Supabase Database Functions](https://supabase.com/docs/guides/database/functions), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security): grants/search_path/authorization.
- [PostgreSQL17 math](https://www.postgresql.org/docs/17/functions-math.html): numeric round/div/mod.
- [PostgreSQL17 isolation](https://www.postgresql.org/docs/17/transaction-iso.html), [locking](https://www.postgresql.org/docs/17/explicit-locking.html): snapshots/lock order.

**STOP tại Phase 1D local. Không Phase2, production activation/mutation hoặc commit/push/deploy.**

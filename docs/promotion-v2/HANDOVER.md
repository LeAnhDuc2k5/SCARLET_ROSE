# SCARLET ROSE — Bàn giao cho Claude Code

Snapshot: **14/12/2026, Asia/Saigon**. Claude Code là Lead Developer; Codex là Independent Code Reviewer/Security/QA. Đọc [quy tắc chung](../AI-DEVELOPMENT-RULES.md), root [CLAUDE.md](../../CLAUDE.md) và [AGENTS.md](../../AGENTS.md).

## 1. Trạng thái và nguồn tham chiếu

- Repo thực tế ở máy hiện tại: C:\SR\SCARLET_ROSE. Một số chat/workspace cũ vẫn chỉ Downloads\scarlet-rose-v1.0-rc2\fashion-store; xác nhận root có package.json và git status trước khi thao tác, không tạo/sửa bản sao nhầm thư mục.
- Branch feature/promotion-v2; HEAD nền 112482d4db486e0bad49809b5052a9b4eec62d5a. Các thay đổi Promotion 0–1D vẫn **chưa commit**. [CHECKPOINT](CHECKPOINT.md) liệt kê chính xác whitelist đề xuất, chờ chủ dự án duyệt; chưa stage/commit/push/merge/deploy.
- Backend đến Phase 1D hoàn thành **trong local**, không có xác nhận đã deploy production. Promotion V2 mặc định OFF. Không lấy trạng thái local làm schema thực trên web.
- Báo cáo cũ do Codex viết trong vai Developer trước khi chuyển vai trò; không gọi đó là independent review. Từ phase tiếp theo cần hai báo cáo riêng.
- README chứa nhiều ghi chú version/prototype cũ. Dùng source và báo cáo mới nhất để xác định hành vi; khi mâu thuẫn chưa hiểu, ghi rõ và hỏi, không suy đoán hoặc tự sửa hệ thống.

| Báo cáo | Đọc để biết |
| --- | --- |
| [Phase 0](PHASE-00-AUDIT.md) | Audit kiến trúc/source/schema/threats, pricing flow và baseline findings |
| [Phase 1A](PHASE-01A-REPORT.md) | Khôi phục migration nền, verified community ownership/privacy/consent |
| [Phase 1B](PHASE-01B-REPORT.md) | Cấu hình coupon/scope/constraints/RLS, preview và legacy compatibility |
| [Phase 1C](PHASE-01C-REPORT.md) | Ledger/claims, quota/budget/first-order locks, lifecycle và primitive boundary |
| [Phase 1D](PHASE-01D-REPORT.md) | Current authoritative pricing/checkout/snapshot/gate/contracts và final test evidence |

Các mục bên dưới là bản đồ cho người nhận, không sao chép lại toàn bộ các báo cáo.

## 2. Tech stack và cấu trúc

Theo package-lock hiện tại: Next.js 15.5.29 App Router, React 19.3.1, TypeScript 5.9.3, @supabase/supabase-js 2.89.0, @supabase/ssr 0.8.0. Fontsource Be Vietnam Pro/Cormorant Garamond, lucide-react. Dev: ESLint, Playwright 1.65.2, PGlite 0.6.2, embedded-postgres 17.12.0-beta.19 (native PostgreSQL17.12). Node quan sát trong phiên bàn giao: v24.21.0; đây không phải engines constraint mới.

Supabase cung cấp Auth/Postgres/RLS/REST-RPC/Storage. App dùng feature services, không ORM/repository hoặc microservice pricing riêng. Hạ tầng hiện có Cloudflare/Nginx/VPS; workflow deploy vẫn nguyên, không kiểm/thay remote trong lượt bàn giao.

```text
app/
  [[...slug]]/       SSR storefront, metadata và catalog/CMS
  admin/            SSR Admin/login
  features/
    account/ admin/ cart/ catalog/ checkout/ commerce/
    community/ cms/ orders/ policies/ seo/ storefront/
  components/       Header/Footer và shared UI
  lib/              Supabase/Auth/cookies/portal routing
middleware.ts       Host routing/session boundary
supabase/migrations/ 20 application migration files
 tests/             Unit, browser fixtures, PGlite và native PG suites
 docs/promotion-v2/  Báo cáo, bàn giao và checkpoint
 .github/workflows/  Existing deploy workflow (không chạy)
```

Customer portal: scarletrose.vn; Admin: admin.scarletrose.vn, password-only account được provision riêng. Storefront /admin bị chặn; Admin không mua hàng, customer không vào Admin. Xem [Admin subdomain](../ADMIN-SUBDOMAIN.md), [Google auth](../GOOGLE-AUTH.md); không copy mật khẩu/token/secret vào tài liệu.

## 3. Kiến trúc và các chức năng đã có

SSR nạp catalog/CMS công khai; browser cart gửi selection/quantity/code tới Supabase RPC. Database là authority tiền/stock/ownership; orders/items và ledger là snapshots lịch sử. RLS/SQL authorization bắt buộc dù UI đã kiểm role. Product/ProductGroup JSON-LD, metadata, sitemap dùng catalog công khai, không trừ private voucher vào public Offer price.

- Nền storefront/Admin: catalog variants/SKU/media, cart/account, COD orders/stock/cancel, CMS, chính sách public và SEO. Tình trạng release chi tiết ở [Phase 0](PHASE-00-AUDIT.md) và các guide trong docs; không suy đây là full production acceptance.
- 1A: historical DDL/reference baseline, bảo vệ community code theo email đã xác thực, tách consent khỏi ownership, che lỗi/private state và stale account responses.
- 1B: thêm version/lifecycle/visibility/owner/sale/minimum/quota/budget/scope trên coupons, targets typed FK/RLS, validator preview.
- 1C: một ledger, immutable claims/snapshot, atomic usage/budget, reserve-confirm-release, UID/request/coupon/inventory locking và first-order serialization.
- 1D: real DB percent/fixed engine, VND half-up/largest remainder, revision-aware quote/place_order, actual allocation snapshot và private fail-closed activation gate. Adapter client giữ V1 compatibility, không giao diện voucher mới.

## 4. Bảng, RPC và services quan trọng

| Nhóm | Objects / vị trí cần đọc |
| --- | --- |
| Catalog/stock | public.categories, products, product_variants, stock_history; app/features/catalog/ và admin/service.ts |
| Customer/Auth | public.profiles, addresses, customer_state, user_roles; managed auth.users/auth.sessions; app/lib/auth.ts, auth-cookies.ts, admin-routing.ts và Admin server-auth/auth-service |
| CMS/shipping | public.women_categories, store_content, store_settings; app/features/cms/ và policies/ |
| Coupon | public.coupons, coupon_categories, coupon_products, coupon_variants; commerce/service.ts, types.ts, voucher-rules.ts |
| Community | public.community_subscribers; public.subscribe_community, community_private.subscribe/validate_coupon/redeem_coupon; community/service.ts và popup |
| Orders | public.orders/order_items; quote_checkout, place_order_v09, place_order_v2, set_order_status, update_cod_order và guarded private helpers; checkout/ và orders/service.ts |
| Ledger | store_private.coupon_redemptions/order_request_claims; Phase1C SQL và Phase1D integration |
| Gate | store_private.promotion_activation; pricing_enabled/pricing_publish_guard |

Application schema sau full local chain có 18 public tables và ba private data tables nêu trên; không quản lý schema nội bộ GoTrue/Storage như app-owned migrations. Tests/support/promotion-platform.sql chỉ mô phỏng managed contracts tối thiểu, **không** load lên Supabase thật.

Public quote giữ (p_lines jsonb,p_coupon text). V1 order giữ 8 arguments: request UUID, recipient, phone, address, note, lines JSONB, coupon, expected_total bigint. V2 thêm p_quote_revision text; client không gửi discount, authoritative price, customer UID, evaluation time hoặc snapshot. Đọc actual SQL signatures trước khi sửa.

## 5. Authoritative Pricing Engine hiện tại

Đọc [migration D](../../supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql) và [report D §3–12](PHASE-01D-REPORT.md#3-authoritative-pricing-architecture):

- pricing_effective_price_at: một nguồn giá/sale inheritance; wrapper variant_effective_price dùng now() cho V1, V2 dùng DB clock instant sau locks.
- pricing_validate_at: tái sử dụng eligibility core, exact scopes/minimum/sale/owner/first-order. validateVoucherRules service là preview, không authority pricing/availability.
- pricing_quote_at: duy nhất tính V2 amount/net/shipping/revisions; pricing_allocate dùng numeric div/mod, largest remainder và stable variant-ID tie-break.
- pricing_quote dispatch: public quote V1 vẫn bốn fields subtotal/discount/shipping_fee/total; V2 thêm version/eligible quantities/breakdown/status/revisions/evaluation/expiry. Không full rule snapshot hoặc owner trong response.
- pricing_place_order: real transaction adapter; pricing_reserve so engine quote với order/items rồi ghi ledger. Entry point ledger_reserve bốn arguments nhận trusted amount của C bị đóng trên schema D; không dùng làm đường đặt V2 mới.
- pricing-contract.ts parse/sanitize response, không tự tính voucher. checkout/service.ts chọn V1/V2 RPC; use-checkout.ts truyền revision và giữ key khi response không rõ do network.

Pricing revision bind terms/config/targets/prices/stock/shipping/owner/UID và deadline, phát hiện thay đổi kể cả grand total bằng nhau. Deadline tới cuối cửa sổ 5 phút hiện tại, cắt sớm ở relevant sale/coupon boundary. Quote không cam kết giữ quota/stock. Không silent bỏ voucher hoặc tự accept terms mới.

## 6. Ledger và transaction locking

Đọc [report C](PHASE-01C-REPORT.md) và [report D §8–10/17](PHASE-01D-REPORT.md#8-order-transaction-flow). Chỉ coupon_redemptions làm usage/budget authority, không counter rời. order_request_claims là idempotency binding, không ledger thứ hai.

Core locks: UID advisory → request advisory → coupon → inventory tăng product/variant ID → order → redemption. D thêm shared activation/settings và category configuration locks; READ COMMITTED bắt buộc. Không đảo Admin cancel thành order-before-inventory, không tạo writer/import mới ngoài protocol.

Place re-evaluate sau locks, so total/revision, insert header/items, reserve snapshot, trừ stock, insert claim cùng transaction. Lỗi rollback tất cả. Same UID/key/payload/revision trả ID cũ kể cả coupon expire/gate-off sau commit; khác payload bị từ chối.

RESERVED/CONFIRMED chiếm usage/budget; RELEASED không chiếm. COD confirmed chốt ledger, hủy pending/confirmed/packing hoàn kho và release đúng một lần. Shipping/completed không tự hoàn. Snapshot và history không hard-delete/rewritten/cascade mất dữ liệu.

## 7. Activation Gate và legacy compatibility

Gate private mặc định false, không Data API/customer/service_role write, không client flag/GUC/public test RPC bật được. Published V2 chỉ merchandise percent/fixed, không stacking; pricing_publish_guard đòi trusted owner session và gate enabled. Admin form cũ không publish được; active=true không đồng nghĩa V2 usable.

Chỉ native isolated test setup bật gate bằng trusted SQL rồi gọi RPC thật dưới customer role. Không copy lệnh enable sang production. Engine D hiện yêu cầu published+enabled: **Admin draft preview và publish workflow trong đề xuất Phase2 chưa được triển khai**. Không làm preview bằng browser discount formula, mock discount hoặc bỏ guard.

Legacy V1 percent/fixed floor/caps, sale/shipping và bốn quote fields giữ nguyên. Community 5% verified-email, explicit marketing consent/opt-out, single-use vẫn như cũ; hủy không tự hoàn code. V2 private dùng durable UID, không tự chuyển email entitlement cũ. V1 zero-price variant được giữ theo yêu cầu.

## 8. Business rules đã thống nhất và quyết định còn mở

Đã thống nhất/đã có enforcement, không tự đổi:

- VND integer precision, V2 percent half-up/cap≤eligible, fixed clamp; allocation deterministic largest remainder; discount0 không tiêu lượt.
- Một merchandise voucher/order; không shipping voucher, stacking, automatic promotion/BXGY. Ship theo fixed fee/free-threshold hiện tại, xét whole pre-voucher merchandise subtotal.
- Scope exact category/product/variant; rỗng không all-shop; min spend/quantity theo eligible subset; allow_sale_items explicit.
- NULL limit là không cấu hình; quota/budget tính cả RESERVED+CONFIRMED, không partial voucher cho vừa budget.
- Authenticated UID/verified identity; first-order bị chặn bởi đơn khác chưa cancelled, kể cả pending/completed, cần shared UID serialization với đơn thường.
- Retry ràng buộc payload/revision; quote không reserve; COD confirm/cancel đúng lifecycle, không TTL tự phát.
- Admin/customer separated, password-only Admin; private voucher/ledger không public/cache/log.

Cần chủ shop duyệt trước phase liên quan: chính sách chỉnh rule/publish đang chạy, owner reassignment/account merge/retention, COD pending operations, returns sau giao/partial refund, rate limits/monitoring/online payment, category hierarchy nếu muốn mở rộng. Không tự bịa thương hiệu/business fees/return commitments. Xem remaining decisions của [1B](PHASE-01B-REPORT.md), [1D](PHASE-01D-REPORT.md#18-remaining-risks).

## 9. Migration inventory — đầy đủ 20 file local

Tất cả nằm trong [supabase/migrations](../../supabase/migrations). Không sửa/rename/squash history. Bảng này là application source inventory, **không** là plan chạy trên production.

| Version / tên .sql | Vai trò | Checkpoint |
| --- | --- | --- |
| 20261201151524_catalog_v05.sql | Catalog nền | Historical DDL khôi phục, new/untracked |
| 20261201152403_women_only_storefront.sql | Women-only/RLS | Khôi phục |
| 20261201154131_customer_accounts_v06.sql | Customer roles/profile/state | Khôi phục |
| 20261201155859_admin_catalog_v07.sql | Admin catalog functions | Khôi phục |
| 20261202014324_orders_inventory_v08.sql | Orders/inventory nền | Khôi phục |
| 20261202014602_stock_history_v08.sql | Stock audit | Khôi phục |
| 20261202021255_catalog_cms_v081.sql | CMS/settings/categories | Khôi phục |
| 20261202022014_shipping_promotions_v09.sql | Sale/shipping/coupons | Khôi phục |
| 20261202022111_checkout_cod_v09.sql | COD/checkout RPC | Khôi phục |
| 20261202022304_fix_coupon_variable_v09.sql | Checkout patch lịch sử | Khôi phục |
| 20261207103416_admin_product_media_colors.sql | Media/Admin/colors | Đã tracked, không đổi; không replay live |
| 20261207112637_allow_inactive_product_drafts_and_import_catalog.sql | Inactive drafts/Admin DDL | Khôi phục DDL; import DML đã loại |
| 20261208160922_community_newsletter_welcome.sql | Community 5% | Đã tracked, không đổi |
| 20261210050421_variant_commerce_policies.sql | Variants/SKU/policies | Đã tracked, không đổi |
| 20261210070248_isolate_password_admin_auth.sql | Password-only Admin | Đã tracked, không đổi |
| 20261210180440_promotion_v2_phase1a_reference.sql | Reference defaults/config | New 1A |
| 20261210180441_promotion_v2_phase1a_security.sql | Community security | New 1A |
| 20261210182426_promotion_v2_phase1b_rules.sql | V2 rules/targets/guards | New 1B |
| 20261211022500_promotion_v2_phase1c_ledger.sql | Ledger/claims/locks | New 1C |
| 20261212164455_promotion_v2_phase1d_pricing.sql | Engine/real order/gate | New 1D, CLI-generated filename |

11 bản khôi phục là DDL reconstruction, không seed/import/customer dump. Bốn bản vốn tracked giữ nguyên. 16 SQL untracked cần checkpoint, sau commit tree vẫn có đủ20. Không replay 20261207103416, không batch db push/reset/repair để sửa remote history; cần preflight/reconciliation riêng trước mọi rollout được phép. [1A §5/11](PHASE-01A-REPORT.md#5-migration-baseline-strategy) và [1D §19](PHASE-01D-REPORT.md#19-production-migration-and-rollback-plan) là nguồn giải thích.

## 10. Baseline kiểm thử và giới hạn

Kết quả **được ghi ở Phase 1D ngày 12/12/2026**, không phải rerun hoặc review độc lập ngày bàn giao:

| Suite | Last recorded result / stage |
| --- | --- |
| Unit | 50 PASS: 41 cũ +9 pricing contract |
| Browser fixture desktop/mobile | 70 PASS, không production backend |
| RULE | 26 PASS trên 18 migration B; --current-schema là alias tái hiện stage C đến19, không full D |
| LEDGER | 30 PASS trên 19 migration C và synthetic trusted-discount fixtures, không real pricing proof |
| Current pricing/native | 49 PASS:17 PRICE+24 CHECKOUT+8 extras; real quote/place on20, independent connections |
| Current legacy audit | 13 PASS trên schema D |
| Other DB/checks | Foundation/admin/community/variants/admin-auth, full chain20/upgrade19→20, typecheck/unused/build PASS |
| Lint/npm audit | 23 old warnings/0 errors; audit0 tại thời điểm chạy, không cam kết mãi không có CVE |

Ignored logs/clusters nằm trong .verification/promotion-v2 và browser outputs .refactor; không chuyển các thư mục này vào checkpoint để chứng minh kết quả. Rerun để tạo evidence riêng khi review/triển khai tiếp.

CLI ở lượt1D chạy được3.6.0; trước đó Application Control từng chặn. Kiểm version/help ở máy/phiên mới, không giả định lệnh/flags. Full managed Supabase stack/advisors chưa kiểm được: local stack chưa configured/registered, advisor attempt báo ExperimentalStackTargetError. Native Auth/Storage contract fixture không thay GoTrue/PostgREST/Storage thật.

Các vấn đề cần theo dõi: production drift chưa preflight, stress/deadlock coverage không toàn hệ thống, retry key browser chỉ memory, pending COD giữ quota đến hủy, deletion bị FK RESTRICT/history immutability, zero-price legacy và community cancellation gap giữ nguyên. Không tự sửa những vấn đề đó khi xây Admin UI. Không có full production-readiness approval.

Chưa triển khai: Admin Promotion V2 editor/publish/draft preview/ledger reporting, Customer voucher UX, automatic promotions, shipping vouchers/stacking/BXGY, payment webhook/TTL/refund/partial returns, production activation/deployment.

## 11. Thứ tự Claude cần đọc

1. [Quy tắc chung](../AI-DEVELOPMENT-RULES.md), root [CLAUDE.md](../../CLAUDE.md)/[AGENTS.md](../../AGENTS.md), tài liệu này và [CHECKPOINT](CHECKPOINT.md).
2. Cả năm báo cáo 0/1A/1B/1C/1D ở §1; chú ý boundaries và lịch sử deployment, không chỉ Executive Summary.
3. Toàn20 migrations theo thứ tự, đặc biệt A security, B rules, C ledger và D pricing. Kiểm actual function signatures/grants/triggers trước thiết kế Admin API.
4. app/features/commerce/{service.ts,types.ts,voucher-rules.ts,pricing-contract.ts}; checkout/{service.ts,types.ts,use-checkout.ts,checkout-page.tsx}.
5. app/features/admin/{auth-service.ts,server-auth.ts,admin-dashboard.tsx}, commerce/{commerce-admin.tsx,use-commerce-admin.ts,coupon-form.tsx}; orders/{service.ts,constants.ts}; community/service.ts.
6. app/lib/{auth.ts,auth-cookies.ts,admin-routing.ts}, middleware.ts; [Admin guide](../ADMIN-SUBDOMAIN.md).
7. tests/{pricing-database.cjs,redemption-database.cjs,voucher-rules-database.cjs,promotion-foundation.cjs}, tests/unit pricing/voucher/community, tests/support/{promotion-platform.sql,promotion-schema-baseline.json,promotion-security.cjs,redemption-fixture.sql}, fixture Playwright config/server.
8. package.json/lock, .gitignore, existing deploy workflow (read-only), SEO/policy modules để hiểu những phần phải giữ nguyên nếu có impact.

Đường dẫn source ở danh sách này tính từ repo root. Không copy production account/password/project secrets vào prompt Claude.

## 12. Chạy ứng dụng và test an toàn

PowerShell, trong đúng repo:

```powershell
npm ci
npx playwright install chromium
```

Dev app cần Supabase **local/staging test được duyệt**, không production credential cho thử nghiệm. Dùng .env.example làm mẫu; điền SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY và NEXT_PUBLIC_* tương ứng của test target qua kênh local, giữ .env.local ignored. Publishable key không phải service_role; không cần/được đặt secret trong browser. Không có target được phép thì chỉ chạy fixture suites, không thao tác app vào DB live.

```powershell
npm run dev
# customer: http://localhost:3000
# local Admin entry: http://localhost:3000/admin
```

Chạy server và build tuần tự, dừng dev trước build. Native PG suites không nhận remote URL/không đọc .env; tự tạo cluster/port/password ngẫu nhiên trên loopback:

```powershell
npm run test:unit
npm run test:promotion-db
npm run test:voucher-rules-db
npm run test:redemption-db
npm run test:pricing-db
npm run test:admin-db
npm run test:community-db
npm run test:variants-db
npm run test:admin-auth-db
npm run typecheck
npm run check:unused
npm run lint
npm audit --json
npx playwright test tests/refactor.spec.ts tests/stock.spec.ts tests/community-popup.spec.ts tests/variants-policies.spec.ts tests/admin-isolation.spec.ts tests/seo.spec.ts --config=playwright.fixture.config.ts --project=desktop --project=mobile
```

Không thay bằng npm run test:e2e live config. Không coi tất cả tests của fixture config là đúng70 (các spec khác/visual có scope riêng). Không chạy hai AI cùng build/test trên một checkout/cluster.

Build cô lập dùng override process-only, không sửa .env:

```powershell
$env:SUPABASE_URL='https://example.test'
$env:SUPABASE_PUBLISHABLE_KEY='sb_publishable_SYNTHETIC_LOCAL_ONLY'
$env:NEXT_PUBLIC_SUPABASE_URL='https://example.test'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_SYNTHETIC_LOCAL_ONLY'
npm run build
```

Đây là build validation với fake config, không deploy artifact này. Dùng shell riêng/khôi phục environment trước phiên dev khác. npm run start chỉ chạy production build bằng cấu hình test được phép, không tạo kết nối production để smoke-test. Đọc CLI --version/--help trước lệnh migration; không có hướng dẫn chạy production migration trong bàn giao.

## 13. Bắt đầu Phase 2A

**Chỉ hướng dẫn chuẩn bị; không triển khai trong lượt bàn giao.** Chưa có prompt chi tiết Phase2A của chủ dự án. Không coi đề xuất Admin Management ở report1D là approval cho toàn Phase2/publish.

1. Claude xác nhận branch/HEAD/working tree và quyền ghi; đọc §11, ghi rõ baseline còn uncommitted hay checkpoint đã được duyệt. Không tự commit để dọn tree.
2. Đề xuất scope Phase2A cụ thể cho chủ dự án: Admin management phần nào (ví dụ draft config/targets/validation/read-only status), acceptance tests và những phần loại trừ. Không tự mở backend publish/activation hoặc đổi pricing/ledger.
3. Gap cần thiết kế trước: form cũ chỉ old Coupon fields; backend chưa có Admin draft-pricing preview hoặc safe publish API. Nếu Phase2A cần những chức năng này, nêu contract/security/migration plan để duyệt; không giả preview đang có, không bypass published/gate guard hoặc tính discount frontend.
4. Sau khi được giao phạm vi, Claude triển khai trong các module hiện tại; additive migration chỉ khi thật sự cần, giữ20 lịch sử. Test quyền password Admin, customer/anon/OAuth denial, private-owner leaks, state/scope persistence và regression pricing/ledger/default-off gate.
5. Claude dừng ghi và bàn giao PHASE-02A-REPORT.md, diff/snapshot/commands/risks. Codex review độc lập và lập PHASE-02A-REVIEW.md; findings trả Claude sửa, rồi re-review phần liên quan.
6. Chủ dự án quyết định checkpoint/next phase riêng. APPROVED review không đồng nghĩa được push/merge/deploy hoặc enable production.

## 14. Checkpoint đang chờ duyệt

[CHECKPOINT.md](CHECKPOINT.md) ghi 48 file Phase0–1D +5 tài liệu bàn giao = **53 paths đề xuất**, 13 modified/40 untracked, index hiện trống. Bốn migration lịch sử vốn tracked không cần add lại nhưng vẫn phải có trong commit tree. Không .env/dump/customer rows/test artifacts nhạy cảm trong whitelist đã kiểm.

Commit message đề xuất: `feat(promotion): complete v2 backend foundation through phase 1d`.

Chưa stage/commit; chủ dự án kiểm tra và duyệt danh sách trước. Handover này không kích hoạt Phase2 hoặc bất kỳ hành động production/Git publish nào.

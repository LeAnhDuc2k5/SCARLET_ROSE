# SCARLET ROSE — Claude Code Onboarding & Phase 1D Technical Review

Ngày: 14/12/2026, Asia/Saigon. Tác giả: Claude Code (Lead Developer). Branch `feature/promotion-v2`, HEAD `112482d4db486e0bad49809b5052a9b4eec62d5a`. Working tree: 13 tracked modified + untracked Phase 0–1D/bàn giao, khớp mô tả [CHECKPOINT](CHECKPOINT.md); chưa stage/commit.

**Phạm vi lượt này:** chỉ đọc tài liệu/source/migration/tests, viết báo cáo này. **Không** sửa application source, tests, package, migration; **không** chạy build/test (tránh ghi `.verification/.next/.refactor` trùng phiên Codex); không đọc `.env*`; không chạm production, gate, Git. File duy nhất được tạo: tài liệu này.

> Báo cáo này **không** phải independent review chính thức thay Codex, và không đổi trạng thái APPROVED của Phase 0–1D. Kết quả test trích dẫn là số liệu Codex ghi ngày 12/12/2026, **chưa rerun** trong lượt này (UNVERIFIED-by-Claude).

---

## 1. Tài liệu đã đọc và đối chiếu

| Tài liệu | Ghi chú đối chiếu với source |
| --- | --- |
| CLAUDE.md, AGENTS.md, AI-DEVELOPMENT-RULES.md | Vai trò, single-writer, cấm migration lịch sử/production/Git; hai báo cáo mỗi phase |
| HANDOVER.md, CHECKPOINT.md | Map objects/RPC khớp migration thực; 20 file migration có đủ trong `supabase/migrations` |
| PHASE-00-AUDIT, 01A, 01B, 01C, 01D | Đọc executive/contract/risk; đối chiếu trực tiếp SQL 1B/1C/1D và services TS |

Không phát hiện mâu thuẫn giữa báo cáo 1D và SQL 1D ở các contract chính (signatures, ACL, gate, lock order, snapshot). Các điểm báo cáo **không nêu rõ** được ghi ở §4.

## 2. Kiến trúc đã hiểu

### 2.1 Cấu trúc và stack
Next.js 15 App Router + React 19 + TypeScript; Supabase (Auth/Postgres/RLS/RPC/Storage) qua `@supabase/ssr` browser/server client; không ORM. Code theo feature module `app/features/<domain>/{service.ts, use-*.ts, *.tsx, types.ts}`: service gọi PostgREST/RPC, hook giữ state, component thuần render. CSS: `app/globals.css` (token `--sr-*`, font Be Vietnam Pro / Cormorant Garamond) và `app/features/admin/admin.css` (Admin workspace navy `#10213f`, nền `#f4f6f9`, card/table/status-pill).

### 2.2 Admin, Authentication, Authorization
- Host routing trong `middleware.ts` + `app/lib/admin-routing.ts`: `admin.scarletrose.vn` rewrite `/`→`/admin`; storefront chặn `/admin` (trừ localhost). Cookie tách theo portal (`auth-cookies.ts`), Admin no-store/noindex.
- `app/admin/page.tsx` (SSR, force-dynamic) → `adminIdentity()` gọi `auth.getUser()` + RPC `admin_access()` → `store_private.is_password_admin()` (role admin + `app_metadata.admin_auth_mode=password_only` + live `auth.sessions` + AMR `password`). Client `useAdmin` kiểm lại khi auth đổi.
- Mọi policy `admin_%` và Admin RPC được bọc `is_password_admin` (migration `20261210070248`). Admin không mua hàng (checkout/pricing chặn role admin).
- Admin SPA một trang, tab state (`admin-page.tsx`): dashboard, products, inventory, orders, customers, community, history, cms, commerce. Ưu đãi hiện nằm trong tab "Vận chuyển & ưu đãi" (`commerce-admin.tsx`) chung với shipping + policy.

### 2.3 Catalog / variants
`products` (int4, category 'Nữ', `subcategory_slug`→`women_categories`), `product_variants` (int8, unique product/size/color, stock, price/sale override nullable). Giá hiệu lực duy nhất: `store_private.pricing_effective_price_at` (V2) / wrapper `variant_effective_price` (V1, `now()`).

### 2.4 Cart & checkout
Cart (`use-cart.ts`) chỉ giữ `{id,size,color,qty}`; guest ở localStorage, user ở `customer_state`. `use-checkout.ts`: quote qua `quote_checkout(p_lines,p_coupon)`, parse bằng `pricing-contract.ts` (kiểm tính nhất quán, không tính giá), place qua `place_order_v09` (V1) hoặc `place_order_v2` (+`p_quote_revision`). Request UUID giữ trong memory, giữ lại khi lỗi transport.

### 2.5 Promotion V1/V2
- **V1 (rules_version=1):** coupon cũ + community 5% (verified email, consent, single-use). Tính bởi `checkout_amounts` (floor percent). Không đổi.
- **V2 (rules_version=2):** 13 cột cấu hình (lifecycle draft/published/archived, visibility/owner UID, scope ALL/CATEGORY/PRODUCT/VARIANT + 3 bảng target FK, sale, min spend/quantity, quota/per-customer/budget, first-order, shipping-voucher flag). Insert mới mặc định V2 draft. `protect_coupon_rules` cấm đổi version/tạo legacy.

### 2.6 Pricing Engine (1D)
`pricing_quote_at(lines, code, at, order)` là authority duy nhất: auth/POST/không admin → owner → version → gate → kind → verified → published → validator `pricing_validate_at` → giá dòng → discount (percent half-up / fixed, cap eligible & max) → NO_BENEFIT → shipping (ngưỡng trên subtotal trước voucher) → quota/budget từ ledger → rules_revision + pricing_revision (bind UID, rule, owner, allocations, stock/price facts, shipping, window_end) → allocation largest remainder. `pricing_quote` dispatch V1/V2; `pricing_place_order` lock → re-quote tại `clock_timestamp()` → so revision/total → insert header/items → `pricing_reserve` (re-quote cùng instant, so order/items, ghi snapshot) → trừ stock → claim.

### 2.7 Redemption Ledger (1C)
`store_private.coupon_redemptions` (UNIQUE order, UNIQUE user+request, RESERVED→CONFIRMED→RELEASED, snapshot immutable, no delete/truncate) và `order_request_claims` (payload fingerprint + `pricing_revision`). Usage/budget = RESERVED+CONFIRMED. Sync qua trigger `ledger_order_sync` khi Admin confirm/cancel. `ledger_coupon_limits_guard` chặn hạ limit dưới usage. `ledger_reserve` trusted-amount đã bị đóng (`PRICED_RESERVATION_REQUIRED`).

### 2.8 Lock protocol
UID advisory → request advisory → activation FOR SHARE → coupon FOR UPDATE → category targets FOR SHARE → products/variants FOR UPDATE (id tăng) → settings FOR SHARE → order → redemption. READ COMMITTED bắt buộc (khác → 25000).

### 2.9 Activation Gate
`store_private.promotion_activation` singleton, default false, RLS on, revoke mọi role. `pricing_publish_guard` (BEFORE INSERT/UPDATE OF lifecycle) chỉ cho published khi `session_user` = owner function và role none, và gate on. Không client/GUC/RPC bật được.

### 2.10 Migrations & tests
20 migration: 11 DDL reconstruction + 4 tracked gốc + 5 Promotion (1A×2, 1B, 1C, 1D). 1D/1B patch function bằng needle `replace()` trên `prosrc` có kiểm needle. Test: unit (node:test, 6 file), native PG (`embedded-postgres`, nhiều connection) cho foundation/rules/redemption/pricing/admin/community/variants/admin-auth, Playwright fixture (`playwright.fixture.config.ts`, không backend thật). `npm run test:e2e` là cấu hình live — không dùng.

### 2.11 Design system
Storefront: ivory/stone/navy `#061737`, scarlet `#962637`, gold `#a68452`, serif editorial, radius nhỏ. Admin: sidebar gradient navy, card trắng radius 10–11px, bảng header `#f9fafc`, `status-pill` (`.live` xanh), button primary navy, form label grid, `product-editor` 2 cột (main + aside 300px). Phase 2 tái dùng đúng các primitive này.

## 3. Independent review Phase 1D — kết luận tổng quát

Đánh giá trên đọc code (không rerun test):

| Hạng mục | Nhận xét |
| --- | --- |
| Sai lệch giá | Không thấy đường client ảnh hưởng tiền: engine chỉ đọc id/size/color/qty; giá/discount/total từ DB; `pricing_reserve` re-quote và so `jsonb` toàn quote + header + từng item. Allocation dùng `div/mod` numeric chính xác, tổng = discount. **Đạt.** |
| Quota/budget concurrency | Đếm ledger sau `coupon FOR UPDATE` + UID advisory trong cùng transaction; per-customer dưới UID lock. Budget không partial. **Đạt** (theo thiết kế; bằng chứng overlap do Codex ghi). |
| Idempotency | Retry trước gate/expiry check, so fingerprint + `pricing_revision`; V1 retry trên đơn V2 bị chặn (`QUOTE_REVISION_REQUIRED`). **Đạt**; giới hạn client key in-memory (F9). |
| RLS/RPC permissions | ACL loop revoke `pricing_%`, chỉ `pricing_quote`/`pricing_place_order`/`place_order_v2` cho authenticated; `search_path=''`. Coupons không có grant DELETE. **Đạt.** |
| Activation Gate bypass | Không tìm thấy bypass gate từ client/Admin REST. Insert/update `lifecycle=published` từ Admin bị guard. **Đạt**, nhưng xem F1 về sửa coupon đã published. |
| Legacy compatibility | V1 path giữ `guard_checkout_voucher` + `validate_coupon` + `checkout_amounts`; wrapper V1 giữ signature/ACL. **Đạt** (theo đọc code). |
| Transaction locking | Thứ tự nhất quán; stock trừ **sau** reserve nên re-quote trong reserve thấy cùng stock facts — đúng ý đồ. Rủi ro deadlock với writer CMS/category nhiều dòng tương lai: DEFERRED như 1D đã ghi. |
| Khả năng tích hợp Admin | **Chưa sẵn sàng cho publish/preview/report** từ app — cần backend mới (F2–F4). Draft CRUD + targets làm được bằng RLS hiện có. |

## 4. Các vấn đề phát hiện

Phân loại: *Confirmed* = đã đối chiếu code; *Risk* = rủi ro thiết kế/vận hành; *Decision* = cần chủ dự án quyết. Không có Critical/High mới.

| ID | Mức | Loại | Vị trí | Mô tả & tác động | Khuyến nghị |
| --- | --- | --- | --- | --- | --- |
| F1 | Medium | Confirmed / Decision | `20261212164455…pricing.sql:40`; policy `admin_coupon_update` | `pricing_publish_guard` chỉ chạy khi cột `lifecycle` đổi. Password Admin vẫn UPDATE được `kind/amount/max_discount/scope/limits/dates` và target của coupon **đã published** qua REST (form cũ hoặc gọi trực tiếp). Publish cần trusted maintenance nhưng đổi điều khoản đang chạy (vd 10%→100%) chỉ cần một Admin session; không audit trail. Snapshot lịch sử vẫn an toàn; quote mở sẽ QUOTE_CHANGED. | Chủ dự án chọn chính sách (bất biến sau publish + clone version mới, hoặc cho sửa giới hạn có audit). Phase 2 UI không cho sửa điều khoản published cho tới khi có quyết định; nếu siết ở DB cần migration được duyệt. |
| F2 | Medium | Confirmed (blocker Phase 2 publish) | `pricing.sql:29-30` | Guard yêu cầu `session_user` = owner function. Mọi RPC từ app chạy dưới session `authenticator` → **không thể** làm nút Publish trong Admin nếu không sửa guard. Đúng ý đồ 1D nhưng là gap kiến trúc. | Phase 2C: thiết kế `admin_publish_promotion` (definer, `is_password_admin`, checklist, gate on, audit) + thay guard — migration + security review riêng. |
| F3 | Medium | Confirmed (blocker preview) | `pricing.sql:101,105,109` | Engine từ chối Admin, draft và gate off → Admin **không preview** được draft. | Phase 2B: hàm preview private tái dùng engine (không ledger/order, không trả owner), chỉ password Admin; cần duyệt vì chạm bề mặt pricing. Không tính discount ở frontend. |
| F4 | Medium | Confirmed (blocker report) | 1C ledger ACL | Admin không đọc được ledger/gate (revoke all). Không có số lượt/budget đã dùng, không hiển thị gate status. | Phase 2B: RPC read-only aggregate theo coupon (count/sum theo state), redaction, `is_password_admin`, GET bị từ chối/no-store. |
| F5 | Medium | Risk (UX/availability) | `pricing.sql:112,135,166-168`; `use-checkout.ts` | `pricing_revision` bind **số stock chính xác** và cửa sổ 5 phút. Mỗi đơn khác mua cùng variant, hoặc qua mốc 5 phút, làm mọi quote đang mở trả `QUOTE_CHANGED`. Trong chiến dịch đông khách (lúc voucher được dùng nhiều nhất) tỉ lệ từ chối có thể cao; client không hiển thị `expires_at` và không auto-refresh. Không phải lỗi bảo mật/tiền. | Đề xuất (cần duyệt vì đổi contract revision): bind "đủ hàng cho qty" thay vì stock count; Phase 3 UX tự re-quote + hiển thị thay đổi. Theo dõi tỉ lệ QUOTE_CHANGED khi staging. |
| F6 | Low | Confirmed (privacy) | `pricing.sql:102-109`; `pricing-contract.ts:59`; test CHECKOUT-20 | Khách đăng nhập phân biệt được mã không tồn tại (thông báo legacy chung) với mã **public V2 draft/chưa mở/chưa bắt đầu/hết hạn** (`V2_DISABLED`, `NOT_PUBLISHED`, `NOT_STARTED`, `EXPIRED`). Form Admin cũ đang tạo mọi mã mới là V2 draft → mã chiến dịch chuẩn bị trước có thể bị dò trước ngày mở. Không có rate limit. Private code đúng là được che. | Quyết định chủ dự án: map trạng thái tiền-phát-hành (draft/gate off/not started) về `INVALID_CODE` cho khách. Đổi expected test cần phê duyệt theo §6 quy tắc. Bổ sung rate limit ở tầng infra khi rollout. |
| F7 | Low | Confirmed (UX vận hành) | `commerce-admin.tsx:78`; `use-commerce-admin.ts` | Form cũ tạo mã mới = V2 draft nhưng bảng hiện "Bật" → Admin tưởng mã đã dùng được. Bảng không phân biệt V1/V2/lifecycle. | Phase 2A: badge version + lifecycle, cảnh báo "chưa khả dụng cho khách". |
| F8 | Low | Confirmed | `use-commerce-admin.ts:44` | `datetime-local` → `new Date()` theo timezone trình duyệt; contract `PROMOTION_ADMIN_TIME_ZONE='Asia/Ho_Chi_Minh'` chưa được dùng. Admin ở timezone khác cấu hình sai giờ. | Phase 2A: chuyển đổi tường minh UTC+7 (không DST) cả chiều đọc/ghi, hiển thị nhãn "Giờ Việt Nam". |
| F9 | Low | Risk (đã DEFERRED 1D) | `use-checkout.ts:22,72` | Request key chỉ trong memory và reset khi cart/coupon đổi. Mất response → khách sửa rồi hoàn tác giỏ → key mới → có thể tạo đơn trùng. | Phase 3: lưu key gắn payload hash (sessionStorage) + màn hình "kiểm tra đơn vừa đặt". |
| F10 | Info | Confirmed | `pricing.sql:220-228`; `pricing-contract.ts` | `PRICING_SNAPSHOT_MISMATCH` (invariant nội bộ) không có trong map → `CHECKOUT_UNAVAILABLE`, `refreshQuote=false`, giữ key → retry lặp lỗi. Không ảnh hưởng tiền. | Cân nhắc cho reason này refresh quote; không cấp thiết. |
| F11 | Info | Confirmed (gap Phase 2) | `profiles` không có email; `auth.users` không exposed | Admin không có cách tra UID khách theo email để gán owner voucher private. | Phase 2B: RPC lookup tối thiểu (verified email → UID ẩn danh hóa) hoặc chọn từ danh sách profile; cần duyệt privacy. |
| F12 | Info | Risk (rollout) | 1B/1D `replace(prosrc, needle…)` | Patch function theo chuỗi; DB production drift có thể khiến patch fail (fail-closed, tốt) hoặc khớp needle ở chỗ ngoài ý muốn (`replace(body,'now()','p_at')` thay mọi `now()`). | Giữ preflight so `prosrc` production với baseline trước rollout (đã có trong kế hoạch 1D §19). |

Không thấy dấu hiệu: client ghi đè giá/discount, reserve số tiền tùy ý, đọc ledger, bật gate, hoặc vượt quota/budget qua race (theo code path đã đọc).

## 5. Kế hoạch Phase 2 — Admin Promotion Management

### 5.1 Chia giai đoạn đề xuất

| Phase | Nội dung | Backend | Cần duyệt |
| --- | --- | --- | --- |
| **2A** | Workspace quản lý ưu đãi V2 **draft**: danh sách, tạo/sửa draft, targets, archive, hiển thị legacy V1 read/edit như cũ | **Không migration** — dùng RLS hiện có trên `coupons` + 3 bảng target | Phạm vi 2A |
| 2B | Read-only backend cho Admin: trạng thái gate, usage/budget aggregate, preview draft qua engine, lookup owner | Migration additive (RPC definer + `is_password_admin`) | Contract + security review |
| 2C | Publish/unpublish workflow + chính sách sửa coupon đang chạy (F1/F2) | Migration đổi guard | Business decision + security review |

### 5.2 Phạm vi Phase 2A (đề xuất)

**Trong phạm vi**
1. Mục điều hướng mới "Khuyến mãi" tách khỏi "Vận chuyển & ưu đãi" (shipping + policy giữ nguyên chỗ cũ).
2. Danh sách: mã, phiên bản (V1 cũ / V2), lifecycle (Nháp / Đã phát hành / Lưu trữ), loại & mức giảm, phạm vi tóm tắt, lịch (giờ VN), giới hạn đã cấu hình, active. Bộ lọc version/lifecycle/visibility, tìm theo mã; bảng trên desktop, card trên mobile.
3. Editor V2 draft (layout như `product-editor`): Thông tin cơ bản · Mức giảm (percent/fixed, trần) · Phạm vi (ALL/CATEGORY/PRODUCT/VARIANT + picker targets) · Điều kiện (min spend, min quantity, hàng sale, first-order) · Giới hạn (tổng lượt, lượt/khách, ngân sách) · Lịch chạy (Asia/Ho_Chi_Minh). Aside: trạng thái, checklist cấu hình, ghi chú "Phát hành chưa khả dụng ở phase này".
4. Visibility chỉ **public** trong 2A (private cần lookup owner — 2B). Free shipping/stacking ẩn.
5. Archive draft/published (kill switch hợp lệ: guard cho phép rời published). Không xóa.
6. Coupon **published**: chỉ xem, không sửa điều khoản (chờ quyết định F1). Legacy V1: giữ hành vi form cũ.
7. Validation form chỉ phản chiếu CHECK constraint (khoảng giá trị, bắt buộc), **không** tính discount; lỗi DB map sang thông báo tiếng Việt, không lộ raw error.
8. Ghi target: replace theo scope trong một thao tác có thứ tự; xử lý lỗi một phần rõ ràng (PostgREST không có transaction nhiều request — nếu cần atomic, đề xuất RPC ở 2B).

**Ngoài phạm vi 2A:** publish, gate, preview giá, report ledger, private owner, shipping voucher, stacking, automatic promotion, customer voucher UX, sửa F5/F6/F9, mọi migration.

### 5.3 File dự kiến sửa/tạo (2A)

| File | Thay đổi |
| --- | --- |
| `app/features/admin/admin-page.tsx` | Thêm nav "Khuyến mãi", render workspace mới |
| `app/features/admin/admin.css` | Style list/editor/badge/target picker, responsive |
| `app/features/commerce/commerce-admin.tsx` | Bỏ bảng mã V2 khỏi tab shipping; giữ shipping/policy (và V1 nếu chủ dự án muốn giữ chỗ cũ) |
| `app/features/commerce/service.ts` | `listPromotions` (cột tường minh), `saveV2Draft`, `archivePromotion`, CRUD target |
| `app/features/commerce/types.ts` | Kiểu `PromotionRow`, `PromotionTargets` |
| `app/features/commerce/voucher-rules.ts` | Tái dùng `VoucherRules`, có thể thêm helper timezone |
| mới `app/features/commerce/promotion-admin.tsx` | List + filters |
| mới `app/features/commerce/promotion-editor.tsx`, `promotion-targets.tsx` | Editor + picker |
| mới `app/features/commerce/use-promotion-admin.ts` | State/load/save |
| mới `app/features/commerce/promotion-form.ts` | Parse/validate FormData, status/badge derivation, đổi giờ VN |
| `tests/unit/promotion-admin.test.cjs` (mới), `package.json` (thêm vào `test:unit`) | Form parsing, timezone, badge, không có công thức discount |
| mới `tests/promotion-admin-database.cjs` + script `test:promotion-admin-db` | Native PG: password Admin tạo/sửa draft & target; OAuth Admin/customer/anon bị chặn; không publish được; archive; targets sai scope bị RLS chặn; regression gate OFF |
| `tests/support/start-fixture-server.cjs`, mới `tests/promotion-admin.spec.ts` | Fixture endpoints coupons/targets; E2E desktop/mobile |
| mới `docs/promotion-v2/PHASE-02A-REPORT.md` | Báo cáo triển khai |

Không sửa: migration, pricing/ledger SQL, checkout/customer UI, middleware/auth/SEO/CI.

### 5.4 Acceptance 2A
- Password Admin tạo/sửa V2 draft đầy đủ trường + targets; dữ liệu round-trip đúng (giờ VN).
- Không đường UI nào set `lifecycle='published'`, gate hoặc `rules_version`.
- Coupon published hiển thị read-only; archive hoạt động; V1/community không đổi hành vi.
- Customer/OAuth Admin/anon bị từ chối ghi (DB test).
- Regression: unit, pricing-db, redemption-db, voucher-rules-db, promotion-db, admin/admin-auth/community/variants-db, fixture E2E (6 spec + spec mới), typecheck, check:unused, lint (không warning mới), build fake config.
- Không lộ raw DB error, không log mã.

### 5.5 Quy trình
Xác nhận quyền ghi + snapshot → (chờ duyệt CHECKPOINT nếu chủ dự án muốn commit nền trước) → triển khai 2A → chạy checks → PHASE-02A-REPORT.md → dừng ghi, bàn giao Codex → PHASE-02A-REVIEW.md.

## 6. Câu hỏi cho chủ dự án

1. Duyệt phạm vi 2A ở §5.2 (UI-only, không migration, chỉ public draft)?
2. Chính sách F1: coupon đã phát hành có được sửa điều khoản không, hay phải tạo phiên bản mới?
3. F6: có che trạng thái draft/chưa mở thành "mã không hợp lệ" cho khách không?
4. F5: có chấp nhận đổi revision sang "đủ hàng" thay vì số tồn kho chính xác (phase riêng)?
5. Checkpoint 53 paths: commit trước khi bắt đầu 2A hay tiếp tục trên working tree chưa commit?

**STOP.** Hoàn thành onboarding/review. Không sửa application source, không migration, không gate, không production, không commit/push/deploy.

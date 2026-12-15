# SCARLET ROSE — Promotion System V2
## Phase 1C: Redemption Ledger & Order Integrity

Ngày: 11/12/2026 (Asia/Saigon). Branch: `feature/promotion-v2`; HEAD lúc bắt đầu: `112482d`. Phạm vi: local PostgreSQL độc lập, dữ liệu tổng hợp. **Không thay đổi production; không commit, push, merge hoặc deploy.**

## 1. Executive Summary

**PASS trong phạm vi nền tảng ledger:** bổ sung một nguồn dữ liệu sử dụng voucher V2, kiểm soát quota/ngân sách atomic, snapshot bất biến, idempotency có ràng buộc payload, khóa theo UID cho tất cả đơn và tích hợp trạng thái COD hiện hữu. Native PostgreSQL 17.12 chạy 30/30 LEDGER cases bằng nhiều kết nối độc lập; không dùng mock SQL để kết luận về tranh chấp.

**DEFERRED Phase 1D:** tính mức giảm V2 có thẩm quyền, phân bổ giảm giá theo dòng hàng và tích hợp reserve vào nhánh đặt hàng V2 thực tế. V2 vẫn không thể publish hoặc dùng qua public checkout. Không có pricing formula production thứ hai, public test RPC, free shipping, stacking hoặc UI mới.

Regression đạt: 41 unit, 70 E2E desktop/mobile, 26 RULE trên cả nền 18 migration và schema 19 migration, 13 audit scenarios sau Phase 1C, các DB suites, typecheck, unused check, build. Lint giữ 23 cảnh báo cũ, 0 lỗi. NPM audit: 0 vulnerability. Supabase CLI **BLOCKED** bởi Windows Application Control; sử dụng phương án native local/tạo tên migration thủ công đã được cho phép, không thay đổi bảo vệ Windows.

Đối chiếu SHA-256 217 file có sẵn lúc bắt đầu: chỉ `package.json` và harness RULE thay đổi trong phase này; không mất file. **18 migration trước và 3 báo cáo trước giữ nguyên byte**. Các thay đổi đang có từ phase trước được giữ nguyên.

## 2. Existing Transaction Architecture

Đã đối chiếu báo cáo Phase 0/1A/1B và các định nghĩa thực trong source: `coupons`, ba bảng scope, `orders`, `order_items`, `community_subscribers`, validator/ownership/checkout guard, giá biến thể, tạo đơn, trạng thái Admin và cơ chế hoàn kho.

- RPC public là wrapper invoker gọi helper `store_private` được cấp quyền thích hợp. Một lần gọi RPC SQL chạy trong cùng transaction; exception làm rollback toàn bộ header, items, tồn kho và tác dụng trigger.
- `store_private.variant_effective_price(public.products,public.product_variants)` và `checkout_amounts(jsonb,text)` tiếp tục là nguồn giá/quote hiện tại. Giá client không được sử dụng để tính tiền; `p_expected_total` chỉ là điều kiện chống chấp nhận tổng đã thay đổi.
- `place_order_v09`: trước đây khóa request rồi inventory, quote, tạo header và items, trừ kho. Community trigger kiểm tra mã riêng tư và ghi lần dùng trong transaction. Sau Phase 1C thêm UID/coupon lock và payload claim; công thức giá giữ nguyên.
- Trạng thái thực: `pending → confirmed → packing → shipping → completed`; hủy được từ `pending`, `confirmed`, `packing`. `set_order_status` hoàn kho khi hủy. `update_cod_order` chỉ đánh dấu thu COD khi completed. Không thêm trạng thái trả hàng.
- Khách chỉ đọc đơn của mình; cập nhật trạng thái/thu COD đi qua helper kiểm tra Admin password-only. Không mở ghi trực tiếp ledger hoặc đơn cho khách.
- Coupon V1 tiếp tục dùng logic cũ; community 5% vẫn ghi `redeemed_order_id` và không tự hoàn lượt khi hủy. Không backfill lịch sử thiếu rule snapshot vào ledger V2.

Không đọc credentials, dữ liệu khách hàng hoặc schema production trong Phase 1C. Những nhận định ở đây áp dụng cho source và schema replay local; deployment thực tế **UNVERIFIED**.

## 3. Redemption Ledger Schema

Migration mới: `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql`.

### Ledger chính thức: `store_private.coupon_redemptions`

| Cột | Kiểu / hợp đồng |
| --- | --- |
| `id` | UUID PK, `gen_random_uuid()` |
| `coupon_code` | text, FK `public.coupons(code)`, RESTRICT update/delete |
| `user_id` | UUID, FK `auth.users(id)`, RESTRICT delete |
| `order_id` | UUID, FK `public.orders(id)`, RESTRICT delete, UNIQUE |
| `request_id` | UUID; UNIQUE cùng user_id |
| `request_fingerprint` | text, SHA-256 64 hex |
| `rules_version` | smallint, bằng 2 |
| `rules_revision` | text, SHA-256 cấu hình rules/targets |
| `state` | text: RESERVED / CONFIRMED / RELEASED |
| `discount_amount` | bigint, không âm và không vượt eligible_subtotal |
| `eligible_subtotal` | bigint không âm |
| `currency` | text, VND |
| `rule_snapshot` | JSONB object, bắt buộc các trường nhận diện/tiền/lines/revision/thời điểm |
| `created_at`, `reserved_at` | timestamptz, không null |
| `confirmed_at`, `released_at` | timestamptz tùy trạng thái |
| `release_reason` | text; release hợp lệ là cancelled_before_shipping |

UNIQUE(order_id) mạnh hơn UNIQUE(order_id,coupon_code), đảm bảo một voucher tiền hàng cho mỗi đơn. Không bảng counter hoặc event history riêng: một row giữ snapshot gốc, hai thời điểm confirm/release; trigger chỉ cho phép chuyển trạng thái hợp lệ. Không DELETE/TRUNCATE hoặc cascade xóa lịch sử.

### Claim idempotency: `store_private.order_request_claims`

`user_id uuid` FK Auth RESTRICT; `request_id uuid`; `order_id uuid` FK orders RESTRICT + UNIQUE; `fingerprint text` SHA-256; `provenance text` (`new_request` / `verified_historical_retry`); `created_at timestamptz`. PK(user_id,request_id). Đây là ràng buộc payload của request cho mọi đơn, không phải ledger sử dụng hoặc counter thứ hai. Trigger xác nhận claim khớp đơn và cấm UPDATE/DELETE/TRUNCATE.

### Constraints và indexes thực tế

21 constraints mới (tên do PostgreSQL sinh được xác nhận trong catalog):

- Ledger: `coupon_redemptions_pkey`, `coupon_redemptions_coupon_code_fkey`, `coupon_redemptions_user_id_fkey`, `coupon_redemptions_order_id_fkey`, `coupon_redemptions_order_id_key`, `coupon_redemptions_user_id_request_id_key`, `coupon_redemptions_request_fingerprint_check`, `coupon_redemptions_rules_version_check`, `coupon_redemptions_rules_revision_check`, `coupon_redemptions_state_check`, `coupon_redemptions_discount_amount_check`, `coupon_redemptions_check` (eligible amount bounds), `coupon_redemptions_currency_check`, `coupon_redemptions_rule_snapshot_check`, `redemption_timestamps`.
- Claims: `order_request_claims_pkey`, `order_request_claims_user_id_fkey`, `order_request_claims_order_id_fkey`, `order_request_claims_order_id_key`, `order_request_claims_fingerprint_check`, `order_request_claims_provenance_check`.

6 indexes: `coupon_redemptions_pkey`, `coupon_redemptions_order_id_key`, `coupon_redemptions_user_id_request_id_key`, `redemptions_active_usage`, `order_request_claims_pkey`, `order_request_claims_order_id_key`. Partial index `redemptions_active_usage(coupon_code,user_id) INCLUDE(discount_amount)` chỉ chứa RESERVED/CONFIRMED, phục vụ tổng lượt, lượt theo UID, ngân sách. Unique indexes phục vụ lookup order và retry. Chưa thêm index sản phẩm hoặc customer trùng cấu trúc hiện tại.

## 4. State Transition Rules

| Sự kiện | Order status thực | Ledger |
| --- | --- | --- |
| Reserve nội bộ | pending, header/items đã có trong cùng transaction | chưa có → RESERVED |
| Admin xác nhận COD | pending → confirmed | RESERVED → CONFIRMED |
| Hủy trước giao | pending/confirmed/packing → cancelled | RESERVED/CONFIRMED → RELEASED |
| Đang giao / hoàn thành | shipping/completed | không tự release |
| Disable/expire coupon sau reserve | không tự hủy đơn | không thay ledger |

Reserve/confirm/release lặp lại trả ID cũ và không ghi tiền/lượt/timestamp lần nữa nếu cùng giao dịch/trạng thái hợp lệ. RPC Admin vẫn giữ kiểm tra chuyển trạng thái cũ: gọi lại `set_order_status(...,'confirmed')` khi đã confirmed bị từ chối như trước; tính idempotent ở đây là primitive ledger, không thay đổi semantics RPC Admin.

Confirm hiện chỉ cho COD với trạng thái confirmed; backend tin cậy tương lai có thể thêm contract payment-success sau khi review. Không public payment event hay customer-confirm RPC. Release reason cố định phản ánh đường hủy hiện có. Không có cron/TTL, partial return hoặc hoàn lượt sau giao.

Timestamps dùng `clock_timestamp()` tại thao tác sau khi lấy khóa; tránh transaction bắt đầu sớm ghi released_at trước confirmed_at của transaction khác. CHECK ràng buộc đầy đủ trạng thái, non-null timestamps cần thiết và thứ tự thời gian.

## 5. Quota Enforcement

`ledger_reserve` giữ exclusive row lock trên coupon trước khi đọc lại cấu hình, kiểm tra và INSERT ledger. Truy vấn đếm/sum nằm trong cùng transaction. RESERVED + CONFIRMED chiếm lượt; RELEASED không chiếm. NULL là không đặt giới hạn. `total_usage_limit` và `per_customer_usage_limit` áp dụng trên ledger, không nhận count từ client.

Hai khách tranh lượt cuối hoặc cùng UID tranh giới hạn: connection thứ hai thật sự chờ khóa và chỉ đọc/đếm sau khi connection thứ nhất commit. Test quan sát `pg_stat_activity.wait_event_type='Lock'` để chứng minh có overlap, không chỉ Promise chạy tuần tự.

`ledger_coupon_limits_guard` kiểm tra chỉnh quota/budget dưới active usage trong chính UPDATE coupon đã giữ row lock. Guard chỉ đọc ledger, không khóa UID theo chiều ngược. Sửa target scope cũng serialize trên coupon. Sửa cấu hình không sửa snapshot cũ.

**Isolation contract:** các đường tạo/cập nhật đơn và primitive mới yêu cầu READ COMMITTED; REPEATABLE READ/SERIALIZABLE bị từ chối với SQLSTATE 25000. Không giả định row lock tự sửa snapshot cũ ở isolation cao hơn. Default transaction RPC hiện tại phù hợp, nhưng deployment cần xác nhận cấu hình thực tế.

## 6. Budget Accounting

Ngân sách đang chiếm = SUM(discount_amount) của RESERVED/CONFIRMED. Dùng numeric cho SUM, bigint cho số tiền lưu từng giao dịch. Chỉ reserve nếu toàn bộ mức giảm thực tế còn vừa ngân sách; không tự giảm một phần cho vừa. Confirm không tăng ngân sách lần hai; release trả đúng phần tiền đã lưu, không tính từ coupon hiện tại.

Amount chưa được tính bằng engine V2 trong phase này: primitive chỉ nhận mức giảm từ backend nội bộ, kiểm tra với order.discount, eligible subtotal do DB validator trả và tổng eligible order lines. Không caller Data API nào được truyền amount vào primitive. Hoàn thiện công thức mức giảm và line allocation thuộc Phase 1D.

## 7. Idempotency

Tái sử dụng request UUID và advisory request lock hiện có, thêm khóa UID trước đó. Hash canonical gồm recipient/address được trim như dữ liệu lưu, phone/note, lines gộp theo product/size/color và sắp xếp ổn định, coupon chuẩn hóa, expected total. Không dùng giá giả trong cart client.

- Cùng UID/request/payload → trả đúng order cũ, kể cả response trước bị mất.
- Cùng key nhưng payload khác → `IDEMPOTENCY_PAYLOAD_MISMATCH`.
- Unique(order_id) và unique(user_id,request_id) ngăn duplicate ledger; fingerprint ledger gắn order payload với amount/eligible subtotal nội bộ.
- Claim mới được INSERT cuối transaction thực tạo đơn; lỗi claim, item, stock hoặc ledger đều rollback toàn bộ.
- Không mass backfill. Với retry đơn trước migration chưa có claim, chỉ bind `verified_historical_retry` nếu payload có thể đối chiếu chính xác header/items đã lưu. Không sửa header, item hoặc tạo ledger cho đơn cũ. Thiếu variant/dữ liệu để đối chiếu thì fail closed, cần hỗ trợ thủ công.

Hash dùng `sha256(bytea)` có sẵn trong PostgreSQL 17, không thêm extension. Hash không thay thế xác thực hoặc authorization.

## 8. First-order Protection

Khóa advisory transaction theo authenticated UID, namespace `scarlet-order-customer-v1:`. Cả đơn không voucher, legacy voucher, fixture reserve V2 và Admin chuyển trạng thái đều tuân thủ. Sau khóa, first-order bị từ chối nếu có bất kỳ đơn khác của UID chưa cancelled, bao gồm pending và completed.

Native tests đạt: cùng UID nhiều request; hai mã first-order khác nhau; đơn thường giữ khóa trước khiến first-order bị từ chối; first-order giữ khóa trước cho phép một đơn thường theo sau nhưng không có first-order ưu đãi thứ hai; completed bị từ chối; cancel và reserve đồng thời cho phép dùng lại sau khi cancellation commit. Hủy first-order hợp lệ giải phóng ledger và đơn cancelled không còn chặn điều kiện.

Contract này áp dụng cho các đường SQL/RPC hiện có được kiểm tra. Bất kỳ integration/import mới nào tự INSERT order hoặc sửa status phải tuân thủ UID lock; không tuyên bố bảo vệ các writer tương lai chưa tồn tại. Production V2 real-pricing checkout vẫn DEFERRED.

## 9. Lock Ordering and Deadlock Prevention

Thứ tự thống nhất:

1. Customer UID advisory transaction lock.
2. Request advisory lock nếu tạo/retry order.
3. Coupon row FOR UPDATE (không có coupon thì bỏ qua).
4. Inventory: product ID rồi variant ID tăng dần; khóa tất cả variants của các product liên quan, như tạo đơn hiện tại.
5. Order row FOR UPDATE.
6. Redemption row FOR UPDATE.

`set_order_status` và `update_cod_order` lấy UID/coupon/inventory trước order, tránh đường Admin cũ khóa order rồi chờ inventory trái chiều. Trigger sync lấy lại các khóa cùng transaction đã giữ. Quote/preview không lấy reservation lock và không tạo claim.

UPDATE coupon đã khóa coupon và chỉ đọc ledger; trigger scope khóa các mã cũ/mới theo thứ tự, không lấy UID/inventory. Những thao tác cấu hình nhiều row/DDL/import ngoài các RPC có thể vẫn gây lock conflict/deadlock PostgreSQL; Phase này không chứng minh mọi workload Admin tùy ý không deadlock. Không giữ khóa ngoài transaction, không tự retry từng phần transaction. Phase 1D cần retry toàn transaction với cùng request key nếu gặp 40P01/40001/timeout hợp lệ.

Đã kiểm thử khóa thật giữa reserve/reserve, ordinary order/reserve, cancel/reserve và Admin budget edit/reserve hai chiều; READ COMMITTED bắt buộc. Đây là bằng chứng các đường kiểm thử, không là chứng minh hình thức không có deadlock toàn hệ thống.

## 10. Immutable Promotion Snapshot

Snapshot tạo bên trong DB từ coupon đã khóa, targets và eligible order items: coupon code, version/revision, kind/amount/max_discount, active/lifecycle, scope và target IDs, sale compatibility, min spend/quantity, currency, total/per-user/budget limits, first-order, visibility, starts/ends, shipping-voucher flag, evaluated_at, eligible subtotal, actual discount và eligible lines (variant ID dạng text, quantity, unit price, line subtotal).

`rules_revision` SHA-256 của cấu hình và targets tại reserve, không hash từ payload tùy ý của client. Không chứa email, secret, owner_user_id, tên hoặc địa chỉ khách hàng. UID/order được giữ ở cột quan hệ cần thiết cho audit/quota.

`line_allocation.status = DEFERRED_PHASE_1D`; chưa giả lập phân bổ từng đồng vào dòng hàng. Khi phát hành engine, snapshot version/allocation contract cần review trước mở gate. Rule/scope/giá sản phẩm thay đổi sau reserve không được ghi đè lịch sử. Trigger cấm sửa snapshot/amount/identifiers, xóa và truncate; owner/superuser vẫn có khả năng DDL nên đây không phải cơ chế chống DBA độc hại.

Coupon date/ownership được đọc lại sau chờ khóa bằng clock time hiện tại. Validator/giá sale cũ vẫn dùng `now()` để giữ hành vi cũ; coupon vừa bắt đầu trong lúc chờ có thể bị từ chối an toàn vì validator dùng transaction time. Không chấp nhận coupon đã hết hạn trong lúc chờ. Thống nhất evaluation time cho engine V2 là việc Phase 1D.

## 11. Security and Permissions

Hai bảng ở schema riêng, RLS bật, không policy cho client; revoke toàn bộ table privileges từ PUBLIC/anon/authenticated/service_role. Mọi function mới `ledger_%` có `search_path=''` và bị revoke EXECUTE với các role này. Không tạo public wrapper mới. Backend tin cậy là helper definer được bảo vệ sẵn/DB owner, không phải bất kỳ caller sở hữu service key.

`ledger_reserve` kiểm tra order thuộc auth.uid, owner voucher trước trả thông tin trạng thái/quota và kiểm tra lại sau lấy coupon lock; email phải đã xác thực, Admin không dùng ưu đãi khách. Unknown/private-wrong-owner trả lỗi chung. Không xuất ledger/private snapshot qua response, logging hoặc cache. Table SELECT/INSERT/UPDATE/DELETE/TRUNCATE và internal EXECUTE bị từ chối với cả anonymous, authenticated và service_role.

`ledger_coupon_limits_guard` và `ledger_scope_lock` là hai trigger SECURITY DEFINER vì Admin không được đọc private ledger. Function scope kiểm tra password Admin trước lookup đặc quyền (hoặc trusted owner session khi migration/test), không chỉ dựa current_user của definer. Không cấp quyền gọi trigger function trực tiếp. Các primitive còn lại SECURITY INVOKER, chỉ chạy từ trusted transaction path.

Giữ `is_password_admin`, app_metadata do backend quản lý, AMR password và live auth.sessions; không dùng user_metadata để cấp quyền. Helper Admin giữ nguyên guard. Existing EXECUTE ACL của ba helper được CREATE OR REPLACE được giữ; block revoke cuối migration chỉ áp dụng `ledger_%` mới.

## 12. Migration Changes

**Chỉ 6 file thuộc thay đổi Phase 1C:**

| File | Thay đổi |
| --- | --- |
| `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql` | mới; hai bảng private, 17 functions ledger, 11 triggers, constraints/indexes/ACL, thay body 3 helper hiện hữu |
| `tests/redemption-database.cjs` | mới; PG native, clean/upgrade/gates, 30 cases và concurrency/legacy extras, ghi catalog/test artifacts |
| `tests/support/redemption-fixture.sql` | mới; chỉ local test, synthetic trusted prices/orders, không public/granted test RPC |
| `tests/voucher-rules-database.cjs` | giữ baseline Phase 1B đúng 18 migration; thêm `--current-schema` chạy nguyên assertions với toàn 19; không xóa/skip/làm yếu assertions |
| `package.json` | thêm `test:redemption-db`, không thêm dependency hoặc sửa lockfile trong Phase 1C |
| `docs/promotion-v2/PHASE-01C-REPORT.md` | báo cáo này |

17 functions mới (schema `store_private`): `ledger_assert_isolation()`, `ledger_lock_customer(uuid)`, `ledger_lock_coupon(text)`, `ledger_lock_order_inventory(uuid)`, `ledger_hash(jsonb)`, `ledger_request_hash(text,text,text,text,jsonb,text,bigint)`, `ledger_order_hash(uuid)`, `ledger_claim_immutable()`, `ledger_claim_insert_guard()`, `ledger_redemption_guard()`, `ledger_reserve(uuid,text,bigint,bigint)`, `ledger_transition(uuid,text)`, `ledger_order_status_guard()`, `ledger_order_status_sync()`, `ledger_coupon_limits_guard()`, `ledger_scope_lock()`, `ledger_reject_truncate()`.

3 helpers thay body, giữ chữ ký/ACL: `store_private.place_order_v09(uuid,text,text,text,text,jsonb,text,bigint)`, `store_private.set_order_status(uuid,text)`, `store_private.update_cod_order(uuid,text,boolean)`.

11 triggers: `redemption_guard`, `redemption_no_truncate` trên ledger; `order_claim_immutable`, `order_claim_insert_guard`, `order_claim_no_truncate` trên claims; `ledger_order_guard`, `ledger_order_sync` trên orders; `ledger_coupon_limits` trên coupons; `ledger_scope_lock` trên từng bảng coupon_categories/products/variants. Catalog thực đầy đủ ở artifact `catalog.json`.

Migration có BEGIN/COMMIT; không seed khách hàng/coupon/order, không rewrite giá, không backfill redemption, không DROP gate, không thay schema exposed/config Auth. 18 migration nền + 1 mới = 19 local migrations. Không sửa workflow CI/CD, UI, JSON-LD hoặc cache frontend.

## 13. Backward Compatibility

Legacy percentage/fixed/max-discount/shipping threshold và sale behavior giữ nguyên; community 5% đúng email verified, consent/opt-out/re-opt-in và single-use giữ nguyên. Hủy đơn legacy không tự cấp lại community code. Zero-price variant tiếp tục behavior cũ; không sửa trong phase này. COD confirmation, stock deduction/restoration và price/order item snapshots giữ nguyên.

Thay đổi có chủ đích: retry cùng key khác payload nay bị từ chối; request history được bảo vệ bằng claim; luồng ghi mới yêu cầu READ COMMITTED. Không migration dữ liệu công khai lịch sử. Native upgrade test đối chiếu header trước/sau và ledger trống; replay/regression còn đối chiếu catalog/data legacy.

Chuyển legacy sang V2 sau này: cần chiến dịch/mã V2 mới, điều kiện chủ shop duyệt, snapshot version rõ ràng và cutover theo thời điểm. Không suy ra historical budget/usage khi thiếu bằng chứng; không tự chuyển rules_version hoặc reset community redeemed flag.

## 14. Test Results

Artifacts nằm ở `.verification/promotion-v2/phase1c/` (ignored, không đưa PG data/logs vào Git).

| Kiểm tra | Kết quả / phạm vi | Artifact |
| --- | --- | --- |
| Native LEDGER | **PASS 30/30**, PG 17.12, tối thiểu 2 connections độc lập + control | `ledger-final.log`, `ledger-results.json` |
| Extra edge/security | **PASS** thời điểm confirm/release khi transaction cũ, coupon hết hạn/đổi owner trong lúc chờ khóa, truncate denied | `ledger-final.log` |
| RULE baseline | **PASS 26/26**, clean replay 18 migration | `rules.log` |
| RULE current schema | **PASS 26/26**, clean replay 19 migration; nguyên assertions | `rules-current.log`, `rules-current/rules-results.json` |
| Legacy local audit | **PASS 13/13 sau Phase 1C** trong cả current RULE harness và LEDGER harness | `rules-current/local-audit.json`, `local-audit.json` |
| Foundation/security DB | **PASS**, Phase 0 fingerprints/Phase 1A security, 13 legacy scenarios, actual race và full chain replay | `promotion-db-final.log` |
| Community DB | **PASS** existing local DB suite | `community-db.log` |
| Variant DB | **PASS** existing local DB suite | `variants-db.log` |
| Admin DB | **PASS** existing local DB suite | `admin-db.log` |
| Admin auth DB | **PASS** password-only/AMR/session regression | `admin-auth-db.log` |
| Unit | **PASS 41**, 0 failed/skipped | `unit.log` |
| E2E desktop/mobile | **PASS 70**, 0 failed/skipped | `e2e.log` |
| Typecheck | **PASS** | `typecheck.log` |
| No unused | **PASS** | `unused.log` |
| Lint | **PASS**, 0 errors, 23 warnings cũ; không lint warning mới | `lint.log` |
| Build | **PASS** Next.js production build | `build.log` |
| npm audit | **PASS**, 0 info/low/moderate/high/critical vulnerabilities tại lúc chạy | `npm-audit.json` |
| Preservation | **PASS**, 217 file đối chiếu, 21 protected files nguyên byte | `preservation.json` |
| CLI | **BLOCKED** Windows Application Control; không bypass | probe local, lỗi Application Control đã ghi nhận |
| Production/V2 end-to-end pricing | **UNVERIFIED / DEFERRED**, không chạy production | Phase 1D |

E2E dùng fixture server desktop/mobile, không kết nối Supabase production; không phải bằng chứng full V2 pricing. Existing DB suites giữ phạm vi harness trước; native full-chain ledger và current RULE suites là bằng chứng schema mới. NPM audit là snapshot dependency hiện tại, không chứng nhận không có mọi lỗ hổng.

### Mapping 30 LEDGER cases

| Case | Kiểm tra đã đạt |
| --- | --- |
| LEDGER-01 | reserve còn quota, một row RESERVED |
| LEDGER-02 | total usage hết bị từ chối |
| LEDGER-03 | per-customer limit bị từ chối |
| LEDGER-04 | budget thiếu bị từ chối, không giảm một phần |
| LEDGER-05 | hai UID tranh lượt cuối: đúng một thành công |
| LEDGER-06 | hai UID tranh ngân sách cuối: đúng một thành công |
| LEDGER-07 | cùng UID nhiều request bị serialize và giữ limit |
| LEDGER-08 | cùng UID hai first-order codes: chỉ một ưu đãi |
| LEDGER-09 | real public ordinary order và fixture first-order hai chiều |
| LEDGER-10 | retry mất response và concurrent cùng key trả cùng ID |
| LEDGER-11 | real order đổi payload / fixture đổi trusted amount cùng key bị từ chối |
| LEDGER-12 | actual password Admin RPC xác nhận fixture order, ledger confirmed |
| LEDGER-13 | internal confirm lặp không ghi lại row |
| LEDGER-14 | actual Admin cancel hoàn kho và release |
| LEDGER-15 | release lặp không đổi row |
| LEDGER-16 | confirmed hủy trước giao, giữ cả timestamps và trả budget |
| LEDGER-17 | completed không release/cancel; first-order sau completed bị chặn |
| LEDGER-18 | rollback transaction xóa toàn bộ tác dụng reserve/order |
| LEDGER-19 | lỗi stock CHECK hoặc item FK sau reserve không giữ lượt/stock |
| LEDGER-20 | disable/expire trước reserve bị chặn; disable sau reserve không phá confirm/cancel |
| LEDGER-21 | sửa rule/target không đổi snapshot; sửa/xóa lịch sử bị chặn |
| LEDGER-22 | budget edit/reserve hai chiều; giảm total/per-user dưới usage bị chặn |
| LEDGER-23 | anonymous/customer/service_role không đọc/ghi/call ledger; ACL/search_path |
| LEDGER-24 | private wrong owner và unknown trả chung; ledger không exposed |
| LEDGER-25 | unique order/redemption ngăn trùng |
| LEDGER-26 | cancel/reserve khóa thật và first-order tái đủ điều kiện; isolation khác fail closed |
| LEDGER-27 | real public legacy fixed/percent/community 5%, retry, single-use, cancel behavior |
| LEDGER-28 | native clean 19 + upgrade dữ liệu cũ, không backfill; historical retry xác minh |
| LEDGER-29 | pristine publish CHECK và public checkout guard vẫn chặn |
| LEDGER-30 | quote/preview không tạo order/claim/redemption hoặc chiếm budget |

### Cách chạy lại an toàn local

```powershell
npm run test:redemption-db
npm run test:voucher-rules-db
node tests/voucher-rules-database.cjs --current-schema
npm run test:promotion-db
npm run test:community-db
npm run test:variants-db
npm run test:admin-db
npm run test:admin-auth-db
npm run test:unit
npx playwright test tests/refactor.spec.ts tests/stock.spec.ts tests/community-popup.spec.ts tests/variants-policies.spec.ts tests/admin-isolation.spec.ts tests/seo.spec.ts --config=playwright.fixture.config.ts --project=desktop --project=mobile
npm run typecheck
npm run check:unused
npm run lint
npm audit --json
npm run build
```

Không cần production secrets hoặc remote DB URL cho native suites. Các harness tự tạo port/password ngẫu nhiên trên loopback và synthetic identities. Full replay dùng platform fixture mô phỏng Auth/Storage/RLS Supabase; không chứng nhận hoàn toàn managed platform/production settings.

## 15. Pricing Integration Boundaries

**Đã tích hợp và kiểm thử thực:** public V1/no-voucher `place_order_v09` với UID lock/payload claim; public Admin set_order_status/COD helpers với locking protocol; quote/preview không side effect; security và legacy pricing không regression.

**Đã kiểm thử bằng trusted fixture:** reserve V2, quota/budget/per-UID, first-order giữa fixture và ordinary order, order+items+reserve+stock trong một transaction; actual Admin status/cancel trên order fixture. Fixture cố định tiền giảm trong bảng synthetic riêng, không viết engine V2 thứ hai.

**Chưa tích hợp:** public real V2 quote/checkout tính amount và gọi reserve từ authoritative pricing engine, sale/scope line allocations, true variant multi-line discount calculation. Các acceptance này DEFERRED Phase 1D; không gọi là production-ready V2 checkout.

`tests/support/redemption-fixture.sql` chỉ được nạp vào DB test riêng: bỏ CHECK publish trong DB fixture để tạo synthetic published rules, giữ public V2 version guard. Một DB clean khác replay cả 19 migration không hề nạp fixture, chứng minh CHECK nguyên và ledger trống. Test helper schema/function/table không có client/service_role quyền, không nằm trong migration, không được deploy. Không dùng fixture hoặc thao tác DROP CHECK trên production.

## 16. Remaining Risks and Deferred Tests

| Mức | Trạng thái | Vấn đề / xử lý tiếp |
| --- | --- | --- |
| High | DEFERRED | Chưa có authoritative V2 pricing/allocation; bắt buộc giữ cả hai gate tới Phase 1D và kiểm thử real checkout atomic end-to-end |
| High | UNVERIFIED | Production schema/roles/default isolation/migration history chưa được kiểm tra trong phase local; không chạy nguyên 19 migration lên DB đang hoạt động |
| Medium | DEFERRED | Writer/import/payment/webhook tương lai phải dùng cùng UID/coupon/inventory protocol và idempotency; chưa có online payment event |
| Medium | DEFERRED | FK RESTRICT/append-only bảo vệ audit nhưng chặn hard delete order/coupon/Auth user có dữ liệu liên quan; cần quy trình retention/anonymization trước yêu cầu xóa tài khoản |
| Medium | DEFERRED | Đồng hồ DB đảo ngược hoặc transaction isolation khác RC có thể fail closed; cần vận hành clock và xử lý lỗi transaction |
| Medium | DEFERRED | Bulk Admin mutations/import/DDL tùy ý ngoài protocol có thể deadlock; thêm full transaction retry có giới hạn và load tests khi tích hợp |
| Medium | DEFERRED | Không TTL cho COD; pending orders chiếm quota/budget đến khi hủy hợp lệ. Chủ shop cần duyệt quy trình xử lý pending |
| Medium | DEFERRED | Legacy community cancellation không hoàn lượt và zero-price variant giữ nguyên theo yêu cầu; không nhầm là lỗi mới |
| Low | DEFERRED | Hash request lịch sử cần variants/items còn liên kết; không thể bind thì từ chối retry, không đoán payload |
| Low | DEFERRED | 23 lint warnings cũ không sửa trong scope này |

Không có Critical hoặc High mới được phép kích hoạt cho khách trong phase này. Gate còn bật là điều kiện bắt buộc; không diễn giải các test fixture thành đã hoàn thành engine V2.

## 17. Production Migration and Rollback Plan

**Chưa thực hiện kế hoạch này.** Phase 1A/1B/1C hiện mới được xác minh local. Trước production phải có phê duyệt riêng, backup/restore rehearsal và review schema/migration history/ACL thực tế bằng read-only. Kiểm tra tất cả preconditions của Phase 1A/1B và READ COMMITTED, Auth sessions/password gate, callback/transactions của các writer. Không replay `20261207103416` hoặc reference/bootstrap migration lên production hiện hữu.

Dùng staging clone đã ẩn danh để nâng cấp có kiểm soát, đối chiếu 18 nền đã được reconcile; chỉ apply migration còn thiếu phù hợp sau review, không `reset`, `repair`, `db push` hoặc batch replay tùy tiện. Migration C không mở V2; xác minh hai gate sau apply, ledger/claims ban đầu trống, lịch sử orders/items/community giữ nguyên, legacy smoke tests bằng dữ liệu staging.

Khi rollout được duyệt, theo dõi lock waits, 40P01/25000, thời gian đặt đơn, mã lỗi idempotency và lỗi limits, không log private coupon/snapshot/PII. Chưa có monitoring/UI mới trong phase này.

Rollback: lỗi trước COMMIT rollback nguyên transaction. Sau COMMIT ưu tiên forward fix, giữ gate V2. Không DROP ledger/claims có dữ liệu hoặc xóa history để rollback. Nếu chưa có bất kỳ dữ liệu mới và đã được duyệt, mới cân nhắc migration ngược được review để restore ba helper/ACL từ bản trước, tháo triggers rồi schema phụ thuộc; phải kiểm thử trên staging. Sau phát sinh claim/redemption, giữ dữ liệu và dùng migration tương thích; backup không thay thế kế hoạch đồng bộ đơn/stock/ledger khi phục hồi.

## 18. Proposed Phase 1D Pricing Engine

Đề xuất, **chưa triển khai**:

1. Một authoritative V2 pricing contract trong DB tái sử dụng `variant_effective_price`, eligibility Phase 1B và primitives Phase 1C; một evaluation time nhất quán.
2. Tính percent/fixed trên eligible subtotal với min/max/sale compatibility, làm tròn VND rõ ràng; không partial budget discount nếu chưa duyệt.
3. Phân bổ giảm từng dòng ổn định, tổng allocations đúng discount; ghi snapshot version và price revision phục vụ audit/return sau này.
4. Real quote không reserve; real order re-evaluate sau khóa, tạo order/items/ledger/stock trong một transaction và trả idempotent result. Không tin total/amount client.
5. Kiểm thử end-to-end real V2 nhiều variant/scope/sale, concurrent price/stock/rules/status, retry lost response, Admin confirmation/release, negative/overflow/rounding và cache/quote freshness.
6. Chủ shop xác nhận first-order pending/cancel, quota/budget khi release, xử lý COD treo và chính sách chuyển legacy. Không tự quyết định shipping voucher/stacking/return policy.
7. Chỉ xem xét mở gate sau review riêng, staging + toàn regression đạt và có kế hoạch vận hành. Không tự chuyển sang Phase 1D từ báo cáo này.

### Tài liệu chính thức đã đối chiếu

- [PostgreSQL 17 — Explicit Locking](https://www.postgresql.org/docs/17/explicit-locking.html): row/advisory locks và deadlock.
- [PostgreSQL 17 — Transaction Isolation](https://www.postgresql.org/docs/17/transaction-iso.html): READ COMMITTED snapshots và khác biệt isolation cao hơn.
- [PostgreSQL 17 — Binary String Functions](https://www.postgresql.org/docs/17/functions-binarystring.html): SHA-256 core function.
- [Supabase — Database Functions](https://supabase.com/docs/guides/database/functions): function security, search_path và EXECUTE permissions.
- [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security): grants/RLS và private data boundaries.

**STOP:** Phase 1C hoàn thành trong phạm vi local được mô tả. Không triển khai Phase 1D, kích hoạt V2 hoặc tác động production.

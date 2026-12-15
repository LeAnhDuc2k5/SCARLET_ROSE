# SCARLET ROSE — Promotion V2 Phase 1A

Ngày báo cáo: 11/12/2026 (Asia/Saigon). Branch: feature/promotion-v2. Base commit: 112482d.
Phạm vi: Database Foundation & Community Voucher Security. Không thực hiện Phase 1B.

## 1. Executive Summary

Đã triển khai và kiểm chứng ở local:
- Khôi phục 11 phiên bản migration còn thiếu từ lịch sử migration Supabase thực tế, chỉ giữ DDL. Bốn migration vốn có giữ nguyên.
- Dựng lại đầy đủ application schema; so sánh fingerprint với catalog Phase 0: 15 bảng, 109 cột, 80 constraints, 32 indexes, 35 policies, 26 functions, 4 triggers và 42 table grants. Tất cả định nghĩa khớp; function bodies được chuẩn hóa CRLF và dòng trắng trước khi so sánh.
- Hai migration mới bổ sung cấu hình tham chiếu còn thiếu và bảo vệ RPC cộng đồng. Không thêm bảng/cột, quota, budget hoặc redemption ledger.
- Quyền sở hữu lấy từ auth.uid() và email đã xác thực trong auth.users. Email request chỉ được đối chiếu, không dùng làm chứng cứ sở hữu.
- Anonymous, email khác tài khoản, tài khoản chưa xác thực nhận cùng phản hồi verification_required, không nhận mã/trạng thái và không ghi dữ liệu.
- Voucher 5% đã cấp, trạng thái sử dụng và opt-out được giữ nguyên. Xem mã với consent=false không tự bật lại marketing.
- Toàn bộ 17 migration chạy thành công trên database PostgreSQL 17.12 thứ hai hoàn toàn sạch.
- 34 unit test; 70 E2E desktop/mobile; các DB suite và 13 local audit scenarios đạt. Build: Pass — Next.js 15.5.29.

Production chỉ được đọc metadata/schema/history; không chạy mutation, migration, reset, tạo đơn, thanh toán hoặc Auth sign-in thật. Không commit/push/merge/deploy. Lỗ hổng trên deployment hiện tại chưa được sửa cho đến khi có rollout riêng được cho phép.

CLI bị Windows Application Control chặn. Chủ website đã **cho phép tạo thủ công hai tên migration** sau khi SQL được kiểm thử local. Không thay đổi/bỏ qua chính sách bảo vệ Windows.

## 2. Phase 0 Findings Addressed

| Finding | Mức độ | Xử lý trong Phase 1A |
|---|---|---|
| Anonymous nhập email để đọc lại mã riêng tư và used state | High | Fixed trong SQL local; phản hồi chung trước khi đọc subscriber |
| Anonymous tự khôi phục marketing opt-in bằng email | High | Fixed; không có write nếu ownership không hợp lệ |
| Chỉ có 4 migration trong source, thiếu nền để dựng mới | High | Khôi phục 11 historical DDL; clean replay và fingerprint kiểm chứng |
| Consent marketing bị dùng chung với việc nhận lại voucher | Medium | Ownership kiểm tra trước; consent=false chỉ đọc mã cũ của chủ tài khoản |
| Raw RPC error có thể đi thẳng lên UI | Medium | Chuẩn hóa cả RPC error và thrown transport error; không trả chi tiết riêng tư |
| Schema/ACL chưa được kiểm thử bằng PostgreSQL nhiều phiên | Medium | Native PostgreSQL 17.12, hai connection độc lập, chỉ một redemption thành công |

Không sửa các gap nghiệp vụ còn lại của Phase 0: ordinary coupon không có quota, hủy đơn không khôi phục voucher cộng đồng, zero-price variant vẫn hợp lệ theo SQL hiện tại.

## 3. Modified Files

### Source và package

| File | Thay đổi |
|---|---|
| app/features/community/service.ts | CommunityResult; xử lý verification/consent; che lỗi thô và transport details |
| app/features/community/community-popup.tsx | Thông báo/link đăng nhập; không đánh dấu JOINED khi chưa đủ quyền; xóa offer và bỏ stale response khi đổi danh tính/unmount; giữ layout/CSS/brand |
| package.json | Pin dev-only embedded-postgres 17.12.0-beta.19; thêm test:promotion-db, test:community-db, 5 unit test mới |
| package-lock.json | Lock dependency native PostgreSQL đa nền tảng và dependencies liên quan |

### Migration và tài liệu mới

11 file historical DDL được khôi phục, tên/phiên bản lấy từ lịch sử đang triển khai:

1. supabase/migrations/20261201151524_catalog_v05.sql
2. supabase/migrations/20261201152403_women_only_storefront.sql
3. supabase/migrations/20261201154131_customer_accounts_v06.sql
4. supabase/migrations/20261201155859_admin_catalog_v07.sql
5. supabase/migrations/20261202014324_orders_inventory_v08.sql
6. supabase/migrations/20261202014602_stock_history_v08.sql
7. supabase/migrations/20261202021255_catalog_cms_v081.sql
8. supabase/migrations/20261202022014_shipping_promotions_v09.sql
9. supabase/migrations/20261202022111_checkout_cod_v09.sql
10. supabase/migrations/20261202022304_fix_coupon_variable_v09.sql
11. supabase/migrations/20261207112637_allow_inactive_product_drafts_and_import_catalog.sql

Hai migration mới:

- supabase/migrations/20261210180440_promotion_v2_phase1a_reference.sql
- supabase/migrations/20261210180441_promotion_v2_phase1a_security.sql

Báo cáo này: docs/promotion-v2/PHASE-01A-REPORT.md.
docs/promotion-v2/PHASE-00-AUDIT.md là file untracked có sẵn khi bắt đầu, đã đọc và giữ nguyên.

### Test đã sửa

- tests/community-database.cjs: chạy security migration mới; đổi anonymous issuance thành verified ownership; giữ checkout/consent/rate-cap coverage.
- tests/variant-database.cjs: tương tự, giữ các test variant price/SKU/stock/policy.
- tests/admin-auth-database.cjs: chạy thêm security migration, giữ toàn bộ Admin password/session checks.
- tests/community-popup.spec.ts: đăng ký hợp lệ với session; generic error; thêm anonymous và cross-email cases, chạy cả desktop/mobile.
- tests/support/start-fixture-server.cjs: mô phỏng generic anonymous/cross-email result, chỉ dùng dữ liệu giả.

### Test mới

- tests/promotion-foundation.cjs: native PG, pre-upgrade replay/fingerprint, upgrade security, full clean replay.
- tests/support/promotion-migrations.cjs: đọc duy nhất migration theo suffix.
- tests/support/promotion-platform.sql: hợp đồng Auth/Storage tối thiểu chỉ cho test, không phải schema GoTrue/Storage đầy đủ.
- tests/support/promotion-schema-baseline.json: fingerprint catalog/function của Phase 0; không có customer rows.
- tests/support/promotion-security.cjs: SEC scenarios, pricing regression, 13 audit scenarios, multi-session redemption race.
- tests/unit/community.test.cjs: 5 test contract và không tiết lộ lỗi/mã.

Không sửa middleware, Auth/OAuth configuration, Admin subdomain/login/UI, cart, checkout, payment, SEO/Schema, workflows CI/CD hoặc bốn migration cũ.

## 4. Database Schema Changes

### Historical reconstruction

Khôi phục các public tables và các private/public functions/ACL/trigger đúng catalog đã audit. Không có dữ liệu khách hàng, tài khoản, đơn hàng, sản phẩm hay mã voucher production trong migration mới khôi phục.

SQL lịch sử được tách theo statement ở top-level, có xử lý string/comment/dollar-quoted function bodies. Chỉ giữ structural DDL và DO block vá function đã biết; bỏ các INSERT/UPDATE/import catalog ở top-level. Không lọc INSERT/UPDATE bên trong function vì đó là logic nghiệp vụ.

Đây là **DDL reconstruction**, không phải bản sao byte-for-byte của migration lịch sử chứa seed/import. Supabase version lịch sử được giữ đúng; không sử dụng các file này để replay lên production đã tồn tại.

### Reference migration

- categories: bảo đảm có tham chiếu Nữ/nu bằng ON CONFLICT DO NOTHING.
- store_settings: bảo đảm row id=1 bằng defaults đã có của schema; không sao chép giá trị shipping live.
- storage.buckets: bảo đảm store-media public, 50 MiB, MIME JPEG/PNG/WebP/MP4/WebM như cấu hình đã đọc thực tế.
- Không ghi đè row đang tồn tại; đã chạy lặp lại để kiểm tra idempotence.
- Fresh local sử dụng defaults của schema; chủ shop vẫn phải cấu hình kinh doanh trước khi vận hành. Không seed chính sách đổi trả/vận chuyển mới.

### Security migration

Chỉ CREATE OR REPLACE hai function hiện có và điều chỉnh grants/schema usage:
- public.subscribe_community(text,boolean)
- community_private.subscribe(text,boolean)

Không thêm/sửa cột hay bảng. Không sửa community_private.validate_coupon, redeem_coupon, quote_checkout hoặc place_order bodies.

## 5. Migration Baseline Strategy

### Phạm vi được kiểm chứng

Application-owned public schema; store_private/community_private functions, ACL và storage policy do ứng dụng tạo; store-media bucket configuration. Bao gồm FK tới Auth và Storage contract tối thiểu.

Không nhận quản lý schema nội bộ GoTrue, Storage, Vault, extension objects hoặc migration của nền tảng Supabase. Các extensions production đọc được: plpgsql, pgcrypto, uuid-ossp, pg_stat_statements, supabase_vault. Ứng dụng hiện không cần object từ các extension bổ sung để replay; gen_random_uuid có sẵn trong PostgreSQL 17. Các extension/platform internals **không được export vào baseline ứng dụng**.

### Hai lần dựng độc lập

1. Native PG 17.12, fresh cluster, managed-contract fixture, 15 migration trước Phase 1A. So sánh từng object fingerprint và 26 function definitions với audit. Sau đó tạo dữ liệu giả bằng schema cũ để kiểm tra upgrade/legacy.
2. Database thứ hai full_replay, không có customer/order/catalog data. Chạy toàn bộ **17 migration theo thứ tự**, kiểm tra RPC anonymous an toàn, zero subscriber/order và bucket config.

Bốn migration gốc giữ nguyên:
- 20261207103416_admin_product_media_colors.sql
- 20261208160922_community_newsletter_welcome.sql
- 20261210050421_variant_commerce_policies.sql
- 20261210070248_isolate_password_admin_auth.sql

### Chạy lại local

Từ repo root với Node/npm và user có thể chạy native PostgreSQL:

~~~powershell
npm ci
npm run test:promotion-db
npm run test:community-db
npm run test:variants-db
npm run test:admin-db
npm run test:admin-auth-db
~~~

Harness không nhận URL database, không đọc credential production và không nối production; mở cổng ngẫu nhiên trên 127.0.0.1, password ngẫu nhiên, PostgreSQL dừng trong finally. Artifact/cluster nằm trong .verification/promotion-v2/ bị Git ignore. Binaries là dev dependency, không tham gia runtime ứng dụng.

UNVERIFIED: full Supabase CLI/Docker reset + GoTrue/PostgREST/Storage end-to-end. Máy không có Docker/psql và CLI bị Application Control chặn. Không coi fixture Auth/Storage là chứng minh đã chạy nguyên stack managed Supabase.

## 6. RPC Security Changes

Chữ ký RPC giữ nguyên: public.subscribe_community(p_email text,p_consent boolean default false) returns jsonb.

| Caller / trường hợp | Phản hồi | Side effect |
|---|---|---|
| Anonymous, bất kỳ email/consent | {"status":"verification_required"} | Không |
| Authenticated nhưng email chưa xác thực | Cùng verification_required | Không |
| Email request khác email đã xác thực | Cùng verification_required, dù email có/không tồn tại | Không |
| Đúng chủ, chưa có voucher, consent=false/null | {"status":"consent_required"} | Không |
| Đúng chủ, voucher đã tồn tại, consent=false/null | code/discount_percent=5/used của chính chủ | Không; giữ opt-out/consented_at |
| Đúng chủ, explicit consent=true | Mã của chính chủ, cấp mới nếu cần | Fixed 5%; chỉ re-opt-in nếu chủ tài khoản chủ động đồng ý |

Không tuyên bố constant-time ở mức network. Kiểm tra chứng minh cùng response body cho các email không thuộc caller và không đọc subscriber trong nhánh không đủ quyền.

Private helper vẫn cần SECURITY DEFINER để ghi các coupon/subscriber dưới các quyền hẹp của chức năng issuance. Không thêm definer vào public RPC. Helper có search_path rỗng, qualified tables/auth access, kiểm tra owner trước lookup/write, chỉ grant cho authenticated. Direct invocation không bỏ qua ownership.

Giữ advisory lock issuance và cap 30 bản ghi mới/phút có từ trước. Không xây quota mới. Anonymous không chiếm cap vì không tạo subscriber.

Không cache mã trên server, không đưa vào localStorage/URL. Popup chỉ giữ offer trong memory, xóa khi danh tính đổi; pending response từ account cũ bị bỏ. LocalStorage JOINED chỉ lưu flag như trước. Lỗi RPC/transport hiển thị thông báo chung.

## 7. Permission and RLS Changes

| Đối tượng | Trước | Sau |
|---|---|---|
| public.subscribe_community EXECUTE | anon/authenticated | Giữ; anon chỉ nhận generic result |
| community_private.subscribe EXECUTE | anon/authenticated | authenticated; revoke PUBLIC/anon |
| community_private schema USAGE | anon/authenticated | authenticated; revoke anon |
| validate_coupon EXECUTE | authenticated, không PUBLIC/anon | Giữ, revoke PUBLIC/anon rõ ràng |
| redeem_coupon EXECUTE | owner/trigger, không client | Giữ; revoke PUBLIC/anon/authenticated rõ ràng |

RLS của coupons và community_subscribers không đổi. Customers không SELECT được danh sách coupon/subscriber; anonymous bị permission denied, customer bị RLS lọc rỗng. Password-only Admin tiếp tục đọc/cập nhật subscribed, OAuth Admin session không vượt qua gate. Không mở public table grants, không dùng user_metadata để xác thực quyền.

Local catalog assertions bảo đảm baseline không thiếu RLS/index/trigger/function; security tests kiểm tra EXECUTE thực tế và negative direct calls.
UNVERIFIED: Supabase platform advisors chạy trên bản schema local cuối cùng vì CLI không hoạt động. Các kiểm tra quyền/search_path trực tiếp bằng SQL đã chạy; không đánh dấu platform-advisor PASS thay thế.

## 8. Backward Compatibility

- Không đổi mã cũ, coupon rows, timestamps, consent, redeemed_order_id hoặc price rules khi apply security migration.
- Test tạo voucher bằng luồng anonymous cũ trước migration, đặt opt-out, chụp row; apply migration rồi so sánh toàn row không đổi.
- Chủ email đã xác thực đọc/dùng được mã cũ 5%, dùng một lần, cùng sale và shipping theo logic cũ.
- Mã đã dùng không cấp lại; hủy newsletter không thu hồi voucher; xem mã không tự đăng ký marketing.
- Không đổi subtotal/discount/shipping snapshots, stock, idempotent request_id, COD hoặc admin authorization.
- Signature và owner success payload tương thích client cũ. Anonymous issuance đổi hành vi theo xác nhận rõ ràng của chủ website.
- Ownership vẫn theo email đã xác thực hiện tại như validate_coupon cũ. Chuyển email tài khoản/khôi phục danh tính cần xử lý theo chính sách hiện có, chưa chuyển sang owner_user_id trong phase này.
- Phiên login/refresh không sinh UI “đang xác minh” mới.

## 9. Test Results

| Check | Phase 0 | Phase 1A |
|---|---|---|
| Unit | 29 pass | 34 pass, giữ 29 cũ + 5 mới |
| E2E desktop/mobile, 6 spec files | 66 pass | 70 pass, 0 failed/skipped/flaky |
| Community E2E sau thay đổi cuối cùng | Có trong baseline | 16/16 pass sau thay đổi cuối |
| Admin DB | Pass | Pass |
| Community DB | Pass | Pass, security migration mới |
| Variants DB | Pass | Pass, security migration mới |
| Admin-auth DB | Pass | Pass, security migration mới |
| Native PG clean schema/fingerprint | Chưa có | Pass trên 17.12 |
| Full ordered migration replay | Thiếu nền | Pass 17 migration, database thứ hai |
| Native two-session redemption race | Chưa kiểm chứng | Pass, đúng 1 đơn dùng voucher |
| Local audit scenarios | 13 | 13, 08/12 fixed; 11/13 known gaps không sửa |
| Typecheck | Pass | Pass |
| check:unused | Pass | Pass |
| Lint | 0 errors, 23 warnings | 0 errors, 23 warnings, không cảnh báo mới |
| NPM audit | 0 vulnerability | 0 vulnerability |
| Build | Pass | Pass — Next.js 15.5.29 |
| Full managed Supabase stack / local platform advisors | Chưa chạy | UNVERIFIED / CLI BLOCKED |
| Production writes / checkout / payment tests | Không | Không thực hiện |

Các lệnh E2E:
~~~powershell
npx playwright test tests/refactor.spec.ts tests/stock.spec.ts tests/community-popup.spec.ts tests/variants-policies.spec.ts tests/admin-isolation.spec.ts tests/seo.spec.ts --config=playwright.fixture.config.ts --project=desktop --project=mobile
~~~

Mapping security acceptance:

| Case | Bằng chứng local |
|---|---|
| SEC-01 | Anonymous existing/new/malformed/null email, consent true/false: generic, no private code |
| SEC-02 | A gửi email B: generic |
| SEC-03 | Client email tampering + unverified Auth row: generic, no writes |
| SEC-04 | Existing/nonexistent email cùng response, không đọc subscriber khi sai owner |
| SEC-05 | Verified owner quote/order dùng được voucher legacy |
| SEC-06 | Customer gọi 5 Admin RPC bị từ chối; password Admin vẫn hợp lệ |
| SEC-07 | Anonymous/customer không đọc được private lists qua DB privileges/RLS; fixture API không thay cho chứng minh PostgREST thật |
| SEC-08 | Direct helper bị chặn với anon, owner check vẫn chạy với authenticated |
| SEC-09 | Fingerprint toàn application schema + full ordered clean replay |
| SEC-10 | Sale, regular/fixed coupons, shipping, zero stock, tampered totals, request retry, COD và order snapshots |
| SEC-11 | Voucher tạo trước upgrade giữ nguyên row, opt-out, code và một lần sử dụng |
| SEC-12 | Chỉ synthetic fixtures, generic errors, không log/code persistence mới; static review/scanning. Production log configuration không được suy đoán |

Artifact local (Git ignored): .verification/promotion-v2/phase1a-unit-final.log, phase1a-pg-final.log, phase1a-local-audit.json, phase1a-e2e-final.log, phase1a-community-final.log, phase1a-build.log, phase1a-typecheck.log, phase1a-unused.log, phase1a-lint-final.log, phase1a-npm-audit.json. Playwright JSON/screenshot nằm trong .refactor/.

Một lượt E2E đầu bị dừng sau khi phát hiện fixture vẫn mô phỏng anonymous issuance cũ. Đã sửa fixture và chạy lại đủ 70 test; không xóa/skip test. Fixture platform lần đầu có lỗi encoding/dollar quote đã sửa, sau đó chạy lại đầy đủ trên PG UTF8. Không coi lượt lỗi trước là kết quả final.

## 10. Remaining Risks

| Mức độ | Vấn đề | Trạng thái / xử lý |
|---|---|---|
| High | Deployment hiện tại vẫn có old RPC cho đến rollout | Chưa deploy theo yêu cầu; chỉ migration/code local đã sửa |
| High | Blind db push khi media migration không khớp remote history có thể replay function cũ | Không chạy; bắt buộc schema preflight + history reconciliation |
| Medium | Hủy đơn không khôi phục voucher cộng đồng | Gap cũ, giữ nguyên, cần chủ shop quyết định |
| Medium | Ordinary coupon chưa có tổng/per-customer quota | Phase 1B sau khi chốt business rules |
| Medium | Email ownership chưa là durable user_id entitlement | Giữ tương thích cũ; phải xác định chuyển email/account merge ở phase sau |
| Medium | Global issuance cap 30/min có thể chặn burst hợp lệ | Anti-abuse cũ, không bổ sung quota trong 1A |
| Medium | Full managed Auth/PostgREST/Storage integration chưa chạy local | UNVERIFIED; staging trước production |
| Low | Zero variant price được DB chấp nhận | Gap/business decision cũ, không sửa trong 1A |
| Low | Native PG npm package có version beta | Dev-only, pinned đúng PG17.12, lockfile, npm audit 0; không runtime |
| Low | 23 lint warnings cũ | Không tăng, không sửa ngoài phạm vi |

Không kết luận rằng toàn bộ hạ tầng không có lỗ hổng. Production advisors tại đầu lượt vẫn có Auth leaked-password protection warning và các performance notices đã có; không thay đổi Auth/Cloudflare/Nginx settings trong phase này.

## 11. Production Migration Plan

**Chỉ kế hoạch, chưa thực hiện. Cần lượt rollout được chủ website cho phép riêng.**

1. Review diff/source/SQL/report; duyệt staging có backup và bản ghi schema/history mới nhất. Không đưa dump khách hàng vào Git.
2. Khi CLI hoạt động, đọc --help và kiểm tra phiên bản trước migration commands. Ngoại lệ thủ công trong lượt này chỉ dùng để tạo hai file source; không sửa Application Control.
3. So sánh lại deployed catalog với full pre-1A fingerprint, bao gồm function bodies sau Admin hardening. Dừng nếu drift chưa hiểu.
4. Remote history đã đọc có 14 version; source trước 1A được khôi phục thành 15. Version **20261207103416** có source/DDL đã xuất hiện nhưng không có remote history entry. Phải xác minh toàn bộ pre-1A chain tương đương rồi mới review thao tác history repair đánh dấu version đó đã áp dụng. Không chạy lại media SQL để “sửa history” vì có thể thay function body mới bằng bản cũ.
5. 11 historical migration đã có version trên remote **không được replay**. Không reset production, không chạy --include-all một cách mù quáng. Không coi reconstruction là original data seed.
6. Kiểm tra plan chỉ còn hai version mới 20261210180440 và 20261210180441. Reference migration không ghi đè cấu hình đang tồn tại.
7. Apply và verify trên staging trước: clean install + upgrade có legacy vouchers, authenticated/anonymous PostgREST calls, Admin password gate, checkout COD sandbox, Storage/media và advisors. Không dùng đơn hoặc thanh toán thật để test.
8. Trong rollout production được phê duyệt sau này: áp dụng SQL security **trước** frontend, reload schema cache, kiểm tra ownership/grants rồi đưa frontend mới lên. Client mới không được triển khai một mình và giả định backend đã được bảo vệ.
9. Kiểm tra anonymous generic response, không có private lists; owner nhận/dùng mã riêng; opt-out không đổi; monitor generic error rates và stock/order consistency. Không ghi email/mã vào log.
10. CLI migration history/stack integration hiện UNVERIFIED nên chưa có xác nhận “production-ready rollout đã chạy”.

Nguồn hướng dẫn đã đối chiếu:
- [Database functions và SECURITY DEFINER](https://supabase.com/docs/guides/database/functions)
- [RLS và auth.uid](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [CLI migration commands](https://supabase.com/docs/reference/cli/supabase-migration-new)
- [Local development và migrations](https://supabase.com/docs/guides/local-development/overview)

## 12. Rollback Plan

Không có rollback production trong lượt này vì chưa apply production.

- Mỗi migration mới dùng transaction. Nếu statement thất bại trước commit, rollback transaction, giữ schema/data cũ.
- Không DROP tables/columns, không xóa subscriber/coupon/order để rollback.
- Nếu UI lỗi sau rollout, rollback frontend nhưng giữ security fix. Client cũ có thể hiện lỗi generic khi anonymous; không khôi phục anonymous disclosure để phục vụ UI.
- Nếu cần tạm dừng issuance: review/revoke EXECUTE trên public.subscribe_community và private subscribe cho client roles. Không revoke validate_coupon/redeem_coupon hoặc thay checkout; voucher cũ vẫn được kiểm tra/sử dụng theo ownership cũ.
- Reference migration dùng ON CONFLICT DO NOTHING. Không tự xóa taxonomy/settings/bucket vì có thể đã được sử dụng. Mọi phục hồi config cần đối chiếu pre-state/backup.
- Historical restoration là source/history reconciliation, không có down migration phá dữ liệu. Chỉ repair history sau xác minh; nếu sai, dừng rollout và review lịch sử chứ không replay SQL cũ tự động.
- Không lưu bản function có lỗ hổng thành “rollback dùng ngay”. Ưu tiên forward fix hoặc tắt issuance an toàn.

## 13. Proposed Phase 1B

Chưa triển khai. Nội dung đề xuất để chủ shop duyệt:

1. Chốt giới hạn tổng/lượt mỗi khách, định nghĩa “đã dùng”, thời điểm giữ/chốt/hoàn lượt, COD pending/cancel, account/email ownership.
2. Chốt áp dụng cùng sale, một hay nhiều mã, phạm vi sản phẩm/variant/danh mục, phí ship có giảm không, min spend trước/sau sale.
3. Dựa trên schema hiện có để thiết kế migration additive nhỏ nhất cho quota/redemption nếu được duyệt; không viết lại cart/checkout.
4. Dựng staging managed Supabase, chứng minh atomicity/idempotency/RLS bằng HTTP + multiple sessions, kiểm tra retry/cancel và cache trước rollout.
5. Xem xét riêng quy tắc zero-price và khôi phục personal coupon khi hủy đơn. Không tự thay đổi trong phase nền/bảo mật.

**STOP:** dừng tại Phase 1A. Không tự bắt đầu 1B, commit, push, merge, deploy hoặc thay database production.

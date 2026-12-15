# Đề xuất Git checkpoint — Promotion V2 đến Phase 1D

Snapshot: 15/12/2026, Asia/Saigon (sau vòng 6 — Final Stabilization). **TRẠNG THÁI: SẴN SÀNG TRÌNH DUYỆT — Codex vòng 6 APPROVED, regression 15/15 PASS, E2E lặp 3×92/92, snapshot không đổi, 20 migration không đổi, gate OFF. Đây là checkpoint local, KHÔNG phải production-ready. CHƯA STAGE/COMMIT/PUSH/MERGE/DEPLOY.**

> Cập nhật vòng 6: whitelist nay là **72 paths = 21 modified + 51 new** (khớp working tree, kiểm 15/12/2026). Thêm so với 69 paths của vòng 5: app/features/orders/customer-orders.tsx (M), app/features/orders/use-customer-orders.ts (M), app/features/cart/cart-utils.ts (M). Đổi nội dung ở vòng 6: request-lifecycle.ts, use-checkout.ts, cart-sync.ts, use-cart.ts, tests/checkout-cart-settlement.spec.ts, tests/checkout-accounts.spec.ts, tests/support/start-fixture-server.cjs, tests/unit/cart-sync.test.cjs, tests/unit/checkout-lifecycle.test.cjs và các báo cáo. Kết quả: [PHASE-01D-REVIEW.md](PHASE-01D-REVIEW.md) §000. Danh sách chỉ dùng khi chủ dự án duyệt; phải scan và đối chiếu hash lại nếu working tree đổi.

## 1. Working tree được kiểm tra

- Repo: C:\SR\SCARLET_ROSE. Branch: feature/promotion-v2; HEAD: 112482d4db486e0bad49809b5052a9b4eec62d5a.
- Lúc bắt đầu bàn giao: 13 tracked modified +35 untracked non-ignored =48 paths Phase0–1D. Index trống, không staged change.
- Thêm đúng5 tài liệu của lượt bàn giao: AGENTS.md, CLAUDE.md, docs/AI-DEVELOPMENT-RULES.md, HANDOVER.md và tài liệu CHECKPOINT này.
- Đề xuất: **53 paths =13 modified +40 new/untracked**. Không phải 53 file vừa được tạo trong lượt này.
- Không sửa application/tests/package/migration hoặc5 báo cáo cũ trong lượt bàn giao. Fingerprints trước/sau dùng để kiểm chứng, không biến việc chuẩn bị danh sách thành commit.
- git diff --stat chỉ tính tracked modifications; phải xem cả untracked file contents. Đã kiểm status/diff/untracked/ignored, package/lock additions và nguồn test/schema fixtures. Không fetch hoặc giả định đã so branch với remote.

## 2. Commit message đề xuất

`feat(promotion): complete v2 backend foundation and AI orchestration`

Nội dung checkpoint bao gồm backend foundation/privacy/rules/ledger/pricing/tests/reports và tài liệu phối hợp hai AI. Checkpoint không tuyên bố production rollout hoặc independent code-review approval.

## 3. Whitelist chính xác

M =tracked modified; new =chưa tracked, **không phải đã git add**. Chỉ danh sách dưới được đề xuất; nếu working tree đổi, phải đối chiếu/scan lại. Không git add . hoặc git add -A.

### Application — 18 files

```text
new  app/features/cart/cart-sync.ts
M    app/features/cart/cart-utils.ts
M    app/features/cart/service.ts
M    app/features/cart/use-cart.ts
M    app/features/checkout/checkout-page.tsx
new  app/features/checkout/request-lifecycle.ts
M    app/features/checkout/service.ts
M    app/features/checkout/types.ts
M    app/features/checkout/use-checkout.ts
new  app/features/commerce/pricing-contract.ts
M    app/features/commerce/service.ts
new  app/features/commerce/voucher-rules.ts
M    app/features/community/community-popup.tsx
M    app/features/community/service.ts
M    app/features/orders/customer-orders.tsx
M    app/features/orders/use-customer-orders.ts
M    app/features/storefront/store-content.tsx
M    app/lib/auth.ts
```

### Package / lockfile — 2 files

```text
M    package-lock.json
M    package.json
```

### SQL mới trong checkpoint — 16 files

```text
new  supabase/migrations/20261201151524_catalog_v05.sql
new  supabase/migrations/20261201152403_women_only_storefront.sql
new  supabase/migrations/20261201154131_customer_accounts_v06.sql
new  supabase/migrations/20261201155859_admin_catalog_v07.sql
new  supabase/migrations/20261202014324_orders_inventory_v08.sql
new  supabase/migrations/20261202014602_stock_history_v08.sql
new  supabase/migrations/20261202021255_catalog_cms_v081.sql
new  supabase/migrations/20261202022014_shipping_promotions_v09.sql
new  supabase/migrations/20261202022111_checkout_cod_v09.sql
new  supabase/migrations/20261202022304_fix_coupon_variable_v09.sql
new  supabase/migrations/20261207112637_allow_inactive_product_drafts_and_import_catalog.sql
new  supabase/migrations/20261210180440_promotion_v2_phase1a_reference.sql
new  supabase/migrations/20261210180441_promotion_v2_phase1a_security.sql
new  supabase/migrations/20261210182426_promotion_v2_phase1b_rules.sql
new  supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql
new  supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql
```

### Test source / fixtures — 22 files

```text
M    tests/admin-auth-database.cjs
new  tests/checkout-accounts.spec.ts
new  tests/checkout-cart-settlement.spec.ts
new  tests/checkout-idempotency.spec.ts
M    tests/community-database.cjs
M    tests/community-popup.spec.ts
new  tests/pricing-database.cjs
new  tests/promotion-foundation.cjs
new  tests/redemption-database.cjs
new  tests/support/promotion-migrations.cjs
new  tests/support/promotion-platform.sql
new  tests/support/promotion-schema-baseline.json
new  tests/support/promotion-security.cjs
new  tests/support/redemption-fixture.sql
M    tests/support/start-fixture-server.cjs
new  tests/unit/cart-sync.test.cjs
new  tests/unit/checkout-lifecycle.test.cjs
new  tests/unit/community.test.cjs
new  tests/unit/pricing-contract.test.cjs
new  tests/unit/voucher-rules.test.cjs
M    tests/variant-database.cjs
new  tests/voucher-rules-database.cjs
```

### Báo cáo và bàn giao — 14 files

```text
new  AGENTS.md
new  CLAUDE.md
new  docs/AI-DEVELOPMENT-RULES.md
new  docs/AI-ORCHESTRATION.md
new  docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md
new  docs/promotion-v2/CHECKPOINT.md
new  docs/promotion-v2/CLAUDE-ONBOARDING.md
new  docs/promotion-v2/HANDOVER.md
new  docs/promotion-v2/PHASE-00-AUDIT.md
new  docs/promotion-v2/PHASE-01A-REPORT.md
new  docs/promotion-v2/PHASE-01B-REPORT.md
new  docs/promotion-v2/PHASE-01C-REPORT.md
new  docs/promotion-v2/PHASE-01D-REPORT.md
new  docs/promotion-v2/PHASE-01D-REVIEW.md
```

## 4. Vì sao những file này phải đi cùng nhau

- Community source/test/fixture changes và Phase1A security migration là cùng contract verified-email/consent/privacy; không checkpoint chỉ frontend.
- coupons rules/scope/parser/validator và B migration/tests đi cùng; C ledger/claims/locking và fixture primitive tương ứng; D engine/gate/revision adapter và real pricing tests đi cùng.
- package-lock thêm pinned dev-only embedded-postgres cùng platform binaries/pg dependencies cho native tests, không runtime pricing dependency mới. Các resolved URLs/integrity metadata không phải database dump.
- tests/support/promotion-schema-baseline.json chứa schema catalog/function fingerprints/definitions, không customer records. promotion-platform.sql và redemption-fixture.sql là test source tổng hợp, không export database production. Không áp dụng chúng lên DB live.
- Năm báo cáo Phase0–1D hiện untracked và cần giữ cùng source để không mất boundaries/evidence. Năm tài liệu bàn giao bổ sung vai trò/quy tắc/điểm bắt đầu phase tiếp.

## 5. Bốn migration đã có trong HEAD

Không cần add lại hoặc sửa, nhưng tree sau checkpoint phải vẫn có:

1. supabase/migrations/20261207103416_admin_product_media_colors.sql
2. supabase/migrations/20261208160922_community_newsletter_welcome.sql
3. supabase/migrations/20261210050421_variant_commerce_policies.sql
4. supabase/migrations/20261210070248_isolate_password_admin_auth.sql

Kết hợp16 migration mới/untracked thành đầy đủ20 file theo [HANDOVER §9](HANDOVER.md#9-migration-inventory--đầy-đủ-20-file-local). 11 historical DDL khôi phục không là lệnh replay lên production. Không sửa/rename lịch sử, không replay20261207103416 hoặc db push toàn chain.

## 6. File bị ignore và loại khỏi checkpoint

Git inventory hiện có:

```text
.env.local
.next/
.refactor/
.verification/
node_modules/
playwright-report/
supabase/.temp/
test-results/
tsconfig.tsbuildinfo
```

Không đọc/copy .env.local để viết tài liệu; không add env/secret/service-role key, credential, DB clusters/dumps, customer data, screenshots/logs/traces hoặc test/build artifacts. .verification có thể có outputs nhạy cảm của các nhiệm vụ cũ: **không mặc định an toàn và không đem vào commit**, không đọc các nội dung đó trong bàn giao này.

.env.example đang tracked/không đổi, chứa placeholders, không thuộc53 paths. next-env.d.ts cũng không đổi. .gitignore và workflow hiện có không sửa. Workflow main có thể deploy khi DEPLOY_ENABLED=true; không push/dispatch/chỉnh biến để thử.

## 7. Kiểm tra dữ liệu nhạy cảm và giới hạn

Đã kiểm filename whitelist và quét nội dung53 paths theo private-key blocks, Supabase secret/personal tokens, service JWT literals, GitHub/AWS token patterns, cùng vị trí email không synthetic. Không phát hiện matches secret hoặc email ngoài dữ liệu mẫu; không có env/dump/binary/generated-artifact path trong whitelist. Kiểm source fixtures/fingerprint để phân biệt DDL/synthetic test data với customer dump. Không sao chép matched values vào báo cáo/log.

Đây là kiểm tra theo mẫu và scope53 file hiện tại, **không** chứng nhận mọi secret/PII trên toàn Git history hoặc filesystem. Không scan/đọc ignored credential files để tuyên bố chúng an toàn. Chủ dự án/Reviewer vẫn cần xem staged diff thực sau khi được phép stage.

Kết quả tests/build trong báo cáo1D là evidence ngày12/12/2026, không rerun trong nhiệm vụ chỉ-tài-liệu ngày14/12. Không review độc lập/APPROVED tự động cho toàn48 file ứng dụng trước đó. Việc chưa có full managed Supabase stack/advisors vẫn là limitation.

## 8. Quy trình sau khi chủ dự án duyệt

1. Xác nhận đúng whitelist/snapshot, branch và quyền ghi; giữ working tree khác nguyên trạng. Nếu có thay đổi mới ngoài 72 paths hoặc file contents đổi, dừng để cập nhật review/danh sách.
2. Chỉ stage bằng explicit whitelist đã duyệt, không force-add ignored. Kiểm git diff --cached --name-status/--stat/--check và xem toàn staged diff; scan lại chính staged blobs để tránh source đổi giữa kiểm và add.
3. Chủ dự án cần cho phép hành động commit riêng hoặc nói rõ approval bao gồm commit; duyệt danh sách hiện tại không bị suy thành cho phép push/merge/deploy.
4. Khi được phép commit mới dùng message ở §2; lưu actual commit SHA cho Claude/Codex review snapshot. Không sửa/amend Git history tự động.
5. Dừng ở checkpoint local. Push/main/deploy/production migrations/activation đều ngoài nhiệm vụ và cần yêu cầu riêng; không ghi mật khẩu hoặc rollout secrets vào commit message.

Trong lượt này chỉ đề xuất. **Không lệnh git add/commit/push/merge/deploy nào được thực thi.**

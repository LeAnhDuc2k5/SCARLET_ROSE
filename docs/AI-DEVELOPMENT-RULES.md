# Quy tắc phát triển chung — SCARLET ROSE

Hiệu lực từ 14/12/2026 (cập nhật vai trò điều phối cùng ngày). Tài liệu áp dụng cho Claude Code và Codex; đọc cùng [quy trình điều phối AI](AI-ORCHESTRATION.md) và [bàn giao Promotion V2](promotion-v2/HANDOVER.md). Đây là quy tắc làm việc của dự án, không tự cấp quyền vượt phạm vi chủ dự án đã giao.

## 1. Vai trò

| Vai trò | Trách nhiệm |
| --- | --- |
| Chủ dự án | Làm việc chỉ qua Claude Desktop. Duyệt phạm vi, business decisions, checkpoint và mọi hành động Git/rollout cần phê duyệt |
| Claude Code — Lead Developer & AI Team Leader | Lập kế hoạch, triển khai, migration mới khi được duyệt, tests, **gọi Codex qua Codex CLI**, xác minh/sửa findings, báo cáo triển khai và lưu báo cáo review |
| Codex — Independent Reviewer, Security Reviewer, QA | Được Claude gọi read-only; review diff/kiến trúc/bảo mật, trả findings P0–P3 và verdict; không ghi source |

Codex mặc định chạy `codex exec -s read-only`; Claude không tự đổi sandbox/approval policy. Claude lưu nguyên văn output Codex vào PHASE-<ID>-REVIEW.md và tách riêng phần xác minh của mình; không giả lập, viết hộ hoặc sửa kết luận Codex. Codex chỉ sửa source khi chủ dự án chỉ định rõ ngoại lệ và Claude đã dừng ghi. Quy trình chi tiết: [AI-ORCHESTRATION.md](AI-ORCHESTRATION.md).

Các báo cáo Phase 0–1D có trước mô hình hai AI này là bằng chứng triển khai/kiểm thử local, **không** được đổi nhãn thành review độc lập hoặc tự cấp APPROVED.

## 2. Một chủ thể ghi tại một thời điểm

- Claude là single writer. Không Claude và Codex sửa source đồng thời, kể cả hai file khác nhau trong cùng phase đang review.
- Trước mỗi vòng review, Claude dừng sửa, ghi snapshot (branch/HEAD, status, SHA-256 file đổi) và đưa vào prompt Codex. Nếu diff đổi trong khi review, các kết luận bị ảnh hưởng phải được kiểm tra lại.
- Codex read-only không chạy tests ghi .next/.verification/.refactor/cluster; Claude chạy tests và cung cấp kết quả. Nếu chủ dự án cho Codex chạy test độc lập, Claude không chạy build/test hoặc sửa source cùng lúc.
- Findings trả Claude; Claude xác minh, sửa finding hợp lệ, chạy regression; Codex review lại đúng phần thay đổi và ảnh hưởng liên quan (tối đa 3 vòng/phase).
- Không git reset/clean/stash/checkout hoặc ghi đè thay đổi của người khác để lấy working tree sạch. Worktree riêng cũng không thay thế thỏa thuận quyền ghi, DB/test-target isolation hoặc review snapshot.

## 3. Kiến trúc và phạm vi được duyệt

- Bám kiến trúc Next.js feature modules + Supabase SQL/RLS/RPC hiện tại. Không tự viết lại hệ thống, thêm ORM/service/counter authority hoặc thay API mà chưa được duyệt.
- Authoritative V2 pricing ở database; không sao chép công thức discount vào frontend/services/Admin preview.
- Không thay authoritative pricing, monetary rounding/allocation, redemption ledger, ownership, locking, idempotency hoặc activation ngoài phạm vi được chủ dự án duyệt rõ.
- UI auth/role checks không thay RLS/SQL authorization. Không dùng user_metadata làm quyền Admin; giữ password-only Admin, AMR/session checks, portal/cookie isolation.
- Không thay SEO/Schema, shipping/COD, catalog, OAuth, middleware hoặc CI/CD ngoài yêu cầu phase. Tìm side effects, không gộp cleanup không liên quan.
- Đề xuất trong báo cáo không phải yêu cầu triển khai đã được duyệt. Phase mới chỉ bắt đầu khi chủ dự án giao phạm vi cụ thể; không tự tiếp tục Phase 2 từ bàn giao này.

## 4. Database và migration

- Kiểm tra schema/functions/migration thực trong source trước thiết kế. Không đoán cột/signature hoặc tạo bảng/cột/migration trùng.
- 20 migration nền hiện tại và báo cáo Phase 0–1D là lịch sử: không sửa/rename/xóa/squash. Dùng migration additive mới cho thay đổi đã được duyệt; preflight dependencies và review privileges/rollback.
- Dùng CLI tạo tên migration sau đọc version/help khi CLI hoạt động; nếu bị chặn thì báo rõ, chỉ dùng fallback đã được chủ dự án cho phép. Không đổi Windows/security settings để chạy công cụ.
- Không dùng test fixtures/baseline reconstruction như migration production. Đặc biệt không replay 20261207103416 lên DB đang hoạt động hoặc batch toàn chain để chữa history drift.
- Không tự reset/repair/db push/migrate production. Không đọc/copy customer rows/production credentials cho test. Việc staging/remote read cũng phải đúng scope và dữ liệu được phép, không suy từ quyền kết nối ra quyền thao tác.
- Không sửa snapshot lịch sử/backfill usage thiếu bằng chứng, xóa ledger hoặc thêm usage counter độc lập. Giữ FK/unique/constraints và atomic order-stock-ledger-claim transaction.

## 5. Activation và business invariants

- Promotion V2 mặc định disabled. **Không bật gate trên production.** Không parameter, browser env, client GUC, public test RPC hoặc grant service_role/customer để bypass.
- Native isolated tests được trusted setup bật gate trên DB synthetic, sau đó gọi implementation thật với application-role privileges. Không bỏ guard/sửa function body để test PASS.
- Giữ UID→request→coupon→inventory→order→redemption lock protocol và READ COMMITTED contract; xem chi tiết ở báo cáo 1C/1D trước thay luồng ghi.
- Quote không reserve. Place re-evaluate sau khóa, bind expected total/revision, một transaction rollback mọi thứ khi thất bại. Không silent fallback bỏ voucher.
- RESERVED/CONFIRMED chiếm usage/budget; RELEASED không chiếm; không tự partial discount cho vừa budget. Hủy hợp lệ trước giao hoàn đúng một lần; không TTL/after-delivery refund tự phát.
- Giữ legacy V1 percent/fixed/floor/shipping và community 5% verified-email/consent/single-use/cancel behavior. Không tự chuyển legacy sang V2 hoặc sửa zero-price behavior.
- Nếu phase cần thay một invariant, trình bày trigger/before-after/migration/security/test effects để chủ dự án duyệt; không tự đổi vì tiện làm UI.

## 6. Chất lượng test và review

- Không xóa/skip/nới assertion, hạ coverage, tắt lint/security checks, đổi expected results hoặc mock authority để đạt PASS.
- Khi contract thay đổi có chủ đích: ghi rõ lý do/phê duyệt, giữ bằng chứng baseline và bổ sung assertions tương đương hoặc mạnh hơn cho contract mới. Historical RULE/LEDGER suites không được trình bày thành current real-pricing proof.
- Concurrency/quota/budget/rollback cần PostgreSQL thật với connections độc lập và chứng cứ overlap; unit/PGlite/browser fixtures không đủ chứng minh atomicity.
- Dùng synthetic identities/catalog/orders; không tạo đơn hoặc thanh toán thật. Không chạy nhầm npm run test:e2e (live config) thay fixture E2E an toàn.
- Báo cáo command/config/schema stage, kết quả PASS/FAIL/BLOCKED/UNVERIFIED/DEFERRED, số tests và giới hạn. Test chưa chạy hoặc log cũ không được gọi là PASS mới.
- Chạy checks phù hợp với thay đổi; giữ baseline Phase 1D. Full managed Auth/PostgREST/Storage/advisors chưa được chứng minh bởi native fixtures; cần kiểm chứng riêng trước rollout.
- Codex findings gồm severity, file/line, evidence/reproduction, impact và khuyến nghị; phân biệt confirmed bug, risk và business decision. Không tự sửa code rồi tự ký review độc lập.

## 7. Báo cáo cho từng phase

Từ phase tiếp theo, bắt buộc hai tài liệu riêng:

- Claude: docs/promotion-v2/PHASE-<ID>-REPORT.md — implementation scope, files/migrations/contracts, tests, risks và rollback.
- Codex: docs/promotion-v2/PHASE-<ID>-REVIEW.md — snapshot review, independent checks/findings, limitations và verdict. Claude lưu output Codex nguyên văn; phần xác minh của Claude ghi tách riêng.

Ví dụ: PHASE-02A-REPORT.md và PHASE-02A-REVIEW.md. Verdict có thể APPROVED, CHANGES_REQUESTED hoặc BLOCKED, kèm evidence; APPROVED không cấp quyền commit/push/deploy. Nếu phát hiện source thay đổi sau snapshot thì không tái sử dụng approval mù quáng.

## 8. Dữ liệu nhạy cảm và Git

- Không credentials, access/refresh tokens, service-role/secret keys, passwords, customer PII/dumps hoặc private voucher thật trong source, docs, chat/review output, screenshots/logs, fixtures hay commit.
- Chỉ dùng placeholders trong tài liệu; publishable project URL/key khác secret nhưng không sao chép giá trị live khi không cần. Không đọc .env.local để viết bàn giao.
- Giữ .env*, .verification/, .refactor/, .next/, node_modules/, Supabase temp, test reports/clusters ngoài checkpoint. Schema-only fingerprint/DDL fixtures được phép khi đã xác nhận không có customer rows/secret; không nhầm với DB dump.
- Không tự commit/push/merge/deploy, mở gate, dispatch workflow hoặc thay GitHub variables/secrets. Duyệt danh sách file không tự đồng nghĩa duyệt rollout; từng hành động phải được chủ dự án giao rõ.
- Trước checkpoint, kiểm status/diff/staged/untracked/ignored, scan đúng whitelist, kiểm staged diff sau khi được cho phép stage. Không git add . hoặc force-add ignored files.
- Trên repo này push main có workflow deploy theo điều kiện DEPLOY_ENABLED; không thử workflow hoặc thay biến đó trong nhiệm vụ phát triển/review local.

## 9. Bàn giao tối thiểu giữa hai AI

Claude tự đưa nội dung này vào prompt Codex; chủ dự án không phải chuyển tay. Gửi phase/scope, branch/HEAD hoặc file hashes, implementation diff và report, migration mới, commands/results, findings đã biết và điều chưa kiểm. Nêu rõ AI đã ngừng ghi. Dùng [HANDOVER](promotion-v2/HANDOVER.md) làm bản đồ và [CHECKPOINT](promotion-v2/CHECKPOINT.md) cho whitelist hiện tại; kiểm lại nếu working tree thay đổi.

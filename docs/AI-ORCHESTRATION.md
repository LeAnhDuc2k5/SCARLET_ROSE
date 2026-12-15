# Quy trình điều phối AI — SCARLET ROSE

Hiệu lực từ 14/12/2026. Áp dụng cùng [Quy tắc phát triển chung](AI-DEVELOPMENT-RULES.md). Nếu hai tài liệu khác nhau, áp dụng quy định chặt hơn và hỏi chủ dự án.

## 1. Mô hình vai trò

| Vai trò | Chủ thể | Quyền |
| --- | --- | --- |
| Chủ dự án | Người dùng, làm việc **chỉ** qua Claude Desktop | Duyệt phạm vi, business decisions, checkpoint, mọi commit/push/merge/deploy/rollout |
| Lead Developer & AI Team Leader | Claude Code | Phân tích, lập kế hoạch, triển khai, kiểm thử, **điều phối Codex qua Codex CLI**, xác minh findings, tổng hợp báo cáo. Là **single writer** của source |
| Independent Reviewer, Security Reviewer, QA | Codex (do Claude gọi) | Mặc định **read-only**: đọc diff/source, phân tích, trả findings. Không ghi source, không commit, không chạy migration |

Chủ dự án không cần chuyển prompt/báo cáo giữa hai AI. Claude không được giả lập, viết hộ hoặc sửa nội dung kết luận của Codex; báo cáo review lưu nguyên văn output của Codex, phần bình luận của Claude phải tách riêng và ghi rõ tác giả.

## 2. Quy trình mặc định cho mỗi phase

1. **Phân tích yêu cầu** — Claude đối chiếu yêu cầu với source thật, quy tắc, business decisions đã chốt.
2. **Lập kế hoạch** — phạm vi file, contract, migration (nếu có), tests, rủi ro, rollback.
3. **Review kế hoạch** — với thay đổi quan trọng (migration, pricing/ledger/locking/RLS/RPC/auth, business invariant, kiến trúc), Claude gọi Codex review kế hoạch trước khi viết code.
4. **Triển khai** — Claude là người ghi duy nhất.
5. **Kiểm thử** — Claude chạy checks phù hợp (unit, native PG, fixture E2E, typecheck, lint, build fake config).
6. **Review toàn bộ thay đổi** — Claude dừng ghi, chụp snapshot (HEAD + hash file đổi), gọi Codex review diff và dependency liên quan.
7. **Xác minh findings** — Claude kiểm từng finding trên source; ghi rõ VALID / INVALID (kèm bằng chứng) / DEFERRED (cần chủ dự án duyệt). Sửa các finding hợp lệ trong phạm vi.
8. **Regression tests** — chạy lại checks liên quan và baseline.
9. **Re-review** — gọi Codex review lại đúng phần sửa và ảnh hưởng.
10. **Báo cáo cuối** — PHASE-<ID>-REPORT.md (Claude) và PHASE-<ID>-REVIEW.md (output Codex do Claude lưu).

**Giới hạn: tối đa 3 vòng review Codex cho mỗi phase** (không tính review kế hoạch). Sau vòng 3 nếu còn **P0/P1 chưa giải quyết**, dừng và báo **BLOCKED** (không thể tiếp tục an toàn) hoặc **CHANGES REQUIRED** (cần chủ dự án quyết/duyệt). Không hạ severity hoặc tự đóng finding để vượt giới hạn.

## 3. Phân loại severity

| Mức | Ý nghĩa | Xử lý |
| --- | --- | --- |
| P0 | Mất tiền/sai giá, bypass auth/RLS/gate, lộ secret/PII, mất dữ liệu, phá production | Chặn phase/checkpoint |
| P1 | Lỗi nghiệp vụ hoặc bảo mật nghiêm trọng, race/idempotency sai, vi phạm invariant | Chặn phase/checkpoint đến khi sửa hoặc chủ dự án chấp nhận bằng văn bản |
| P2 | Lỗi/rủi ro trung bình, UX vận hành sai, thiếu test quan trọng | Sửa trong phase nếu trong phạm vi; nếu không thì DEFERRED có lý do |
| P3 | Nhỏ, cải tiến, thông tin | Ghi nhận |

Finding Codex phải có: severity, file:line, bằng chứng, tác động, đề xuất; phân biệt bug đã xác nhận / rủi ro / business decision.

## 4. Cách gọi Codex

Luôn chạy non-interactive, read-only, từ thư mục repo:

```powershell
codex exec -s read-only --ephemeral -C C:\SR\SCARLET_ROSE -o <scratchpad>\codex-<phase>-r<N>.md "<prompt>"
```

- `-s read-only` cho từng lần gọi. **Không** dùng `--dangerously-bypass-approvals-and-sandbox`, `--approve-for-me`, `workspace-write`, `--add-dir`, `--trust`; không sửa `~/.codex/config.toml`, sandbox hoặc approval policy.
- Read-only sandbox nghĩa là Codex không chạy được tests ghi `.verification/`, cluster PG hoặc `.next`. Claude chạy tests và đưa **tóm tắt kết quả** (lệnh, số PASS/FAIL) vào prompt; Codex review tĩnh và có thể chạy lệnh chỉ-đọc (`git diff`, `git show`, `rg`). Nếu cần Codex chạy test độc lập, phải được chủ dự án cho phép riêng.
- Output thô lưu ở scratchpad rồi Claude chép nguyên văn vào PHASE-<ID>-REVIEW.md.
- Chạy nền khi lâu; không ghi source trong lúc Codex đang review snapshot.

### Prompt template (tiết kiệm token)

Mỗi prompt gồm:

1. Vai trò: independent reviewer/security/QA, read-only, không sửa file.
2. Snapshot: branch, HEAD, danh sách file thay đổi + SHA-256.
3. Phạm vi cụ thể: file/diff cần đọc và dependency liên quan; **không** đọc toàn repository.
4. Trọng tâm review và các finding cũ cần xác minh lại.
5. Bằng chứng test do Claude chạy (đánh dấu là do Claude chạy, Codex có thể nghi ngờ).
6. Cấm: đọc `.env*`, `.verification/`, `.refactor/`, `supabase/.temp/`, test outputs; truy cập mạng/production; in secret.
7. Định dạng output: bảng findings P0–P3 (file:line, evidence, impact, recommendation, loại), mục "đã xác minh không có vấn đề", giới hạn, verdict APPROVED / CHANGES_REQUESTED / BLOCKED.

## 5. Dữ liệu gửi cho Codex

- Không gửi `.env*`, credentials, tokens, service-role keys, customer data, production URL/dump, nội dung `.verification/`.
- Không đưa secret vào prompt hay command line. Codex đọc file trong repo dưới sandbox read-only; prompt phải cấm rõ các đường dẫn nhạy cảm.
- Synthetic fixtures, migration, schema fingerprint được phép.

## 6. Single writer và snapshot

- Claude giữ quyền ghi mọi lúc; Codex chỉ đọc. Khi Codex đang chạy review, Claude không sửa file trong phạm vi snapshot.
- Trước mỗi vòng review: ghi HEAD + `git status --porcelain` + SHA-256 các file đổi vào báo cáo. Nếu file đổi sau snapshot, kết luận liên quan phải review lại.
- Chủ dự án chỉ có thể mở quyền ghi cho Codex bằng chỉ định rõ; khi đó Claude dừng ghi hoàn toàn.

### 6.1 SOURCE FREEZE (bổ sung 14/12/2026 sau sự cố build Phase 1D)

- Khi Codex review **hoặc** regression đang chạy, không ai sửa source, tests, migration, `package.json`/lockfile hoặc cấu hình build/test. Chỉ được ghi tài liệu báo cáo và file tạm ngoài repo.
- Trình tự bắt buộc: hoàn tất sửa → chụp snapshot (HEAD, `git status --porcelain`, SHA-256 mọi file đổi) → chạy Codex và/hoặc regression → chụp lại snapshot sau khi **tất cả** tác vụ kết thúc → so sánh.
- Snapshot khác nhau ⇒ kết quả test và kết luận review bị ảnh hưởng **không được công nhận**; phải chạy lại trên snapshot mới, và Codex review lại phần bị ảnh hưởng (tính vào giới hạn 3 vòng).
- Nếu phát hiện cần sửa trong lúc tác vụ đang chạy: ghi lại, chờ tác vụ kết thúc (hoặc dừng nó), rồi mới sửa. Không "sửa nhanh" song song.
- Báo cáo phải ghi hash trước/sau và mọi lần chạy bị loại do vi phạm freeze.

## 7. Điểm dừng bắt buộc (chờ chủ dự án)

- Commit, push, merge, deploy, dispatch workflow, đổi GitHub variables/secrets.
- Migration production, truy cập production database, bật activation gate.
- Thay đổi business invariant, authoritative pricing, ledger/locking/idempotency, kiến trúc ngoài phạm vi đã chốt.
- Chuyển sang phase tiếp theo.
- Sau 3 vòng review còn P0/P1.

## 8. Business decisions đã chốt (14/12/2026)

| # | Quyết định | Phase |
| --- | --- | --- |
| D1 | Phase 2A: quản lý voucher V2 **draft**, không migration | 2A |
| D2 | Voucher đã published không được sửa điều khoản; muốn đổi phải tạo voucher mới | 2A (UI), 2C (DB) |
| D3 | Bảo vệ quy tắc bất biến tại database | 2C |
| D4 | Che trạng thái mã chưa phát hành khi khách dò mã | Phase bảo mật tiếp theo |
| D5 | Tối ưu pricing revision và idempotency phía client | 3 |
| D6 | Giữ nguyên quyền lợi và hành vi voucher legacy V1 | Mọi phase |
| D7 | Activation gate tiếp tục OFF | Mọi phase đến khi có quyết định mới |

## 9. Báo cáo

- `docs/promotion-v2/PHASE-<ID>-REPORT.md` — Claude: phạm vi, file, contract, tests (lệnh + số liệu thật), rủi ro, rollback, trạng thái findings.
- `docs/promotion-v2/PHASE-<ID>-REVIEW.md` — mỗi vòng: snapshot, lệnh gọi Codex, output Codex nguyên văn, phần "Claude verification" tách riêng, verdict cuối của Codex.
- Không ghi kết quả test chưa chạy thành PASS; không ghi review chưa chạy thành APPROVED.

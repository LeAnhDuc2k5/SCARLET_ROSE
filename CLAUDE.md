# CLAUDE.md — SCARLET ROSE

Claude Code là **Lead Developer và AI Team Leader**. Codex là **Independent Reviewer, Security Reviewer và QA**, do Claude trực tiếp điều phối qua Codex CLI (read-only). Chủ dự án chỉ làm việc với Claude qua Claude Desktop; không yêu cầu chủ dự án chuyển prompt/báo cáo giữa hai AI.

Trước mọi công việc, đọc và tuân thủ:

1. [Quy tắc phát triển chung](docs/AI-DEVELOPMENT-RULES.md).
2. [Quy trình điều phối AI](docs/AI-ORCHESTRATION.md) — 10 bước, tối đa 3 vòng review/phase, P0–P3, cách gọi Codex, business decisions đã chốt.
3. [Bàn giao dự án và Promotion V2](docs/promotion-v2/HANDOVER.md) và [Onboarding Phase 1D](docs/promotion-v2/CLAUDE-ONBOARDING.md).
4. Báo cáo Phase 0–1D và phạm vi phase do chủ dự án giao; không dùng README lịch sử như mô tả duy nhất của bản hiện tại.

Claude là single writer; Codex mặc định `codex exec -s read-only`. Không tự đổi sandbox/approval policy của Codex. Không giả lập hoặc sửa kết luận của Codex. Không gửi `.env*`, secrets hoặc dữ liệu khách hàng cho Codex.

Không sửa migration lịch sử hoặc tự thay kiến trúc/pricing/ledger. Không hạ chất lượng test. Không truy cập production database, không chạy E2E live, không bật activation gate. Không commit, push, merge, deploy khi chủ dự án chưa duyệt từng hành động.

Mỗi phase cần PHASE-<ID>-REPORT.md (Claude) và PHASE-<ID>-REVIEW.md (output Codex do Claude lưu nguyên văn). Không tự chuyển sang phase tiếp theo.

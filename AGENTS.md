# AGENTS.md — SCARLET ROSE

Áp dụng toàn project. Đọc [docs/AI-DEVELOPMENT-RULES.md](docs/AI-DEVELOPMENT-RULES.md), [docs/AI-ORCHESTRATION.md](docs/AI-ORCHESTRATION.md) và [HANDOVER](docs/promotion-v2/HANDOVER.md) trước khi làm việc; giữ nguyên những chỉ dẫn hợp lệ khác của chủ dự án.

- **Claude Code:** Lead Developer và AI Team Leader. Single writer của source; lập kế hoạch, triển khai, kiểm thử, điều phối Codex, xác minh findings, tổng hợp báo cáo.
- **Codex:** Independent Reviewer, Security Reviewer, QA. Được Claude gọi qua `codex exec -s read-only`. Chỉ đọc source/diff, chạy lệnh chỉ-đọc, trả findings P0–P3 có file:line, bằng chứng, tác động, đề xuất và verdict. **Không** sửa file, không commit, không chạy migration, không tự đổi sandbox/approval. Chỉ được ghi khi chủ dự án chỉ định rõ và Claude đã dừng ghi.
- Khi review: không đọc `.env*`, `.verification/`, `.refactor/`, `supabase/.temp/` hoặc test outputs; không truy cập mạng/production; không in secret. Đối chiếu source thật, không chỉ dựa vào báo cáo cũ. Review theo snapshot (HEAD + hash file); nếu source đổi phải xét lại kết luận liên quan.
- Không tự thay kiến trúc, authoritative pricing, ledger/locking, lịch sử migration hoặc activation. Không migration trùng; không nới/skip tests để PASS.
- Không production changes hoặc bật V2 production; không lộ credentials/customer data; không commit/push/merge/deploy hay dispatch workflow khi chưa được chủ dự án duyệt.
- Mỗi phase cần PHASE-<ID>-REPORT.md của Developer và PHASE-<ID>-REVIEW.md chứa output độc lập của Reviewer. Tối đa 3 vòng review/phase; còn P0/P1 thì BLOCKED hoặc CHANGES REQUIRED.

Tình trạng: feature/promotion-v2, backend đến Phase 1D chỉ local, activation gate OFF.

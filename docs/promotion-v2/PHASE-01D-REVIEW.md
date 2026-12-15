# Phase 1D — Independent Review, Corrective Patch R1/R7 & Checkpoint Verification

Ngày 14/12/2026 (Asia/Saigon). Branch `feature/promotion-v2`, HEAD `112482d4db486e0bad49809b5052a9b4eec62d5a`, working tree chưa commit. Báo cáo hợp nhất của **Claude Code** (Lead Developer: triển khai, kiểm thử, xác minh) và **Codex** (Independent Reviewer, read-only; output 4 vòng chép nguyên văn ở Phụ lục A–D). Phần do Claude viết tách riêng với output Codex.

## 000. Vòng 6 — Final Stabilization (kết luận hiện hành)

Chủ dự án duyệt vòng 6 ngày 14/12/2026, gồm F1, F2, F3, R5-1, regression tests và tài liệu, và được phép sửa component trang chi tiết đơn hàng. Vòng này không tạo migration, không đổi schema, pricing hay ledger, và gate vẫn OFF. Thiết kế chi tiết: [CHECKOUT-LIFECYCLE-DESIGN.md](CHECKOUT-LIFECYCLE-DESIGN.md) §12.

### 000.1 Kết luận

| Hạng mục | Kết quả |
| --- | --- |
| **Final verdict** | **ĐẠT điều kiện dừng: trình Git checkpoint local để chủ dự án duyệt.** Checkpoint local **không** có nghĩa production-ready (§000.7) |
| Codex final review vòng 6 | **APPROVED**: F1, F2, F3, R5-1 FIXED; Q1, Q2, N3, M1, M2, R1, R7, N1, N2 FIXED; không có finding mới P0–P3 (nguyên văn ở Phụ lục G) |
| Regression 15 bước (snapshot r6) | **15/15 PASS**: unit 79/79; typecheck và unused PASS; lint 0 errors / 23 warnings (không tăng); 8 DB suite PASS; E2E fixture **142 passed / 0 failed** (desktop + mobile); build PASS; audit 0 lỗ hổng |
| E2E checkout/cart lặp (dưới freeze, `--retries=0`) | 3 lượt × (settlement, accounts, idempotency, refactor, stock) × desktop + mobile: **92/92, 92/92, 92/92**. Không có lỗi không giải thích được |
| Snapshot integrity | **IDENTICAL** trước và sau regression, E2E lặp và Codex (HEAD, status, SHA-256 137 dòng). Codex tự kiểm 13/13 hash ở đầu và cuối: khớp |
| Migration / gate | 20 file, hash `7f2f7aa0…5222` không đổi; `merchandise_v2_enabled` mặc định false; gate OFF |
| Commit / push / deploy / Phase 2A | Không thực hiện |

### 000.2 Kết quả xử lý

| ID | Trước | Sau | Kiểm chứng |
| --- | --- | --- | --- |
| F1 (P2) | Notice bị xóa ngay khi URL là `/donhang/<id>` | Chỉ trang chi tiết đơn xác nhận, qua `displayedNotice`. Điều kiện: đọc xong cho đúng UID, dòng đúng id và đúng chủ, notice còn mở, UID quan sát khớp, phần tử đã render. Kiểm lại sau commit. Ngữ nghĩa là "đã hiển thị", không phải "đã đọc" | 5 E2E + 14 case unit + 1 unit idempotent |
| F2 (P2) | `waitForTimeout(500)` ×2; test thả response không có barrier; debounce không được điều khiển | Sự kiện `scarlet-rose:checkout-complete` (không mang dữ liệu) và barrier `armCompletion` ở mọi test thả response giữ lại. `page.clock` chứng minh trang đã remount trước khi có lần lưu nào | Không còn `waitForTimeout` trong các spec checkout; không tăng timeout hay retry |
| F3 (P3) | Settlement đã persisted giữ line objects và bị quét mãi | Bản ghi đã xác nhận bị xóa và chỉ giữ tombstone order id. Bản ghi pending, applied hoặc đang retry được giữ nguyên. Không dùng TTL | Unit F3 (lưu lỗi rồi retry rồi xác nhận, sau đó settle lại vẫn no-op) |
| R5-1 (P3) | `favorites` gồm cả ID không còn trong catalog | `favorites` hiển thị được lọc như HEAD (`visibleWishlist`, `useMemo`). Wishlist đã lưu **không** bị cắt (khác HEAD có chủ ý, theo yêu cầu không xóa dữ liệu khi catalog có thể chưa đầy đủ) | Unit + E2E bảo toàn dữ liệu và tách tài khoản |

### 000.3 Test trước và sau

- **Trước sửa (code r5, fixture mới, desktop):** E2E F1 fail 4/5 (đọc lỗi, đọc rỗng, rời trang khi đang tải + phản hồi muộn, đọc trả về sau khi đổi tài khoản: notice đều mất). Test "đơn V2 hiển thị được xác nhận" PASS cả trước lẫn sau.
- **R5-1** không có hiệu ứng nhìn thấy trên UI ở r5, vì mọi nơi dùng `favorites.includes(id)` hoặc lọc theo sản phẩm. Vì vậy E2E R5-1 cũng PASS trên r5; phần lọc được kiểm bằng unit. Codex xác nhận đánh giá này.
- **F2** là finding về chất lượng test, được tái hiện bằng phân tích tĩnh (bằng chứng của Codex r5). Sau sửa, các barrier được Codex xác nhận.
- **Sau sửa:** xem §000.1. Ở bước dev còn thêm 142/0 E2E fixture và 44/44 settlement + accounts.

### 000.4 Files thay đổi ở vòng 6

| File | Thay đổi |
| --- | --- |
| app/features/checkout/request-lifecycle.ts | `displayedNotice`, `CHECKOUT_COMPLETE_EVENT` |
| app/features/checkout/use-checkout.ts | Bỏ xác nhận theo pathname; phát sự kiện hoàn tất trong `finally` |
| app/features/orders/customer-orders.tsx (M, mới vào whitelist) | Xác nhận notice sau commit cho đơn đã hiển thị |
| app/features/orders/use-customer-orders.ts (M, mới vào whitelist) | `readFor` |
| app/features/cart/cart-sync.ts | Tombstone `settled`, settlement chỉ còn 2 pha mở |
| app/features/cart/use-cart.ts | `favorites` đã lọc theo catalog |
| app/features/cart/cart-utils.ts (M, mới vào whitelist) | `visibleWishlist` |
| tests/checkout-cart-settlement.spec.ts | F1 ×5, R5-1, barrier, `page.clock` |
| tests/checkout-accounts.spec.ts | Bỏ 2 `waitForTimeout`, thêm barrier; assertion giữ nguyên |
| tests/support/start-fixture-server.cjs | Endpoint `orders` trả về theo UID yêu cầu (RLS) |
| tests/unit/cart-sync.test.cjs, tests/unit/checkout-lifecycle.test.cjs | Unit F1, F3, R5-1 |

### 000.5 Findings còn mở

Không còn finding P0, P1 hoặc P2 trong phạm vi. Không có hồi quy. Các mục còn lại đều là rủi ro đã hoãn hoặc ngoài phạm vi (class c/d theo Codex):
- Tombstone, cart entry và hàm `clean` theo UID được giữ có chủ ý trong runtime của tab.
- Kiểm UID dựa trên UID đã quan sát (không có tính nguyên tử tức thời giữa các tab).
- "Đã hiển thị" không chứng minh khách đã đọc.
- R2–R6 vẫn deferred.

### 000.6 Production release blockers (giữ nguyên, không xử lý ở vòng 6)

- Recovery checkout bền vững qua reload, đóng tab, khởi động lại trình duyệt (kể cả **V1 gate OFF**).
- Recovery giữa các tab.
- Nhất quán giỏ hàng đa tab; `customer_state` không có version phía server.
- Managed Supabase Auth/PostgREST chưa được kiểm chứng đầy đủ.
- Lịch sử migration production và schema drift chưa được xác minh.
- Các vấn đề bảo mật và tính bất biến của voucher đã publish (R2–R6) đã deferred.

### 000.7 Checkpoint

Trình Git checkpoint local theo [CHECKPOINT.md](CHECKPOINT.md): **72 paths = 21 modified + 51 new**, khớp working tree, quét secret sạch. Chỉ thực hiện stage/commit khi chủ dự án duyệt rõ từng hành động. Không push, merge, deploy hay bắt đầu Phase 2A; không mở vòng 7.

## 00. Vòng 5 — Checkout Lifecycle Stabilization (lịch sử — đã được thay bởi §000)

Chủ dự án duyệt vòng 5 ngày 14/12/2026: sửa Q1, Q2, hồi quy N3 sau một lượt Codex review kiến trúc; không migration, không đổi schema/pricing/ledger, gate OFF, không recovery xuyên reload; đây là vòng cuối được duyệt. Thiết kế chi tiết, bảng chuyển trạng thái, invariants và phản biện kiến trúc: [CHECKOUT-LIFECYCLE-DESIGN.md](CHECKOUT-LIFECYCLE-DESIGN.md).

### 00.1 Kết luận

| Hạng mục | Kết quả |
| --- | --- |
| **Final verdict** | **CHANGES REQUIRED — KHÔNG trình checkpoint.** Regression và E2E lặp đều PASS, không P0/P1, nhưng Codex final review vòng 5 trả **CHANGES_REQUESTED** (F1 P2, F2 P2, F3 P3) và đánh giá **Q1 NOT FIXED completely**; ngoài ra có 1 hồi quy nhỏ do Claude tự phát hiện (R5-1). Điều kiện dừng không đạt. Theo phê duyệt, **không mở vòng 6**. |
| Codex review kiến trúc | **APPROVE_WITH_CHANGES** (A1–A7, đều P2) — Claude đánh giá cả 7 hợp lệ và xử lý trước khi viết code (design doc §9–§10) |
| Codex final review | **CHANGES_REQUESTED**: Q2 FIXED, N3 FIXED, M1/M2/R1/R7/N1/N2 FIXED; **Q1 NOT FIXED completely** (F1); F2 test thiếu barrier; F3 giữ bộ nhớ (Phụ lục F) |
| Regression 15 bước (snapshot r5) | **15/15 PASS** — unit 75/75; typecheck, unused PASS; lint 0 errors / 23 warnings (không tăng); 8 DB suite PASS (pricing incl. INTEGRATION-11); E2E fixture **130 passed / 0 failed** (desktop + mobile); build PASS; audit 0 vulnerabilities |
| E2E checkout/cart lặp (dưới freeze) | 3 lượt × (settlement, accounts, idempotency, refactor, stock) × desktop + mobile, `--retries=0`: **80/80, 80/80, 80/80**. Trước freeze (dev) thêm 3 lượt 80/80. Không có lỗi không giải thích được |
| Snapshot integrity | **IDENTICAL** trước/sau regression + E2E lặp + Codex (HEAD, status, SHA-256 131 dòng). Codex tự kiểm 15/15 hash đầu/cuối: khớp |
| Migration / gate | 20 file, hash `7f2f7aa0…5222` không đổi; activation gate OFF |
| Commit / push / deploy / Phase 2A | Không thực hiện |

### 00.2 Kiến trúc trước / sau

Trước (r4): giỏ hàng tài khoản, debounce lưu 250 ms, settlement (`cartSettled`) và UID dùng khi hoàn tất đều nằm trong state/ref của instance React, trong khi trang `[[...slug]]` remount khi điều hướng client (Codex xác nhận từ mã Next). Hệ quả: Q1 (instance đã unmount vẫn `router.push`), Q2 (đánh dấu settled theo React state, debounce bị hủy khi unmount), N3 (`withoutOrdered` luôn tạo mảng mới → reset debounce → điều hướng làm mất lưu).

Sau (r5): `CustomerCarts` module-level theo UID (revision, ghi tuần tự, retry backoff, token đúng UID, settlement theo đơn pending → applied → persisted); `CheckoutAttempts` giữ notice theo UID tách khỏi attempt; WeakMap payload cuối → line objects; `signedInUid()` fail-closed; hiệu ứng hoàn tất chỉ ở instance mounted của đúng tài khoản, đọc lại session trước và kiểm lại sau `await`. Chi tiết: design doc §8, bảng chuyển trạng thái §8.1, invariants §8.2.

### 00.3 Tái hiện trước khi sửa

- Source lúc bắt đầu vòng 5 trùng snapshot r4 (đối chiếu `snapshot-r5-arch.txt`). 3 E2E failures của r4 (N3 desktop + mobile, "thêm sản phẩm mới" mobile) đã được ghi nhận trên chính snapshot này ở regression r4 (§0.6); vòng 5 không chạy lại riêng chúng trước khi sửa.
- Spec mới `tests/checkout-cart-settlement.spec.ts` chạy trên code r4 (desktop): **7/9 FAIL** — Q1 V1 (unmount + đổi tài khoản), Q1 V2 (remount cùng tài khoản), sửa rồi điều hướng ngay, lưu thất bại được retry, settlement qua nhiều lần lưu lỗi, xóa-rồi-thêm-lại (không có thông báo), nhiều lần remount. 2 test PASS trên r4 (mất response khi lưu; đổi tài khoản khi đang lưu) — giữ làm test chống hồi quy.
- Sau sửa: 9/9 PASS desktop + mobile, mọi lượt.

### 00.4 Phạm vi 14 kịch bản bắt buộc

| # | Kịch bản | Test |
| --- | --- | --- |
| 1 | Success trễ → unmount → đổi tài khoản | settlement spec "Q1: a delayed success after unmount…" (V1) |
| 2 | Success trễ → remount cùng tài khoản | "Q1: a delayed V2 success after a remount…" |
| 3 | Điều hướng trước khi debounce xong | "Q2: a cart edit followed at once by navigation…" (Codex F2: thiếu barrier quyết định) |
| 4 | Lưu giỏ thất bại | "Q2: a failed cart save is retried…" + unit |
| 5 | Lưu thành công nhưng mất response | "Q2: a stored cart save whose response is lost…" + unit |
| 6 | Settlement retry nhiều lần | "Q2: settlement is retried across repeated save failures…" + unit |
| 7 | Thêm sản phẩm mới khi đang checkout | checkout-accounts "a new product added…" (A7: bỏ kỳ vọng điều hướng từ instance đã unmount) |
| 8 | Sửa số lượng khi đang checkout | checkout-idempotency N3 (không đổi) |
| 9 | Xóa rồi thêm lại cùng variant | "N3: a variant deleted and added again…" + unit |
| 10 | Đổi tài khoản khi đang lưu giỏ | "Q2: an account switch while a cart save is in flight…" |
| 11 | Nhiều lần remount | "remounting many times around an order settles it exactly once" |
| 12 | Không request mới khi attempt cũ chưa xong | checkout-idempotency "editing then restoring…", M1 tests |
| 13 | V1 gate OFF | kịch bản 1, M1 tests, "legacy V1 checkout recovers…" |
| 14 | V2 fixture / DB thật | kịch bản 2, idempotency V2 tests, pricing-db INTEGRATION-11 |

Mỗi test settlement kiểm cả giỏ trên UI và giỏ lưu ở fixture backend (đọc bằng token của chính tài khoản), và không có ghi `customer_state` chéo tài khoản. Unit mới: `tests/unit/cart-sync.test.cjs` (13 test). Kỳ vọng N3 trong checkout-idempotency giữ nguyên.

### 00.5 Sổ findings sau vòng 5

| ID | Mức | Nguồn | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- |
| Q1 | P2 | Codex r4 | **NOT FIXED completely** (Codex r5) | Điều hướng từ instance unmount đã sửa; xác nhận đã thấy thông báo vẫn thiếu (F1) |
| Q2 | P2 | Codex r4 | **FIXED** (Codex r5) | Trong ngữ nghĩa "ack cục bộ" |
| N3 | — | r4 regression | **FIXED** (Codex r5; E2E PASS) | |
| F1 | P2 | Codex r5 | **OPEN** — Claude xác nhận hợp lệ | `use-checkout.ts:53` xóa notice chỉ theo pathname `/donhang/<id>`; `customer-orders.tsx:44-49` có thể đang tải/lỗi/không tìm thấy đơn → notice mất trước khi chủ tài khoản thấy đơn; chưa đối chiếu lại session |
| F2 | P2 | Codex r5 | **OPEN** — hợp lệ | Test Q1 V1 thiếu barrier xác nhận client đã xử lý completion khi B đang sở hữu trang; test "sửa rồi điều hướng" không điều khiển đồng hồ debounce. Thêm: `checkout-accounts.spec.ts:260`, `:288` (vòng 4) còn `waitForTimeout(500)` |
| F3 | P3 | Codex r5 | **OPEN** — hợp lệ | Settlement đã persisted, entry và cleaner giữ trong bộ nhớ suốt runtime tab |
| R5-1 | P3 | Claude tự phát hiện | **OPEN** — hồi quy nhỏ | HEAD lọc wishlist tải về theo danh sách sản phẩm (`use-cart.ts:66-67` ở HEAD); `CustomerCarts.load` không lọc wishlist → ID sản phẩm không còn bán có thể ở lại wishlist. Codex nêu cùng điểm trong phần giới hạn |
| L-cat | P3 | Codex r5 (giới hạn) | Ghi nhận | Thay đổi catalog không đối soát lại giỏ đã mở; entry dirty bỏ qua refresh |
| R2–R6 | — | vòng trước | Deferred | Không đổi |

### 00.6 Nguyên nhân kiến trúc của phần chưa đạt

1. **Xác nhận "chủ tài khoản đã thấy đơn" không có tín hiệu tin cậy.** Hook checkout chỉ biết pathname; trạng thái tải đơn nằm trong component `customer-orders` riêng, không phát tín hiệu "đã hiển thị đơn X dưới tài khoản Y". Đóng F1 cần một sự kiện xác nhận từ trang đơn hàng (hoặc thao tác xác nhận rõ của người dùng), kèm đối chiếu session — một thay đổi liên component vượt phạm vi "không mở rộng" của vòng này.
2. **Test race cần barrier quan sát được ở client** (sự kiện completion đã chạy, đồng hồ debounce điều khiển được). Kiến trúc hiện không lộ điểm quan sát nào cho test; thêm chúng cần hook test hoặc `page.clock`, chưa làm trong vòng này.
3. **Giới hạn nền tảng (không sửa được ở client):** `customer_state` không có version phía server nên không bảo đảm thứ tự giữa các tab/ghi mơ hồ; toàn bộ state (attempt, notice, settlement, giỏ dirty) chỉ trong bộ nhớ, mất khi reload.

### 00.7 Production release blockers (độc lập với vòng này, kể cả khi V2 gate OFF)

- Không có recovery bền vững qua reload, đóng tab, khởi động lại trình duyệt, đăng nhập bằng điều hướng cứng hoặc tab độc lập — ảnh hưởng cả **V1 gate OFF** (attempt, notice, settlement và thay đổi giỏ chưa ghi đều mất).
- Nhất quán giỏ đa tab: last-writer-wins; không có version server-side cho `customer_state`; ghi trễ/mơ hồ có thể ghi đè snapshot đã ack.
- F1, F2, F3, R5-1 còn mở; R2–R6 deferred; chưa kiểm chứng trên Supabase Auth/PostgREST thật và chưa đối soát schema production.

### 00.8 Checkpoint

Không trình Git checkpoint. [CHECKPOINT.md](CHECKPOINT.md) cập nhật trạng thái và whitelist (66 paths) chỉ để truy vết. Không stage/commit/push/merge/deploy; không bắt đầu Phase 2A; không mở vòng 6. Các hướng xử lý F1/F2/F3/R5-1 cần chủ dự án quyết định.

## 0. Vòng 4 — Sửa M1/M2 (lịch sử — đã được thay bởi §00)

Chủ dự án duyệt vòng 4 ngày 14/12/2026 với phạm vi: sửa M1 và M2, thêm regression tests, không migration, không đổi schema, pricing engine, ledger hay gate, không bắt đầu Phase 2A. Các mục §1–§11 bên dưới là kết quả vòng 1–3, giữ lại làm lịch sử.

### 0.1 Kết luận

| Hạng mục | Kết quả |
| --- | --- |
| **Final verdict** | **CHANGES REQUIRED.** Không còn P0/P1, nhưng điều kiện dừng chưa đạt: regression E2E FAIL (3 test), N3 hồi quy, và Codex vòng 4 trả CHANGES_REQUESTED với 2 P2. **Không trình checkpoint.** Không mở vòng 5 khi chưa được duyệt |
| Verdict Codex vòng 4 | **CHANGES_REQUESTED**: M1 FIXED, M2 FIXED, R1/R7/N1/N2 FIXED, **N3 NOT FIXED overall**; findings mới Q1 (P2), Q2 (P2) |
| Regression 15 bước (snapshot r4) | **14/15 PASS, E2E fixture FAIL**: 109 passed / 3 failed (N3 desktop + mobile; "thêm sản phẩm mới" mobile) |
| Snapshot integrity | **IDENTICAL** trước và sau Codex + regression (HEAD, status, SHA-256 mọi file đổi). Codex tự kiểm 9 hash đầu/cuối: khớp |
| Activation gate | **OFF**, không đụng |
| Migration | 20 file, không đổi (hash nối chuỗi `7f2f7aa0…5222`) |
| Lint | 0 errors, 23 warnings cũ (không tăng) |
| Commit / push / deploy / Phase 2A | Không thực hiện |

### 0.2 Root cause

- **M1:** `use-checkout.ts` (vòng 3) giữ **một** `attempt` ref dùng chung cho mọi tài khoản. Khi tài khoản B gửi đơn, ref bị ghi đè (dòng 88 cũ). Khi B nhận confirmed failure hoặc thành công, ref bị xóa. Request chưa xác định của A biến mất, A quay lại thì sinh key mới và có thể tạo đơn trùng (cả V1 khi gate OFF). Ngoài ra `placing`/`submitting` cũng dùng chung, nên request đang chạy của A khóa luôn form của B.
- **M2:** trạng thái `reserved` đặt `params: null` và không giữ các payload đã gửi. Nếu request gốc đến muộn và commit, payload thay thế nhận `IDEMPOTENCY_PAYLOAD_MISMATCH` mãi mãi, vì client không còn payload nào khớp với đơn đã tạo.

### 0.3 Tái hiện trước khi sửa (code vòng 3, test mới)

| Test | Kết quả trên code cũ | Ý nghĩa |
| --- | --- | --- |
| `checkout-accounts.spec.ts`, 4 kịch bản M1 (A unknown → B thất bại / B thành công / A và B cùng unresolved / A→B→A→B→A) | **FAIL**: khi A quay lại, nút là "Xác nhận đơn hàng" thay vì "Gửi lại yêu cầu đặt hàng" | Request của A bị mất, tái hiện đúng M1 |
| 2 kịch bản response đến muộn khi đã đổi tài khoản | **FAIL**: form của B bị khóa (`fieldset disabled`) vì request của A đang chạy | Trạng thái gửi dùng chung giữa các tài khoản |
| Phiên kết thúc khi request đang chạy | **FAIL** (timeout) | |
| Thêm sản phẩm mới khi đang đặt | **FAIL**: giỏ còn 2 (giữ nguyên cả dòng đã đặt) | Hành vi cũ không bỏ dòng đã đặt khi giỏ thay đổi |
| N2 trong `checkout-idempotency.spec.ts` (nay yêu cầu khôi phục đơn) | **FAIL**: kẹt ở thông báo "Đơn hàng của bạn", không mở được đơn | Tái hiện đúng M2 |

Cách đổi tài khoản trong test giống thực tế: một tab khác của cùng trình duyệt đăng xuất rồi đăng nhập. Supabase Auth phát session mới tới tab checkout qua BroadcastChannel, tab đó không reload. Đăng nhập ngay trong tab checkout sẽ gọi `window.location.replace('/')` (reload), thuộc giới hạn reload ở §0.8.

### 0.4 Kiến trúc request state theo UID

| Thành phần | Thiết kế |
| --- | --- |
| `CheckoutAttempts` (module-level, [request-lifecycle.ts](../../app/features/checkout/request-lifecycle.ts)) | `Map<uid, attempt>` cộng khóa theo từng UID. `update(uid, …)` từ chối lưu attempt của UID khác. Hook đọc qua `useSyncExternalStore`. Store sống qua đổi tài khoản và remount trang, mất khi reload |
| Attempt | `{uid, key, status: sending / unknown / reserved / existing / succeeded, ambiguous, exists, params, sent[], order, cartSettled, notify}` |
| Gửi theo đúng tài khoản ([service.ts](../../app/features/checkout/service.ts)) | Trước **mỗi** lần gửi: `accessTokenFor(uid)` chỉ trả token nếu session hiện tại là của đúng UID; nếu không, request **không được gửi** và attempt giữ nguyên. Token đó được gắn cố định vào header `Authorization` của RPC (supabase-js không ghi đè header đã có), nên đổi phiên giữa lúc kiểm tra và lúc gửi không thể làm request đi dưới phiên khác |
| Xử lý response | Chỉ cập nhật attempt của UID đã gửi và đúng key. Hiệu ứng UI (thông báo, điều hướng) chỉ chạy khi UID đó còn đăng nhập. **Q1 cho thấy điều kiện này chưa đủ sau remount** |
| Đăng xuất / đổi tài khoản | Không xóa attempt nào. Khi A đăng nhập lại, trạng thái `unknown` hoặc `existing` của A hiện lại cùng nút "Gửi lại yêu cầu đặt hàng". Form bỏ validate HTML khi đang gửi lại, vì payload gửi lại là bản đóng băng |
| Dữ liệu nhạy cảm | Chỉ giữ trong bộ nhớ trang; không log; không dùng email để phân lập |

### 0.5 Giải pháp recovery (M2)

- `beginSend` ghi payload vào `sent[]` **trước** khi request rời trang.
- `IDEMPOTENCY_PAYLOAD_MISMATCH` chứng minh đã có đơn cho (UID, key), nên attempt chuyển sang `existing` (`exists=true`). Từ đây chỉ **thành công** mới kết thúc attempt; confirmed failure, unknown hay mismatch đều giữ `existing`.
- Recovery gửi lại một lần các payload khác trong `sent[]` (mới nhất trước). Mỗi payload đều từng được gửi, và key đã sở hữu một đơn nên server chỉ trả đơn đó hoặc từ chối: **không thể tạo đơn mới** (Codex vòng 4 xác nhận theo SQL: lookup ở 1C:324/333, 1D:283–288, UNIQUE ở v08:9).
- `place_order_v09` trả `QUOTE_REVISION_REQUIRED` chỉ khi key đã sở hữu đơn V2 (1D:262). Lỗi này được coi là `existing_request` cho lần gửi V1; với V2 vẫn là `unknown`.
- Không tạo key mới để thoát lỗi. Nếu recovery chưa tìm được đơn (ví dụ do lỗi mạng), khách vẫn ở `existing` và có thể bấm gửi lại hoặc kiểm tra "Đơn hàng của bạn".

### 0.6 Kết quả test sau sửa (snapshot r4, chạy dưới SOURCE FREEZE)

| Bước | Kết quả |
| --- | --- |
| Unit | **PASS** 62/62 (lifecycle viết lại cho API mới; test `sameLines` thay bằng `withoutOrdered`; test gắn token mới trong `pricing-contract.test.cjs`) |
| Typecheck / unused / lint | **PASS** (lint 0 errors / 23 warnings cũ) |
| promotion / voucher-rules (26) / redemption (30) / admin / admin-auth / community / variants DB | **PASS** |
| pricing-db | **PASS** 52 case, gồm **INTEGRATION-11** trên PostgreSQL thật: commit payload gốc; payload thay thế cùng key → MISMATCH; V1 cùng key → `QUOTE_REVISION_REQUIRED`; gửi lại payload gốc → cùng order id. Số order/items/ledger/claims, stock, usage/budget **không đổi**. Cùng key dưới tài khoản khác là request độc lập (đơn riêng, user_id riêng) |
| **E2E fixture** (9 spec, desktop + mobile) | **FAIL — 109 passed / 3 failed**. FAIL: N3 "cart edits made while an order is in flight survive its success" (desktop + mobile: kỳ vọng giỏ 2, thực tế 1); "a new product added while the order is in flight stays in the cart" (mobile: kỳ vọng 1, thực tế 2). PASS gồm toàn bộ kịch bản M1 (đổi tài khoản, response muộn hai chiều, phiên hết hạn khi đang gửi, A và B cùng unresolved, A→B→A→B→A), M2/N2 recovery tới đúng order id, R1, N1, V1 gate OFF và 70 test cũ |
| Build | **PASS** |
| npm audit | **PASS** 0 vulnerabilities |

Ở các lần chạy phát triển trước khi đóng băng, N3 và "thêm sản phẩm mới" có lúc PASS, có lúc FAIL. Lần chạy chính thức trên snapshot r4 FAIL nên **không được công nhận là PASS**.

**Phân tích của Claude về hồi quy N3** (suy luận từ code, chưa kiểm chứng bằng test riêng):
- Ở vòng 4, việc xóa dòng đã đặt chuyển sang effect `withoutOrdered`. Hàm này luôn trả **mảng mới** kể cả khi không xóa gì (giỏ đã đổi số lượng).
- Mảng mới làm `setCart` đổi state, nên debounce lưu giỏ 250ms của `useCart` bị khởi động lại.
- `router.push` sang trang đơn hàng làm trang `[[...slug]]` remount và hủy timer, nên lần sửa số lượng không được lưu và trang mới tải lại giỏ cũ.
- Vòng 3 trả lại đúng tham chiếu cũ nên không gặp lỗi. Đây cùng họ với **Q2** của Codex.

### 0.7 Sổ findings sau vòng 4

| ID | Mức | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| M1 | P1 | **FIXED** (Codex v4) | Map theo UID, khóa và kiểm tra quyền sở hữu; regression E2E PASS |
| M2 | P2 | **FIXED** (Codex v4) | Lưu `sent[]`, recovery; E2E N2 mở đúng order id; INTEGRATION-11 |
| R1 | P1 | **FIXED trong phạm vi attempt còn trong bộ nhớ** (Codex v4) | Reload/đóng tab vẫn là giới hạn |
| R7, N1, N2 | — | **FIXED** (Codex v4) | |
| N3 | P2 | **NOT FIXED overall** (Codex v4) và **E2E hồi quy** | Xem Q1, Q2 và §0.6 |
| **Q1** | **P2** | **OPEN — Claude xác minh VALID** | `currentUid` là ref theo instance hook (`use-checkout.ts:28`). Instance đã unmount không nhận cập nhật auth nên vẫn giữ A; response thành công muộn của A có thể `router.push` sang URL đơn của A khi B đang đăng nhập, và tắt thông báo cho A (`:136–143`). Không lộ dữ liệu đơn (RLS), nhưng điều hướng của B bị tác động. Lỗi này đã có từ vòng 3 (cùng kiểu so sánh ref) |
| **Q2** | **P2** | **OPEN — Claude xác minh VALID** | `cartSettled` được đánh dấu (hoặc attempt bị xóa) ngay khi xóa dòng trên client, trước khi giỏ được lưu thật (`use-checkout.ts:38–41`; debounce 250ms trong `use-cart.ts:99–105`). Remount trước khi lưu xong thì dòng đã đặt quay lại giỏ và có thể bị đặt lại bằng key mới |
| R2–R6 | P2 | DEFERRED | Theo D2–D5 |

**Quan sát ngoài phạm vi (có sẵn, chưa xử lý):** `useCart` lưu giỏ theo kiểu last-writer-wins giữa các tab. Tab khác mở cùng tài khoản có thể ghi đè giỏ bằng bản cũ; test cô lập điều này bằng cách cho tab phụ một trang trống sau khi đăng nhập. Ngoài ra, sửa giỏ rồi chuyển trang trong vòng 250ms có thể mất thay đổi. Cả hai cần đánh giá riêng, không thuộc M1/M2.

### 0.8 Giới hạn production readiness

- Attempt chỉ nằm trong bộ nhớ trang. **Reload, đóng tab, khởi động lại trình duyệt**, đăng nhập ngay trong tab checkout (code login gọi `window.location.replace`) và các tab độc lập đều **không** giữ hay chia sẻ request chưa xác định. Lần đặt sau sẽ sinh key mới và có thể tạo đơn trùng. Đây là **điều kiện cần xử lý trước khi triển khai checkout lên production** (kể cả V1 khi gate OFF), không chỉ trước khi bật V2. Theo D5 thuộc Phase 3.
- **Không** tuyên bố idempotency hoàn chỉnh khi chưa có recovery xuyên phiên trình duyệt.
- Q1, Q2 và hồi quy N3 còn mở.
- Fixture không mô phỏng PostgREST/Auth managed, timeout gateway hay drift schema production: UNVERIFIED. INTEGRATION-11 chạy tuần tự, không phải race đồng thời thật (Codex v4).

### 0.9 Đề xuất (chưa thực hiện — vòng 5 cần chủ dự án duyệt)

- **Q1:** hủy mọi hiệu ứng UI khi instance hook đã unmount (cờ mounted) và kiểm tra lại UID của session hiện tại trước khi điều hướng. Thêm E2E: request thành công muộn → remount → đổi tài khoản.
- **Q2 + N3:** `withoutOrdered` trả lại đúng tham chiếu cũ khi không xóa gì. Chỉ đánh dấu `cartSettled`/xóa attempt **sau khi** giỏ được lưu thành công, kèm thử lại hoặc đối soát qua remount. Thêm E2E: điều hướng trước khi debounce chạy, lưu giỏ thất bại; kiểm tra cả giỏ đã lưu và UI sau remount.
- Phạm vi dự kiến: `use-checkout.ts`, `request-lifecycle.ts`, có thể thêm một callback lưu giỏ từ `use-cart.ts`, cùng tests. Không migration, không đụng DB hay gate.

### 0.10 Checkpoint

**Không trình checkpoint.** [CHECKPOINT.md](CHECKPOINT.md) đã cập nhật danh sách path (62 = 15 modified + 47 new; mới thêm `tests/checkout-accounts.spec.ts`) để dùng khi được duyệt sau này.

## 1. Kết luận vòng 3 (lịch sử — đã được thay bởi §0)

| Hạng mục | Kết quả |
| --- | --- |
| **Final verdict** | **BLOCKED** — còn 1 P1 (M1) sau vòng review 3/3. Không trình Git checkpoint. Không mở vòng 4 khi chưa được chủ dự án duyệt |
| Verdict Codex | Vòng 1 CHANGES_REQUESTED → Vòng 2 CHANGES_REQUESTED → Vòng 3 **BLOCKED** |
| R7 (P3) | **FIXED** (Codex vòng 2 và 3 xác nhận) |
| R1 (P1) | **NOT FIXED overall** theo Codex vòng 3: luồng mất response → tính lại → gửi lại đã đúng; còn lỗ hổng khi đổi tài khoản (M1) |
| N1 (P1), N2 (P1), N3 (P2) | **FIXED** (Codex vòng 3); N2 "fixed for a retained UID/key" |
| Còn mở | **M1 (P1)**, **M2 (P2)**; R2–R6 DEFERRED theo business decisions |
| Regression cuối (snapshot r3) | **PASS 15/15 bước** (unit 59/59, E2E fixture 96/96, pricing-db 51 case, build, audit 0) |
| Snapshot integrity | Hash trước = sau cho cả Codex vòng 3 và regression cuối (**IDENTICAL**) |
| Activation gate | **OFF** (không đụng; pricing-db xác nhận default OFF trên DB replay sạch) |
| Migration | 20 file, không file nào thay đổi |
| Commit / push / deploy | Không thực hiện |

**Lưu ý:** E2E 26/26 của bộ idempotency PASS **không** đủ để đóng P1 — Codex vòng 3 tìm ra M1 là kịch bản test chưa phủ.

## 2. Diễn biến các vòng

| Vòng | Snapshot | Kết quả Codex | Hành động của Claude |
| --- | --- | --- | --- |
| 1 | Snapshot gốc (105 file) | CHANGES_REQUESTED: R1 P1, R2–R6 P2, R7 P3 | Xác minh tất cả VALID; chủ dự án chọn phương án A (sửa R1 + R7) |
| 2 | Sau bản vá đầu (khóa request + payload đóng băng khi unknown; parser R7) | CHANGES_REQUESTED: R7 FIXED; R1 partial; N1 P1, N2 P1, N3 P2 | Xác minh N1–N3 VALID; sửa bằng quy tắc "reserved key", phân loại lại lỗi trước lookup, completion theo UID/cart hiện tại |
| 3 | snapshot r3 (hash ở §6) | **BLOCKED**: N1/N2/N3/R7 FIXED; M1 P1, M2 P2 | Xác minh M1, M2 VALID. Dừng theo giới hạn 3 vòng |

## 3. Root cause R1

Diff Phase 1D thêm vào `use-checkout.ts` dòng `if (error.refreshQuote) { setQuote(null); request.current = null; }`. Request key chỉ giữ trong bộ nhớ và không gắn với payload/revision đã gửi:

1. Gửi đơn với key K, revision R. Server commit (trừ stock, ghi ledger) nhưng response bị mất → client giữ K.
2. Khách bấm "Tính tổng": quote mới có revision R′ ≠ R, vì stock đã giảm (stock nằm trong facts của revision) hoặc qua cửa sổ 5 phút.
3. Gửi lại K + R′ → backend thấy đơn K đã có nhưng revision khác → `IDEMPOTENCY_PAYLOAD_MISMATCH` (refreshQuote=true) → client **xóa K**.
4. Tính lại và gửi với key K2 mới → **đơn thứ hai**, trừ stock và chiếm redemption/quota/budget lần hai.

Ngoài ra, hiệu ứng reset theo `[uid, cart, coupon, products]` xóa key mỗi khi giỏ thay đổi, kể cả sửa rồi khôi phục. Backend đúng contract (INTEGRATION-09). Lỗi chỉ ở client. Đường V2 không thể xảy ra khi gate OFF; đường V1 không dính bước 3 (fingerprint V1 không chứa revision), nhưng M1 ảnh hưởng cả V1.

## 4. Corrective patch

### 4.1 Files

| File | Thay đổi |
| --- | --- |
| `app/features/checkout/request-lifecycle.ts` (mới) | Vòng đời request thuần: phân loại kết quả (`placementOutcome`), `nextPlacement`/`afterPlacement`, payload deep-frozen, so sánh cart |
| `app/features/checkout/use-checkout.ts` | Dùng lifecycle; không xóa key khi chưa xác định; completion chỉ áp dụng cho UID hiện tại; xóa cart bằng functional update chỉ khi cart còn đúng nội dung đã đặt |
| `app/features/checkout/checkout-page.tsx`, `app/features/storefront/store-content.tsx` | Prop `unresolved`; nút "Gửi lại yêu cầu đặt hàng"; nút vẫn bật khi chưa xác định dù quote đã bị xóa |
| `app/features/commerce/voucher-rules.ts` | R7: nhận `PUBLISHED` chỉ khi `can_apply=false` và quota/budget `NOT_CONFIGURED` (đúng contract validator 1B:186-192) |
| `tests/checkout-idempotency.spec.ts` (mới) | 13 kịch bản browser (×2 desktop/mobile = 26) |
| `tests/support/start-fixture-server.cjs` | Mô phỏng contract request-claim: tra key trước, fingerprint + revision, trừ stock, đếm redemption, revision theo stock + window; endpoint `/__checkout_ledger`, `/__advance_pricing_window`, `/__fail_next_placement` |
| `tests/pricing-database.cjs` | INTEGRATION-09 (chuỗi R1 trên PostgreSQL thật), INTEGRATION-10 (R7 với validator thật) |
| `tests/unit/checkout-lifecycle.test.cjs` (mới), `tests/unit/voucher-rules.test.cjs`, `package.json` (thêm file unit) | Unit cho phân loại, chuyển trạng thái, đóng băng payload, R7 |

Không migration, không sửa pricing engine/ledger/schema, không đụng gate, không assertion cũ nào bị xóa/nới (test cũ duy nhất liên quan `{activation_code:'PUBLISHED'}` với `can_apply:true` vẫn phải throw và vẫn throw).

### 4.2 Request lifecycle sau khi sửa

| Trạng thái | Ý nghĩa | Gửi tiếp |
| --- | --- | --- |
| idle (null) | Chưa gửi | Payload mới từ quote hiện tại, key mới |
| sending | Đang gửi; chặn double submit đồng bộ | — |
| unknown | Kết quả chưa xác định (mất kết nối/timeout/transport, lỗi chưa biết, conflict, lỗi phân quyền trước lookup, `IDEMPOTENCY_PAYLOAD_MISMATCH`) | **Chỉ** gửi lại đúng request đóng băng (key, payload, revision); bỏ qua quote mới, cart, mã, form |
| reserved | Key từng ambiguous, payload vừa gửi bị server xác nhận thất bại | Payload mới nhưng **cùng key** |
| succeeded | Server trả order id | Kết thúc; điều hướng và xóa cart nếu cart không đổi |
| confirmed failure | Lỗi nghiệp vụ phát sinh sau khi tra key không có đơn (hoặc do chính payload bất biến), và key chưa từng ambiguous | Kết thúc; key mới cho lần sau |

Cơ sở an toàn: cả hai RPC khóa `(uid, request)` rồi tra đơn **trước** mọi kiểm tra giá/stock/voucher; `orders UNIQUE(user_id, request_id)` nên một key không bao giờ sở hữu hai đơn (Codex vòng 3 xác nhận cho cùng UID/K).

## 5. Kết quả test trước và sau

### 5.1 Trước sửa (client cũ, cùng test mới)

| Bộ | Kết quả | Ý nghĩa |
| --- | --- | --- |
| `checkout-idempotency.spec.ts` (10 test, desktop) | **6 FAIL / 4 PASS** | Test "lost response → Recalculate → resubmit" ghi nhận **2 đơn** trong ledger fixture (key và revision khác nhau) — tái hiện đúng R1. Kịch bản quote hết hạn, sửa/khôi phục giỏ, mismatch đều lộ việc đổi request |
| unit | 50 PASS / **1 FAIL** (test R7 mới) | Parser từ chối `PUBLISHED` |
| pricing-db | INTEGRATION-09 **PASS** (backend đúng), INTEGRATION-10 **FAIL** | R7 reproduced trên validator thật |

Các test N1/N2/N3 được thêm sau vòng 2 nên không có lần chạy "trước sửa" trên client gốc. Vòng 2 Codex xác nhận lỗi bằng phân tích tĩnh.

### 5.2 Sau sửa — regression cuối trên snapshot r3

| Bước | Lệnh | Kết quả |
| --- | --- | --- |
| Unit | `npm run test:unit` | **PASS** 59/59 |
| Typecheck / unused | `npm run typecheck`, `npm run check:unused` | **PASS** |
| Lint | `npm run lint` | **PASS** 0 errors, 23 warnings cũ (không tăng; file mới 0 warning) |
| Foundation / Rules / Ledger | `test:promotion-db`, `test:voucher-rules-db`, `test:redemption-db` | **PASS** (RULE 26/26, LEDGER 30/30) |
| Pricing | `npm run test:pricing-db` | **PASS** 51 case: PRICE 17 + CHECKOUT 24 + INTEGRATION 10 (gồm 09, 10); replay sạch 20 migrations, gate mặc định OFF |
| Admin / Admin auth / Community / Variants | `test:*-db` | **PASS** |
| E2E fixture | 6 spec cũ + `checkout-idempotency.spec.ts`, desktop + mobile, `playwright.fixture.config.ts` | **PASS 96/96** (70 cũ + 26 mới). Không chạy `test:e2e` live |
| Build | `npm run build`, SUPABASE URL/key synthetic qua process env | **PASS** |
| npm audit | `npm audit --json` | **PASS** 0 vulnerabilities |

INTEGRATION-09 (PostgreSQL thật) chứng minh: một lần đặt tạo đúng +1 order, +3 items, +1 ledger, +1 claim; stock mỗi variant −1; usage/budget = 1 lượt/discount gốc. Quote lại có revision khác; gửi K + revision mới → `IDEMPOTENCY_PAYLOAD_MISMATCH`. Gửi lại K + revision gốc 3 lần → cùng order id, các số đếm/stock/usage không đổi; user có đúng 1 đơn.

## 6. Snapshot integrity và sự cố quy trình

| Lần đo | Kết quả |
| --- | --- |
| Vòng 1: trước/sau Codex + regression song song | IDENTICAL (105 file) |
| Vòng 3: snapshot r3 trước khi chạy Codex + regression; snapshot sau khi cả hai xong | **IDENTICAL** (HEAD, status, SHA-256 mọi file đổi). Codex vòng 3 cũng tự xác nhận hash đầu/cuối khớp |
| Hash r3 chính | `use-checkout.ts c5cc6c15…7bcd`, `request-lifecycle.ts 0d1a07ad…1081a77`, `checkout-idempotency.spec.ts 9cf563eb…3d7f`, `checkout-lifecycle.test.cjs a9d5285c…7d641d7f` |

**Sự cố (Claude):** regression sau bản vá đầu chạy song song khi Claude đang sửa `use-checkout.ts` cho N1–N3. Bước build của lần đó **FAIL** do lỗi TypeScript tạm thời trong file đang sửa. Lần chạy đó **không được công nhận**. Toàn bộ kết quả ở §5.2 lấy từ lần chạy lại trên snapshot r3 đã đóng băng. Đã bổ sung quy tắc SOURCE FREEZE vào [AI-ORCHESTRATION.md](../AI-ORCHESTRATION.md) để tránh lặp lại.

## 7. Sổ findings

| ID | Mức | Nguồn | Trạng thái | Ghi chú |
| --- | --- | --- | --- | --- |
| R1 | P1 | Codex v1 | **OPEN** (theo Codex v3) | Luồng chính đã sửa; M1 là phần còn lại |
| R2 | P2 | Codex v1 (=F1) | DEFERRED | D2 (UI 2A) + D3 (DB 2C) |
| R3 | P2 | Codex v1 (=F5) | DEFERRED | D5 → Phase 3 |
| R4 | P2 | Codex v1 (=F6+) | DEFERRED | D4 → phase bảo mật; che cả pricing và validator |
| R5 | P2 | Codex v1 (=F7) | DEFERRED | Phase 2A |
| R6 | P2 | Codex v1 (=F8) | DEFERRED | Phase 2A |
| R7 | P3 | Codex v1 | **CLOSED** | Codex v2, v3 FIXED; unit + INTEGRATION-10 |
| N1 | P1 | Codex v2 | **CLOSED** | Codex v3 FIXED |
| N2 | P1 | Codex v2 | **CLOSED** (cùng UID/key) | Codex v3 FIXED; M1 là đường khác làm mất reservation |
| N3 | P2 | Codex v2 | **CLOSED** | Codex v3 FIXED |
| **M1** | **P1** | Codex v3 | **OPEN — VALID** | Claude xác minh: một slot attempt duy nhất (`use-checkout.ts:88` ghi đè). A có request unknown → đổi sang B trong cùng tab → B gửi và nhận confirmed failure → slot bị xóa → quay lại A thì sinh key mới → có thể tạo đơn trùng cho A. Ảnh hưởng cả V1 khi gate OFF. Unit test uid hiện tại không lưu attempt của B nên bỏ sót |
| **M2** | P2 | Codex v3 | **OPEN — VALID** | Trạng thái `reserved` bỏ payload gốc (`request-lifecycle.ts:77`). Nếu request gốc commit muộn, payload thay thế bị `IDEMPOTENCY_PAYLOAD_MISMATCH` và kẹt vĩnh viễn ở unknown. An toàn (không tạo đơn trùng) nhưng không có lối thoát trong trang ngoài reload |

## 8. Kiểm tra đặc biệt theo yêu cầu chủ dự án

| Kiểm tra | Kết quả | Bằng chứng |
| --- | --- | --- |
| Request đến server muộn | **Đạt cho cùng UID** | E2E N2 (giữ request gốc, retry bị từ chối, request gốc commit sau → lần đặt tiếp dùng cùng key → server báo đơn đã tồn tại; ledger 1 đơn). Codex v3: N2 FIXED |
| Retry sau khi mất response | **Đạt** | E2E lost response ×1, ×2, quote hết hạn, đổi revision; INTEGRATION-09 |
| Thay đổi quyền / phiên đăng nhập | **CHƯA ĐẠT** | Quyền trước lookup: N1 FIXED. **Đổi tài khoản trong cùng tab: M1 (P1) mở**. Hết phiên (`Vui lòng đăng nhập`, PGRST301) giữ trạng thái unknown (unit) |
| Request ID và payload bất biến | **Đạt khi unknown**; có điều kiện khi reserved | Payload deep-frozen (unit); E2E so khớp từng body. Ở trạng thái reserved, payload mới được phép nhưng **cùng key** (thiết kế cho N2); M2 là hệ quả |
| Cart thay đổi trong lúc đặt hàng | **Đạt** | E2E N3: tăng số lượng khi request đang chạy → sau thành công giỏ vẫn còn 2 |
| Không xóa nhầm sản phẩm mới thêm | **Đạt** (theo thiết kế, test phủ trường hợp đổi số lượng) | Functional update xóa cart chỉ khi `sameLines` với payload đã đặt; thêm dòng mới làm cart khác nên không bị xóa. E2E riêng cho "thêm sản phẩm mới": **UNVERIFIED** |
| Không trùng order/redemption/stock deduction | **Đạt cho cùng UID/key; CHƯA ĐẠT với M1** | INTEGRATION-09; E2E ledger fixture; Codex v3 xác nhận SQL an toàn cho cùng UID/K |
| Reload / đóng tab | **Giới hạn — chưa giải quyết** | Trạng thái chỉ trong bộ nhớ. Reload, đóng tab, khởi động lại trình duyệt hoặc unmount làm mất request unknown; lần đặt sau sinh key mới và có thể tạo đơn trùng. Theo D5 thuộc Phase 3 |

## 9. Giới hạn idempotency còn lại

Không tuyên bố đã giải quyết toàn bộ client idempotency:

1. **M1** — đổi tài khoản trong cùng tab làm mất attempt của tài khoản trước (P1, mở).
2. **M2** — trạng thái reserved không khôi phục được khi request gốc commit muộn; người dùng kẹt tới khi reload (P2, mở).
3. Reload, đóng tab, khởi động lại trình duyệt, chuyển route full reload: mất toàn bộ trạng thái (Phase 3, D5).
4. Fixture browser không mô phỏng concurrency/quota của DB. Lỗi bơm (`/__fail_next_placement`) xảy ra trước bước tra key, nên test mismatch chỉ chứng minh client giữ key, không chứng minh khôi phục mismatch thật (Codex v2).
5. Hành vi managed Supabase (PostgREST/Auth/gateway timeouts), drift schema production: UNVERIFIED.

## 10. Đề xuất cho vòng 4 (lịch sử — đã thực hiện, xem §0)

- **M1:** lưu attempt theo từng UID (map uid → attempt) thay vì một slot. Request của tài khoản B không được ghi đè hay xóa attempt của A. Thêm regression "A unknown → B gửi và thất bại → A gửi lại vẫn dùng K".
- **M2:** giữ lịch sử các payload đã gửi dưới key K. Khi nhận `IDEMPOTENCY_PAYLOAD_MISMATCH`, gửi lại lần lượt các payload cũ (mỗi payload đều từng được gửi nên an toàn) để lấy order id đã tồn tại, rồi kết thúc attempt. Thêm E2E đi tiếp sau mismatch tới trang đơn hàng.
- Phạm vi: chỉ `request-lifecycle.ts`, `use-checkout.ts` và tests; không migration/DB/gate. Sau đó regression đầy đủ trên snapshot đóng băng và Codex vòng 4.

## 11. Checkpoint (vòng 3, lịch sử)

**Không trình checkpoint** vì điều kiện dừng chưa đạt (còn P1). Danh sách path hiện tại (61 = 15 modified + 46 new) được cập nhật trong [CHECKPOINT.md](CHECKPOINT.md) để dùng khi được duyệt sau này. Không stage/commit/push.

---

# Phụ lục

Phụ lục A–D là output Codex **nguyên văn** từ file `-o` của mỗi lần gọi `codex exec -s read-only --ephemeral`. Phụ lục A2 là phần Claude xác minh vòng 1 (đã có trước đó).

## Phụ lục A — Codex vòng 1 (nguyên văn)

## Summary

Reviewed `feature/promotion-v2` at HEAD `112482d4db486e0bad49809b5052a9b4eec62d5a`, including the uncommitted source. Status and SHA-256 hashes of the 14 primary files matched at the beginning and end.

**One P1 client retry defect found.** The backend pricing, ledger, quota locking, and revision binding appear sound on static inspection. The onboarding report understates client recovery risk and misses a validator/parser mismatch. No P0 bypass was identified.

Citation aliases below refer to files in `supabase/migrations/`:

- **B:** `20261210182426_promotion_v2_phase1b_rules.sql`
- **C:** `20261211022500_promotion_v2_phase1c_ledger.sql`
- **D:** `20261212164455_promotion_v2_phase1d_pricing.sql`

## Findings

| ID | Severity | Type | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| R1 | **P1** | Confirmed bug | `app/features/checkout/use-checkout.ts:37`, `:69`, `:72`; `app/features/commerce/pricing-contract.ts:91`; D:285 | Order with key K/revision R commits but its response is lost. Clicking **Calculate** obtains R′ because the committed order changed stock (D:135). Submitting K/R′ returns `IDEMPOTENCY_PAYLOAD_MISMATCH`; the client clears K. Recalculating and submitting creates K₂ and another order, where limits permit. No reload or cart edit is required. | Duplicate COD orders, stock deductions, and redemptions during recovery from an uncertain response. | Preserve the original attempt’s key **and complete payload/revision** until its outcome is resolved. Do not automatically discard the key on an idempotency mismatch. Add a stateful lost-response → recalculate → retry regression. |
| R2 | P2 | Risk | D:40; B:74; `20261202022014_shipping_promotions_v09.sql:19` | Publication guard covers INSERT and UPDATE **of lifecycle**. Password Admin can directly update published amounts, scope, dates, ownership, and targets without publishing again. Limit guards only protect committed usage floors. | Live terms can change outside trusted publication. Historical snapshots remain protected. | Enforce the chosen immutable-published policy in an approved additive change, covering coupon fields and targets. Treat the currently scheduled enforcement as outstanding. |
| R3 | P2 | Risk | D:112, D:135, D:166; `app/features/checkout/checkout-page.tsx:116` | Revision includes exact stock and a fixed five-minute window deadline. An overlapping purchase changes the revision even when sufficient stock and identical prices remain. The UI neither displays expiry nor refreshes automatically. | Campaign contention can produce repeated `QUOTE_CHANGED` failures. | Measure contention and add expiry/requote UX. Any relaxation of revision binding requires separate approval. |
| R4 | P2 | Confirmed bug | D:103, D:105, D:109; B:184; `app/features/commerce/pricing-contract.ts:59` | Known public draft codes yield distinguishable state responses. The separately exposed validator also returns lifecycle/condition information without the pricing gate. | Authenticated callers can discover unpublished campaign codes and configuration states. | Normalize customer-facing prepublication failures across **both** RPC paths; retain private-owner parity. |
| R5 | P2 | Confirmed bug | `app/features/commerce/commerce-admin.tsx:78`; B:22 | New coupons default to V2/draft, while the table displays status solely from `active`. | An unusable draft appears enabled to operators. | Display version, lifecycle, and actual availability separately. |
| R6 | P2 | Confirmed bug | `app/features/commerce/use-commerce-admin.ts:44`; `app/lib/format.ts:5` | Reading and writing dates use the browser timezone. `PROMOTION_ADMIN_TIME_ZONE` is unused. | An Admin outside Vietnam can schedule a different instant from the intended Vietnam time. | Apply explicit Vietnam-time conversion in both directions and label the timezone. |
| R7 | P3 | Confirmed bug | B:192; D:70; `app/features/commerce/voucher-rules.ts:46` | A published V2 coupon without limits or unsupported features returns `activation_code='PUBLISHED'`. The parser rejects that value. | The exported `validateVoucherRules()` service rejects a valid backend response. No current UI caller was found. | Align the eligibility contract/parser with published V2 responses, preserving the distinction from authoritative pricing availability. |

**Coverage:** `tests/pricing-database.cjs:85` verifies retrying the original backend revision. `tests/unit/pricing-contract.test.cjs:34` verifies service error mapping. Neither covers R1’s hook-level recovery sequence.

## Verification of F1–F12

| ID | Codex verdict | Severity | Evidence/notes |
|---|---|---|---|
| F1 | **CONFIRMED** | P2 | D:40 and B:74 permit published-term/target edits. Trigger execution depends on lifecycle appearing in the UPDATE target list, not necessarily its value changing. See R2. |
| F2 | **CONFIRMED** | P3 | D:29 requires the trusted owner session and role. App publication is intentionally unavailable; this is a future workflow gap, not a Phase 1D bypass. |
| F3 | **CONFIRMED** | P3 | D:101, D:105, D:109 reject Admin, disabled gate, and unpublished coupons. No Admin draft-pricing endpoint exists in the reviewed implementation. |
| F4 | **CONFIRMED** | P3 | C:40 and D:10 revoke ledger/gate access. No aggregate reporting endpoint was found. Intentional access boundary; future reporting gap. |
| F5 | **CONFIRMED** | P2 | D:112, D:135, D:166 bind stock/window facts. Availability impact is credible but unmeasured. See R3. |
| F6 | **PARTIALLY CONFIRMED** | P2 | State disclosure is confirmed, including through B:184. However, pricing checks draft lifecycle before schedule, so drafts return `NOT_PUBLISHED`, rather than their schedule status. Infrastructure rate limiting was not verified. |
| F7 | **CONFIRMED** | P2 | `commerce-admin.tsx:78` ignores version/lifecycle; B:22 defaults new rows to V2/draft. |
| F8 | **CONFIRMED** | P2 | `use-commerce-admin.ts:44` and `format.ts:5` use browser-local time; the Vietnam timezone constant has no application consumer. |
| F9 | **CONFIRMED** | **P1** | Memory/reset behavior is real. R1 demonstrates a stronger failure involving recalculation and automatic key clearing, without reload or cart mutation. |
| F10 | **CONFIRMED** | P3 | D:220 raises `PRICING_SNAPSHOT_MISMATCH`; `pricing-contract.ts:83` maps it to unavailable with `refreshQuote=false`. No normal-input route to that invariant failure was established. Preserve diagnostics; automatic key reset would require care. |
| F11 | **CONFIRMED** | P3 | `20261201154131_customer_accounts_v06.sql:3` defines profiles without email. No application email-to-UID lookup endpoint was found. |
| F12 | **CONFIRMED** | P2 | D:49, D:63, D:253, D:262 use textual function replacement with partial baseline checks. Rollout drift risk exists; no incorrect replacement was found in this snapshot. |

The onboarding report’s blanket idempotency “pass” and “no new High” conclusion should be revised. Phase 1D’s reported test counts remain **unverified**, although their major suite counts and scenarios are represented in test source.

## Areas checked with no issue found

Static inspection found no issue in these reviewed paths:

- **Pricing:** DB-derived effective prices; positive numeric half-up rounding; fixed/maximum/eligible caps; deterministic largest-remainder allocation; pre-voucher shipping threshold; zero-benefit rejection. D:74, D:119, D:140, D:146.
- **Reservation and concurrency:** placement acquires UID/coupon/inventory locks before fresh evaluation; reserve recomputes and compares quote/header/items; quota and budget count `RESERVED` plus `CONFIRMED`. C:49; D:150, D:219, D:276.
- **Ledger lifecycle:** immutable snapshots/claims, restricted state transitions, confirmation without double counting, cancellation release and stock restoration within the transaction. C:98, C:106, C:233, C:365.
- **Backend idempotency:** existing V2 requests bind fingerprint and revision before gate/expiry evaluation; legacy retries cannot replay V2 orders. D:262, D:283.
- **Permissions/gate:** private table revokes, restricted helper execution, empty search paths, default-off gate, and no identified client/GUC/Admin REST activation bypass. D:4, D:24, D:325.
- **Legacy behavior:** V1 floor/caps/shipping and community verified-owner/single-use/cancellation behavior remain on the legacy path. D:189; B:118.

## Limitations

- Read-only review only: no files changed, tests/builds/migrations run, network access, production access, or forbidden artifacts read.
- Concurrency outcomes were assessed from SQL and test source, not reproduced.
- Managed Auth/PostgREST behavior, deployed ACL/schema drift, infrastructure controls, and broader writer deadlocks remain unverified.
- Snapshot anchors, SHA-256: D `C36572C3F04F6AF1820359B4417255F46765CA51A7EF28703E23E4E107C1990D`; onboarding `41444C5B815B5A600E59978BDFCED759BB62F7599C0D0296AFA87706ADD6A165`.

## Verdict

**CHANGES_REQUESTED.** Resolve R1’s uncertain-response recovery defect and verify it with a stateful regression before accepting checkout integration. Correct the parser mismatch and update the onboarding conclusions/severities; explicitly track the remaining deferred risks. The inspected backend protections are substantial, but historical test reports do not establish current snapshot execution or production readiness. APPROVED would not authorize commit or deployment.

## Phụ lục A2 — Claude verification từng finding (đối chiếu source thật)

| ID | Codex | Claude | Bằng chứng xác minh | Xử lý đề xuất |
| --- | --- | --- | --- | --- |
| **R1** | P1 | **VALID, P1 tiềm ẩn** | `use-checkout.ts:58` giữ key K; `:72` đặt `request.current = null` khi `refreshQuote`. `calculate()` (`:28-48`) không reset key nhưng thay `quote` bằng revision mới. Backend `pricing_place_order` (1D:285-289): đơn K đã tồn tại mà `p_quote_revision` khác revision đã claim → `IDEMPOTENCY_PAYLOAD_MISMATCH` (refreshQuote=true) → client xóa K → lần đặt sau tạo key mới, đơn thứ hai. Revision đổi vì đơn đầu đã trừ stock (stock nằm trong `facts`, 1D:135) hoặc qua cửa sổ 5 phút. `git diff` xác nhận dòng `request.current = null` do Phase 1D thêm. **Phạm vi:** chỉ đường V2 (`quote_version === 2`). `pricing_quote` (1D:181-191) chỉ đi V2 khi coupon `rules_version=2`, và engine từ chối khi gate OFF (`V2_DISABLED`, 1D:105) hoặc chưa published (1D:109). Đơn không mã/V1/community đi `place_order_v09`, retry cùng payload vẫn trả đơn cũ. ⇒ Không xảy ra được khi gate OFF (D7), nhưng **phải sửa trước khi bật gate**. | Cần quyết định chủ dự án (§6) |
| R2 | P2 | VALID (= F1) | Guard 1D:40 chỉ trên `update of lifecycle`; policy `admin_coupon_update` cho phép sửa điều khoản published | Đã chốt D2 (UI 2A không cho sửa) + D3 (DB 2C) |
| R3 | P2 | VALID (= F5) | `facts` gồm `stock` (1D:135); window 5 phút | Đã chốt D5 → Phase 3 |
| R4 | P2 | VALID (= F6, mở rộng) | Codex bổ sung đúng: validator riêng (1B:184) cũng lộ trạng thái, không qua gate. Draft trả `NOT_PUBLISHED` trước kiểm lịch (1D:109) | Đã chốt D4 → phase bảo mật; phải che **cả hai** RPC |
| R5 | P2 | VALID (= F7) | `commerce-admin.tsx:78` chỉ dựa `active` | Phase 2A |
| R6 | P2 | VALID (= F8) | `use-commerce-admin.ts:44`, `format.ts:5` theo timezone trình duyệt | Phase 2A |
| R7 | P3 | VALID | 1B:192 trả `upper(lifecycle)` = `PUBLISHED`; `voucher-rules.ts:46` danh sách `activation` không có `PUBLISHED`. `rg validateVoucherRules app` không thấy caller UI | Sửa khi phase đầu tiên dùng validator (2B preview) hoặc kèm fix R1 nếu được duyệt |

**Điều chỉnh onboarding:** chấp nhận nhận xét của Codex. Kết luận "Idempotency: Đạt" và "không có Critical/High mới" trong CLAUDE-ONBOARDING.md §3–§4 bị thay bởi báo cáo này: idempotency **backend** đạt; **client** có P1 R1. F9 nâng từ Low lên **P1** (gộp vào R1). F6 là PARTIALLY CONFIRMED (draft trả `NOT_PUBLISHED`, không lộ lịch). Severity F2/F3/F4/F10/F11 = P3, F1/F5/F7/F8/F12 = P2 theo Codex. Bản onboarding giữ nguyên làm lịch sử (đã nằm trong snapshot được review).

### A2.2 — Regression local do Claude chạy trên snapshot này

Chạy tuần tự, ngày 14/12/2026, trên snapshot ở §2. Native PG = `embedded-postgres` loopback, dữ liệu synthetic, không `.env`/remote.

| Bước | Lệnh | Kết quả |
| --- | --- | --- |
| Unit | `npm run test:unit` | **PASS** 50/50, 0 fail |
| Typecheck | `npm run typecheck` | **PASS** |
| Unused | `npm run check:unused` | **PASS** |
| Lint | `npm run lint` | **PASS** 0 errors, 23 warnings cũ (không tăng) |
| Foundation | `npm run test:promotion-db` | **PASS** 14 checks (audit 13 scenarios, race 1 redemption, full chain replay) |
| Rules | `npm run test:voucher-rules-db` | **PASS** RULE 26/26 + legacy/community |
| Ledger | `npm run test:redemption-db` | **PASS** LEDGER 30/30 + multi-session locks |
| Pricing | `npm run test:pricing-db` | **PASS** PRICE 17 + CHECKOUT 24 + INTEGRATION 8 = 49/49; replay 20 migrations, gate mặc định OFF; 13 audit scenarios |
| Admin | `npm run test:admin-db` | **PASS** |
| Admin auth | `npm run test:admin-auth-db` | **PASS** |
| Community | `npm run test:community-db` | **PASS** |
| Variants | `npm run test:variants-db` | **PASS** |
| E2E fixture | `npx playwright test <6 specs> --config=playwright.fixture.config.ts --project=desktop --project=mobile` | **PASS** 70/70 (không chạy `test:e2e` live) |
| Build | `npm run build` với SUPABASE URL/key synthetic qua process env | **PASS** |
| npm audit | `npm audit --json` | **PASS** 0 vulnerabilities |

| Hạng mục | Trạng thái |
| --- | --- |
| Hook-level test cho R1 (mất response → tính lại → retry) | **UNVERIFIED** — chưa có test; Codex xác nhận coverage thiếu |
| Concurrency thực tế | PASS trong native multi-session tests; Codex chỉ review tĩnh |
| Managed Supabase (Auth/PostgREST/advisors), schema drift production | **UNVERIFIED** (ngoài phạm vi, không truy cập production) |
| Supabase advisors | **BLOCKED** từ 1D (CLI stack experimental), không chạy lại |



## Phụ lục B — Codex vòng 2 (nguyên văn)

## Summary

**R1 is partially fixed; R7 is fixed. Two P1 issues and one P2 issue remain.**

HEAD and all 10 supplied SHA-256 hashes matched and remained stable on recheck. Review was read-only; no tests, builds, migrations, network access, or file changes occurred.

SQL references below:

- **B:** `supabase/migrations/20261210182426_promotion_v2_phase1b_rules.sql`
- **C:** `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql`
- **D:** `supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql`

## Findings

| ID | Severity P0-P3 | Type | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| N1 | **P1** | Confirmed classification defect | `app/features/checkout/request-lifecycle.ts:27`, `:40`, `:47`; `app/features/checkout/use-checkout.ts:95`; D:272; C:317 | `NOT_ELIGIBLE` and the legacy Admin-account message are classified as confirmed failures. Both RPCs reject an Admin **before locking or looking up the request key**. A customer order can commit, lose its response, and subsequently return this rejection if the account gains an Admin role. The client then discards its existing key. These checks depend on mutable authorization, not the frozen payload. | An existing order is incorrectly treated as absent. Removing the role and requoting permits a second order under a new key. | Classify these prelookup authorization failures as unknown. Audit the whitelist against every reachable raise site; add a committed-order → authorization change → retry regression. |
| N2 | **P1** | Confirmed race in recovery protocol | `app/features/checkout/use-checkout.ts:60`, `:95`, `:96`; D:283, `:299`, `:314` | A retry’s locked empty lookup proves no order exists **at that instant**. It does not terminate an earlier request delayed before acquiring the lock. Example: original K becomes unknown; retry K fails `QUOTA_NOT_AVAILABLE`; the client clears K; another order releases quota; delayed original K commits; the customer requotes and submits K2. Usage is excluded from the pricing revision (D:150–168), so the delayed original can still have a valid revision within its window. Failed attempts leave no terminal claim. | Duplicate orders, stock deductions and redemptions despite identical retries and correct database locking. | After an unknown outcome, retain K on mutable business failures unless all outstanding sends are conclusively terminated. A conservative client fix can remain within scope; add a delayed-original/overtaking-retry regression. |
| N3 | **P2** | Confirmed stale-state race | `app/features/checkout/use-checkout.ts:84`, `:89`, `:90` | Success compares `cart` captured **before** `await` with the frozen request. If the drawer changes the cart during that send, the comparison still succeeds and clears the current cart. If UID changes while sending, the same callback can clear the newly loaded account’s cart and navigate to the previous account’s order. The drawer remains editable during placement (`app/features/storefront/store.tsx:111`). | Lost cart edits; account-switch completion affects the wrong account’s UI/cart. | Check current UID/scope before applying completion effects and compare against current cart state, using a functional update or current-state reference. Test delayed success with cart edits and an account switch. |

## Status of round-1 findings

| Finding | Status | Evidence |
|---|---|---|
| R1 | **NOT FIXED — partial correction** | The original committed-response-loss → Recalculate → retry trace now preserves the frozen key/payload/revision (`request-lifecycle.ts:55`; `use-checkout.ts:60`). Mismatch no longer clears the attempt. N1/N2 still allow unsafe retirement of an unresolved request. |
| R2 | **UNCHANGED-DEFERRED** | Publication guard remains limited to lifecycle updates (D:40); target policies lack published-state restrictions (B:74). |
| R3 | **UNCHANGED-DEFERRED** | Revision still binds exact stock and window expiry (D:112, D:135, D:166); checkout does not display expiry (`checkout-page.tsx:149`). |
| R4 | **UNCHANGED-DEFERRED** | Pricing and validator still expose distinguishable campaign states (D:105, D:109; B:184). |
| R5 | **UNCHANGED-DEFERRED** | Admin status still depends only on `active` (`app/features/commerce/commerce-admin.tsx:78`). |
| R6 | **UNCHANGED-DEFERRED** | Date conversion still uses browser timezone (`app/features/commerce/use-commerce-admin.ts:44`; `app/lib/format.ts:5`). |
| R7 | **FIXED** | Parser explicitly accepts `PUBLISHED` only with `can_apply=false` and both limits `NOT_CONFIGURED` (`voucher-rules.ts:48`, `:58`). Unknown activation values remain rejected. Unit negatives cover invalid combinations (`tests/unit/voucher-rules.test.cjs:13`); INTEGRATION-10 uses the real validator (`tests/pricing-database.cjs:122`). |

## Remaining limitations

- **Useful regression coverage:** `loseResponses()` processes the request before dropping its response (`tests/checkout-idempotency.spec.ts:37`). The recalculation test explicitly checks that the revision changed (`:81`), so it credibly targets the original R1 defect. Double-submit protection is synchronous (`use-checkout.ts:79`).
- **Fixture boundaries:** Existing-key replay is modeled at `tests/support/start-fixture-server.cjs:264`, but there is no database concurrency/quota model. Failure injection precedes lookup (`:261`); mismatch tests inject an error without creating the existing order implied by that error. They establish client key retention, not faithful mismatch recovery.
- **INTEGRATION-09 is meaningful sequential backend evidence:** it asserts one order/claim/redemption, exact stock deductions, unchanged usage/budget, rejection of the revised payload and successful original retries (`tests/pricing-database.cjs:109–120`). It does **not** exercise a delayed original or client recovery races.
- Recovery state remains memory-only (`use-checkout.ts:25`). Reload/unmount/close/restart loses it; UID changes can discard it (`:30`). Returning to the original account can therefore generate a new key.
- V1 RPC selection and revision omission remain intact (`app/features/checkout/service.ts:15`). The V1 lost-response test checks identical requests (`tests/checkout-idempotency.spec.ts:191`).
- Reported execution results were not independently run or verified. Full regression completion remains unverified.

## Verdict: CHANGES_REQUESTED

Resolve N1 and N2 before accepting the recovery protocol; correct N3 and cover the missing delayed-response/account-switch cases. R7 is acceptable. Activation remaining OFF does not establish checkout correctness.

APPROVED would not authorize commit, deployment, or production activation.

## Phụ lục C — Codex vòng 3 (nguyên văn)

## Summary

Reviewed HEAD `112482d4db486e0bad49809b5052a9b4eec62d5a`. All four supplied SHA-256 hashes matched at the beginning and end. Twenty migration files are present.

**One P1 account-switch defect remains; one P2 recovery dead end is confirmed.** For a retained `(uid, K)`, the reserved-key rule is sound against the inspected SQL.

SQL references below:

- **C:** `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql`
- **D:** `supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql`

## Findings

| ID | Severity P0-P3 | Type | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| M1 | **P1** | Confirmed bug | `app/features/checkout/use-checkout.ts:25`, `:86`, `:88`, `:105`; `app/features/checkout/request-lifecycle.ts:67` | There is one attempt slot. A’s K commits with a lost response. Switch to B without reloading the checkout; B submits and receives a confirmed failure. B’s send overwrites A’s attempt, and its failure clears the slot. Switching back to A permits K2. The account test at `tests/unit/checkout-lifecycle.test.cjs:52` never stores B’s resulting attempt, so it misses this sequence. | Duplicate orders and stock deductions for A; duplicate V2 redemption/quota/budget consumption where allowed. **V1 is also affected with gate OFF.** | Retain unresolved/reserved attempts separately by UID. Add an A unknown → B placement failure → A retry regression proving A still uses K. |
| M2 | **P2** | Confirmed recovery defect | `app/features/checkout/request-lifecycle.ts:68`, `:77`, `:78`; `app/features/checkout/use-checkout.ts:119`; `tests/checkout-idempotency.spec.ts:230` | An ambiguous original payload is discarded when the attempt becomes reserved. If that original subsequently commits, the replacement payload gets `IDEMPOTENCY_PAYLOAD_MISMATCH`; it then becomes the frozen unknown request forever. Recalculate cannot replace it. Switching from a V2 original to a V1 replacement can similarly loop on `QUOTE_REVISION_REQUIRED`. The N2 browser test stops at the error message. | The customer cannot complete recovery or start another purchase through this checkout instance. Checking Orders does not clear the attempt. Reload/remount loses its protection. | Retain previous payloads so an existing order can be recovered using its matching request, or provide an explicitly designed reconciliation flow. Test recovery beyond the first mismatch and document terminal states. Do not automatically generate a fresh key. |

## Status of R1, R7, N1, N2, N3

| ID | Status | Evidence |
|---|---|---|
| R1 | **NOT FIXED overall** | Ordinary lost-response/recalculate recovery preserves the frozen request (`request-lifecycle.ts:68`), but M1 still loses its key during account switching. |
| R7 | **FIXED** | `app/features/commerce/voucher-rules.ts:42`, `:48`, `:58` accepts `PUBLISHED` with the required non-applying contract; regression assertions exist at `tests/unit/voucher-rules.test.cjs:13`. |
| N1 | **FIXED** | `NOT_ELIGIBLE` and the legacy Admin rejection are excluded from confirmed failures (`request-lifecycle.ts:42`, `:49`, `:61`). This matches their pre-lookup positions at C:317 and D:272. |
| N2 | **FIXED for a retained UID/key** | Confirmed failure after ambiguity reserves K (`request-lifecycle.ts:77`); the next payload reuses it (`:69`). M1 remains a separate way to lose that reservation; M2 affects recovery. |
| N3 | **FIXED for the reported stale-success cases** | `use-checkout.ts:109` guards cart clearing/navigation by current UID; `:113` compares the latest cart through a functional update. The cart-edit scenario is represented at `tests/checkout-idempotency.spec.ts:252`. |

**R2–R6:** DEFERRED and outside this corrective scope; this review does not close them.

## Remaining limitations

- **Same-key SQL safety:** C:321–334 and D:276–288 serialize placement and resolve existing orders before writes. `supabase/migrations/20261202014324_orders_inventory_v08.sql:9` enforces `UNIQUE(user_id,request_id)`. Delayed originals, replacement payloads, V1/V2 crossover, mismatches and revision-required errors cannot create two committed orders under the same UID/K. Stock, ledger and claim writes remain transactional (C:341–354; D:303–315); rejected sends roll back their effects.
- Double submission remains guarded synchronously by `submitting.current` (`use-checkout.ts:62`, `:87`). No additional ordinary V1 regression was identified statically.
- M2 preserves safety by refusing a fresh key, but its permanent recovery state lacks a documented customer exit. The existing memory/reload limitation at `docs/promotion-v2/PHASE-01D-REPORT.md:179` does not describe this new dead end.
- No files were changed; no tests, builds, migrations, network or production access occurred. Claude’s reported results were not independently executed or verified. The full regression was still pending in the supplied evidence.

## Verdict

**BLOCKED.** M1 leaves a P1 unresolved after the final review round. M2 also requires correction or an explicit recovery decision. No commit, push, merge, deploy or activation authorization is granted.

## Phụ lục D — Codex vòng 4 (nguyên văn)

## Summary

**M1’s attempt-overwrite defect and M2’s payload-recovery dead end are fixed. Two P2 defects remain in completion handling across remounts.** N3 is therefore not fully resolved.

Static review only. No files changed; no tests, builds, migrations, network or production access occurred.

## Snapshot check

- Branch: `feature/promotion-v2`
- HEAD at start/end: `112482d4db486e0bad49809b5052a9b4eec62d5a`
- **All nine supplied SHA-256 hashes matched at start and end**, including every listed source/test file.
- **20 migration files** present; their individual hashes were unchanged during this review. No prior-round migration hash manifest was supplied for historical comparison.
- No freeze violation detected in the checked files. Claude’s reported test results and full-regression completion were not independently verified.

## Findings

| ID | Severity P0-P3 | Type | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| Q1 | **P2** | Confirmed stale-callback defect | `app/features/checkout/use-checkout.ts:28`, `:136`, `:142`, `:143`; `app/features/cart/use-cart.ts:46` | A submits; navigate to another storefront page, unmounting the submitting hook; switch to B; release A’s successful response. The old hook no longer receives auth updates, so its `currentUid` remains A. Its guard passes, it clears A’s notification and pushes A’s order URL into B’s current page. | A late response changes another account’s navigation and suppresses A’s return notification. This also affects V1 with gate OFF. No cross-account order-data disclosure is established. | Disable UI completion effects after unmount, and verify current account ownership before navigation. Preserve the shared success record for the mounted account owner. Add delayed-success → remount → account-switch coverage. |
| Q2 | **P2** | Confirmed cart-settlement race | `app/features/checkout/use-checkout.ts:38`, `:40`, `:41`; `app/features/cart/use-cart.ts:65`, `:99`, `:105` | A success is consumed by removing ordered lines locally, immediately marking `cartSettled=true` or deleting the attempt. Persistence waits 250 ms. Navigate/remount before that timer fires: cleanup cancels the save. The next page reloads the old server cart, but settlement is already marked complete, so the ordered lines remain. A failed save produces the same persistence gap. | Already ordered lines reappear within the same open tab and can be submitted under a fresh key. The claimed remount-safe cart cleanup is incomplete. | Retain account-owned settlement work until persistence succeeds, with retry/reconciliation across remounts. Test navigation before the debounce fires and a failed cart save; verify both stored cart and remounted UI. |

## Status of M1, M2, R1, R7, N1, N2, N3

| ID | Status | Evidence |
|---|---|---|
| M1 | **FIXED — original overwrite defect** | Per-UID map, lock and ownership check: `app/features/checkout/request-lifecycle.ts:140`, `:146`, `:151`. B’s result cannot retire A’s attempt. Regression sequence exists at `tests/checkout-accounts.spec.ts:164`. Q1 separately affects late UI completion. |
| M2 | **FIXED** | Sent payloads survive replacement (`app/features/checkout/request-lifecycle.ts:108`); existing-order recovery tries them (`:95`, `:102`), and only success ends an existing attempt (`:117`, `:118`). Hook recovery is at `app/features/checkout/use-checkout.ts:129`. N2 now requires the delayed original’s exact order ID: `tests/checkout-idempotency.spec.ts:233`, `:237`. |
| R1 | **FIXED within the retained in-memory attempt** | Unknown retries use the frozen payload (`app/features/checkout/request-lifecycle.ts:96`); recalculation does not replace it. The regression explicitly obtains a changed revision before recovery: `tests/checkout-idempotency.spec.ts:81`. |
| R7 | **FIXED** | `PUBLISHED` is accepted with the required non-applying contract at `app/features/commerce/voucher-rules.ts:48`, `:58`; negative coverage remains at `tests/unit/voucher-rules.test.cjs:15`. |
| N1 | **FIXED** | Mutable prelookup authorization failures remain unknown: `app/features/checkout/request-lifecycle.ts:65`, `:89`. This matches the Admin checks at `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql:317` and `supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql:272`. |
| N2 | **FIXED** | Ambiguous keys remain reserved after confirmed failure and are reused: `app/features/checkout/request-lifecycle.ts:119`, `:97`. Recovery retains their earlier payloads. |
| N3 | **NOT FIXED overall** | Functional cart removal preserves added/changed lines (`app/features/checkout/use-checkout.ts:40`; `app/features/checkout/request-lifecycle.ts:127`), but Q1 permits cross-account navigation after remount, and Q2 loses cleanup across remounts. |

**R2–R6:** DEFERRED under the existing business decisions; outside this corrective scope and not closed here.

## Remaining limitations

- **Authentication pinning is sound for account ownership.** `app/features/checkout/service.ts:16` checks the session UID; `:25` pins its token. Installed SDK code clones request headers and preserves an explicit Authorization header: `node_modules/@supabase/postgrest-js/dist/index.mjs:73`, `:1203`; `node_modules/@supabase/supabase-js/dist/index.mjs:115`. A subsequent session switch cannot substitute B’s token. An expired pinned token can fail, leaving the attempt protected.
- **Existing-order recovery is safe under the inspected SQL.** Legacy revision-required detection occurs inside existing-order lookup at `supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql:262`. V2 lookup returns/rejects before writes at `:283`, `:287`, `:288`; legacy does likewise at `supabase/migrations/20261211022500_promotion_v2_phase1c_ledger.sql:324`, `:333`. Recovery therefore cannot create another committed order for that UID/key. Uniqueness also applies at `supabase/migrations/20261202014324_orders_inventory_v08.sql:9`.
- Per-UID locking is synchronous, snapshots return stable stored references, and the request loop unlocks in `finally`: `app/features/checkout/request-lifecycle.ts:143`, `:146`; `app/features/checkout/use-checkout.ts:131`.
- **Tests meaningfully target M1/M2, with limits.** Account tests exercise application hooks and browser auth transitions against a fixture backend. INTEGRATION-11 uses real PostgreSQL and checks recovery without additional stock/usage effects (`tests/pricing-database.cjs:126`, `:135`), but is sequential rather than a real delayed-request race.
- Replacing `sameLines` with `withoutOrdered` assertions is appropriate to the changed behavior (`tests/unit/checkout-lifecycle.test.cjs:31`). The N2 expectation is stronger. Exact round-3 test copies were unavailable for a complete assertion-by-assertion comparison.
- The helper’s blank landing page deliberately excludes competing storefront cart writers (`tests/checkout-accounts.spec.ts:68`); it does not establish multi-tab cart consistency. The current delayed-response account test keeps the submitting hook mounted (`:252`), missing Q1.
- Attempts remain memory-only: reload, tab closure and browser restart lose protection (`app/features/checkout/request-lifecycle.ts:135`). Independent tabs also do not share this store.
- V1/V2 RPC selection remains intact (`app/features/checkout/service.ts:23`). Gate defaults remain OFF in source (`supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql:6`). Managed Auth/PostgREST behavior, production drift and production readiness remain unverified.

## Verdict

**CHANGES_REQUESTED.** M1 and M2’s original mechanisms are corrected, but Q1 and Q2 leave completion handling incomplete. No commit, push, merge, deploy or activation authorization is granted.

## Phụ lục E — Codex review kiến trúc vòng 5 (nguyên văn)

Nguồn: codex-1d-r5-arch.md (`codex exec -s read-only --ephemeral`). Cũng có trong CHECKOUT-LIFECYCLE-DESIGN.md §9.

````markdown
## Summary

**The proposed module store is an appropriate scoped solution, but its auth, persistence and notification guarantees need revision before implementation.**

Static review of `feature/promotion-v2`, HEAD `112482d4db486e0bad49809b5052a9b4eec62d5a`. All 18 recorded source/test/design hashes remained unchanged during review. No files changed; no tests, builds, migrations or network access occurred. Historical r4 equivalence relies on the supplied freeze statement; its complete hash manifest was not supplied.

## Answers 1–7

### 1. Diagnosis and remount claim

**Confirmed, with a qualification: pathname changes affecting the catch-all segment remount the subtree; search-parameter changes alone do not necessarily remount it.**

`Store` lives inside the page rather than a persistent layout (`app/[[...slug]]/page.tsx:31`; `app/layout.tsx:31`). It creates both hooks (`app/features/storefront/use-storefront.ts:16`, `:18`).

Installed Next code constructs dynamic segment identity from the slug value, includes that value in the React state key, and recreates the tree when that key changes:

- `node_modules/next/dist/shared/lib/router/utils/get-dynamic-param.js:87`
- `node_modules/next/dist/client/components/router-reducer/create-router-cache-key.js:17`
- `node_modules/next/dist/client/components/layout-router.js:398`, `:510`

The optional router state-preservation feature defaults OFF (`node_modules/next/dist/server/config-shared.js:198`); `next.config.ts:2` does not enable it.

The three defects follow from mismatched ownership/lifetimes:

- **Q1:** completion checks an instance UID ref, with no mounted guard (`app/features/checkout/use-checkout.ts:28`, `:136`).
- **Q2:** settlement is consumed before persistence (`app/features/checkout/use-checkout.ts:40`, `:41`).
- **N3:** `withoutOrdered` always allocates an array; cart persistence is debounced and cancelled on cleanup (`app/features/checkout/request-lifecycle.ts:126`; `app/features/cart/use-cart.ts:99`, `:105`).

Remounting exposes these defects; failed writes and account changes can expose related failures without remounting.

### 2. Module-level customer cart store

**Sound for continuity within one browser runtime, subject to the changes below.** Per-UID state, immutable mutations, pinned tokens, serialized writes, independent retries and retained settlements address the actual lifetime mismatch (`docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:23`–`:43`).

Header pinning is supported: PostgREST clones the request headers, and Supabase preserves an explicit Authorization header (`node_modules/@supabase/postgrest-js/dist/index.mjs:73`; `node_modules/@supabase/supabase-js/dist/index.mjs:115`).

A persistent layout/provider is an alternative, but would still require per-UID pending work, persistence ownership and settlement tracking. Flushing on unmount or awaiting a save before success navigation does not cover arbitrary navigation, account switches and failed writes.

The proposed store is therefore a reasonable small architectural change. It is **not** a cross-tab consistency mechanism.

### 3. Object-identity settlement

**Correct under an explicit immutable-line contract:**

| Current line | Settlement |
|---|---|
| Original, unchanged object | Remove |
| Quantity edited into a new object | Preserve |
| Newly added object | Preserve |
| Deleted line | Nothing to remove |
| Deleted and re-added equivalent line | Preserve |

Current add/edit operations generally preserve this distinction (`app/features/cart/cart-utils.ts:8`, `:9`; `app/features/cart/cart-lines.tsx:72`).

Three details require correction:

1. **Map the final frozen payload.** `nextSends` freezes the builder result, and `freezePlacement` creates a different payload and different line objects (`app/features/checkout/request-lifecycle.ts:97`, `:167`). A WeakMap keyed by the raw builder result will miss during sending/recovery. Associate the final payload with the original store references.
2. **Preserve identity for actual no-ops.** Decrementing quantity at one currently allocates a new object despite leaving quantity unchanged (`app/features/cart/cart-lines.tsx:59`). Literal identity settlement would preserve that unchanged ordered line.
3. **Refresh must reuse only current matching objects, one-for-one.** Historical object interning could incorrectly reconnect a deleted/re-added line to its original identity.

Remount alone preserves references with the proposed module store. Recovery also preserves final payload identity through `sent[]` (`app/features/checkout/request-lifecycle.ts:102`, `:108`). Refresh that changes a line legitimately loses its old identity; settlement should conservatively preserve it.

Settlement is idempotent only if the per-order applied/completed record survives retries and attempt replacement. Missing reference metadata must never silently become “settlement persisted.”

### 4. Synchronous UID and completion effects

**Sufficient for the original unmounted-callback defect; insufficient for the stronger cross-tab guarantee as written.**

A module listener holds the **last delivered auth state**, not necessarily the currently persisted session. The SDK saves session storage before notifying subscribers; other tabs receive notifications asynchronously (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2063`, `:189`). Browser session reads use cookies (`node_modules/@supabase/ssr/dist/main/cookies.js:94`, `:134`).

Consequently, a placement response can arrive after another tab changes cookies but before this tab receives the auth event. A synchronous check followed by `router.push` does not close that gap. Cookie-sharing storefront origins also require attention: customer cookies span the domain, whereas BroadcastChannel delivery is origin-scoped (`app/lib/auth-cookies.ts:11`).

Required behavior:

- Initialize auth observation fail-closed, respecting `authReady`.
- Reconcile persisted session ownership at completion, then recheck mounted status, instance ownership and auth generation after awaits.
- Keep auth callbacks synchronous; schedule SDK-dependent work outside them.
- Explicitly scope I5 to locally observed/reconciled identity. Absolute atomicity between another tab’s cookie change and navigation cannot be promised.

Pinned cart operations and `(uid, order)` settlement can keep A’s response away from B’s cart. Notification safety needs a separate change: **calling `router.push` is not proof that A saw the order.** Current code clears notification before pushing (`app/features/checkout/use-checkout.ts:142`, `:143`). Preserve notification until owner-visible display or explicit acknowledgement.

### 5. Persistence confirmation and backend limits

**A local acknowledgement watermark is achievable; authoritative server-version persistence is not.**

The backend stores only `user_id`, `cart` and `wishlist`, with ownership RLS and no revision (`supabase/migrations/20261201154131_customer_accounts_v06.sql:7`, `:24`). The service performs an unconditional full-row upsert (`app/features/cart/service.ts:15`).

A successful response can acknowledge the exact immutable snapshot associated locally with `sentRev`. The server need not echo that local number. This supports the narrower statement:

> A write containing the settlement was acknowledged.

It does **not** prove that settlement remains the latest server state:

- Lost responses are ambiguous; they do not prove server processing stopped.
- A delayed older write can commit after an acknowledged newer write.
- Another tab can overwrite both cart and wishlist.
- An already dispatched A-token write may complete after sign-out/account switch. Its result must update only A’s entry.
- New dispatches without an eligible A session must remain pending.

The design already acknowledges these limitations (`docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:112`, `:113`), but they must qualify I9/I12.

There is also a no-op contradiction: a loaded entry starts with `rev=persistedRev=0`; settlement removing nothing can immediately satisfy the watermark without any write (`docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:70`, `:85`, `:86`). Define this as “no persistence needed,” or require a separate acknowledgement barrier.

**If guaranteed ordering across ambiguous writes/tabs is required, report it BLOCKED within this no-backend-change scope.** Client retries cannot manufacture that guarantee.

### 6. Missing invariants, transitions and tests

Add explicit contracts for:

- Browser-only private stores and auth observation; stable immutable external-store snapshots.
- Initial-load deduplication and load generations. Two clean refreshes can share the same `rev`; revision checking alone cannot reject an older response arriving last (`docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:29`).
- Refresh failure retaining an already usable cart.
- Cart and wishlist sharing one revision, snapshot and writer. Settlement must preserve the latest wishlist (`app/features/cart/service.ts:15`).
- Settlement completion deleting only its matching succeeded order, never a newer attempt.
- Notification retention when a newer attempt replaces the succeeded attempt (`docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:42`, `:63`).

Preserve the existing protections:

- **R1/N2/M2:** frozen unknown retries, reserved keys and original payload recovery (`app/features/checkout/request-lifecycle.ts:95`–`:119`).
- **M1:** per-UID ownership and locks (`app/features/checkout/request-lifecycle.ts:140`, `:146`, `:151`).
- **N1:** prelookup authorization errors remain unknown (`app/features/checkout/request-lifecycle.ts:65`, `:89`).
- **R7:** leave parser behavior intact (`app/features/commerce/voucher-rules.ts:48`, `:58`).
- **V1/gate OFF:** retain RPC selection and default-disabled gate (`app/features/checkout/service.ts:23`; `supabase/migrations/20261212164455_promotion_v2_phase1d_pricing.sql:6`).
- **Guest/Admin:** preserve synchronous guest-cart persistence and Admin cookie/migration isolation (`app/features/cart/use-cart.ts:31`; `app/lib/auth.ts:24`; `app/lib/auth-cookies.ts:10`).

Required deterministic coverage includes final-payload WeakMap recovery, no-op quantity edits, delete/re-add, older-payload recovery after remount, reversed refresh responses, wishlist changes during settlement, failed/lost/delayed writes, account switches during writes, and notification acknowledgement interrupted by navigation/auth changes.

**Existing test conflict:** `tests/checkout-accounts.spec.ts:329` leaves checkout, then `:337` expects its unmounted callback to navigate. That conflicts with I4. Explicitly revise the navigation expectation while retaining the cart assertions at `:338`–`:343`. The fixture supports ownership checks, but not server revisions or managed Auth semantics (`tests/support/start-fixture-server.cjs:234`, `:238`).

### 7. Production-release blockers

Document these independently of local design approval:

- Q1/Q2/N3 implementation and regression evidence remain outstanding; r4 reports three failed E2E cases (`docs/promotion-v2/PHASE-01D-REVIEW.md:66`).
- Durable request recovery across reload, tab closure, browser restart, hard login navigation and independent tabs remains absent. This affects **V1 with gate OFF**, too (`app/features/checkout/request-lifecycle.ts:135`; `app/features/account/use-account.ts:47`).
- Strong cart persistence/concurrency guarantees require server cooperation or an explicitly accepted weaker release contract.
- Managed Auth/PostgREST, production schema reconciliation and realistic delayed/concurrent behavior remain unverified (`docs/promotion-v2/PHASE-01D-REVIEW.md:98`; `docs/promotion-v2/HANDOVER.md:165`).
- R2–R6 remain deferred, not closed by this design (`docs/promotion-v2/PHASE-01D-REVIEW.md:512`). Production activation remains OFF.

## Required design changes

| ID | Severity P0–P3 | Issue | Evidence | Required change |
|---|---|---|---|---|
| A1 | P2 | Event-cached UID cannot guarantee instantaneous persisted identity | `docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:38`; `node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:189` | Add fail-closed initialization/reconciliation and post-await guards; qualify I5’s cross-tab guarantee. |
| A2 | P2 | Navigation invocation and attempt replacement can lose notification | `app/features/checkout/use-checkout.ts:142`; `docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:42`, `:63` | Acknowledge owner-visible display or explicit action; retain unacknowledged notifications independently of replacement attempts. |
| A3 | P2 | Persistence watermark overstates backend guarantees; no-op case contradicts write-only confirmation | `app/features/cart/service.ts:15`; `docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:86`, `:104`, `:113` | Define local acknowledgement semantics and no-op completion; report stronger ordering requirements as blocked. |
| A4 | P2 | WeakMap capture can target the pre-freeze payload | `app/features/checkout/request-lifecycle.ts:97`, `:167` | Map final frozen payloads to original store references; test original-payload recovery and missing metadata. |
| A5 | P2 | No-op edits break the proposed unchanged-line identity contract | `app/features/cart/cart-lines.tsx:59` | Preserve objects for semantic no-ops; retain new identity for actual edit/restore and delete/re-add. |
| A6 | P2 | Revision-only refresh rejection does not order overlapping clean reads | `docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:29`, `:71` | Specify load generations/deduplication, immutable snapshots and current-object-only merge. |
| A7 | P2 | Test plan conflicts with mounted-only completion and lacks explicit edge-case coverage | `tests/checkout-accounts.spec.ts:337`; `docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:131` | Enumerate acceptance cases; revise incompatible navigation behavior without weakening cart/order assertions. |

## Verdict on the design

**APPROVE_WITH_CHANGES**

Proceed after incorporating A1–A7. Approval covers the scoped in-memory lifecycle architecture; it does not establish production readiness or authorize backend changes, deployment or activation.
````

## Phụ lục F — Codex final review vòng 5 (nguyên văn)

Nguồn: codex-1d-r5.md (`codex exec -s read-only --ephemeral`, prompt codex-1d-r5-prompt.md), chạy dưới SOURCE FREEZE song song với regression.

````markdown
## Summary

**CHANGES_REQUESTED:** the main stale-navigation and cart-persistence defects are corrected in the inspected source. Notification acknowledgment still occurs before confirming owner-visible order display, and two race tests lack decisive ordering barriers.

No P0/P1 found. No files changed; no tests, builds, migrations, network or production access performed. Claude’s reported execution results remain **independently unverified**.

## Snapshot check

| Item | Result |
|---|---|
| Branch | `feature/promotion-v2` — matches |
| HEAD, start/end | `112482d4db486e0bad49809b5052a9b4eec62d5a` — matches |
| All 15 supplied file SHA-256 values | Independently computed at start/end; **15/15 match**, unchanged |
| Migrations | 20 files; independently hashed twice |
| Combined migration SHA-256 | `7f2f7aa0c3ce5c7a2fc6ce43ef8a6acb2809cd0e0f8e66cddd262f2512ea5222` — matches |

Combined migration hash uses concatenated raw file bytes in filename order. These checks cover the supplied snapshot; they do not certify completion of Claude’s concurrent regression runs.

## Findings

| ID | Severity P0–P3 | Type | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| F1 | P2 | Confirmed notification acknowledgment gap | [use-checkout.ts:53](/C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:53); [customer-orders.tsx:44](/C:/SR/SCARLET_ROSE/app/features/orders/customer-orders.tsx:44) | The effect clears notices solely from `uid` and pathname equality. Order loading is independent and can remain loading, fail, or find no matching order (`customer-orders.tsx:44–49`). Thus successful placement → matching route → failed order read consumes the notice without displaying the order. This acknowledgment also omits `signedInUid()`/persisted-session reconciliation used for navigation. | A’s success notification can disappear before A sees the order; the complete Q1/A2 notification guarantee remains unmet. | Acknowledge after the matching order is displayed under reconciled owner identity, or through explicit owner action. Retain notices during loading/error and interrupted ownership changes. Add a held/failed order-read regression. |
| F2 | P2 | QA: incomplete race barriers | [checkout-cart-settlement.spec.ts:148](/C:/SR/SCARLET_ROSE/tests/checkout-cart-settlement.spec.ts:148); [checkout-cart-settlement.spec.ts:188](/C:/SR/SCARLET_ROSE/tests/checkout-cart-settlement.spec.ts:188) | The V1 Q1 test releases the response, then polls an order already committed before release (`holdPlacement:115–118`); absence of a checkout spinner on the product page is already true. It can switch back to A before proving completion was processed while B owned the page. The edit/navigation test uses separate clicks without freezing the 250 ms clock or asserting navigation preceded the save. | Tests can pass without exercising the intended vulnerable interval. Repetition does not establish that ordering. | Add an observable client-completion barrier before switching B back to A. Control the debounce clock and prove unmount occurs before flush, then advance it and verify persistence. |
| F3 | P3 | Resource-retention risk | [cart-sync.ts:74](/C:/SR/SCARLET_ROSE/app/features/cart/cart-sync.ts:74); [cart-sync.ts:135](/C:/SR/SCARLET_ROSE/app/features/cart/cart-sync.ts:135) | Persisted settlements remain in the map with their captured line arrays indefinitely. Settlement checks scan all historical records. Account entries and cleaner closures also remain for the runtime. | Memory and scan cost grow with orders/accounts during a long-lived tab session. | Release captured references after persistence while retaining an idempotency tombstone. Consider safe eviction of inactive, clean entries; retain unresolved work and unseen notices. |

## Status of Q1, Q2, N3, M1, M2, R1, R7, N1, N2

“FIXED” below means supported by static source inspection within one browser runtime.

| Item | Status | Evidence |
|---|---|---|
| Q1 | **NOT FIXED completely** | Unmounted navigation is fixed by `use-checkout.ts:43`, `:45`, `:165`, `:171–174`. Notice creation survives unmount (`:152–153`), but acknowledgment retains F1. |
| Q2 | **FIXED**, within documented acknowledgment semantics | Module-owned scheduling `cart-sync.ts:169–172`; serialized saves `:174–202`; settlement watermark `:124–135`; matching succeeded-attempt cleanup `use-checkout.ts:58–60`. |
| N3 | **FIXED** | Exact-reference removal and same-array no-op `cart-sync.ts:63–65`; semantic no-op preservation `:43–51`; final frozen payload association `use-checkout.ts:123`, `:152`. |
| M1 | **FIXED** | Per-UID attempts and busy locks `request-lifecycle.ts:125–139`; account-specific sends/results `use-checkout.ts:135–148`. |
| M2 | **FIXED** | Sent payload history and recovery `request-lifecycle.ts:96–115`; recovery loop `use-checkout.ts:156–158`. |
| R1 | **FIXED for retained in-memory attempts** | Unknown payload reuse and reserved-key reuse `request-lifecycle.ts:89–92`; deep freeze `:163–164`. |
| R7 | **FIXED** | `PUBLISHED` accepted with constrained public semantics: `app/features/commerce/voucher-rules.ts:48`, `:55–58`. |
| N1 | **FIXED** | Prelookup authorization/session failures remain unknown; `NOT_ELIGIBLE` excluded from confirmed reasons: `request-lifecycle.ts:60–85`. |
| N2 | **FIXED** | Ambiguous keys stay reserved; existing-order recovery retains original payloads: `request-lifecycle.ts:102–115`; `use-checkout.ts:158`. |

**R2–R6: DEFERRED**, unchanged by this round; published-term protection, quote-contention UX, unpublished-code disclosure, Admin lifecycle display and timezone handling remain outstanding.

## Invariants

| Invariant | Holds? | Evidence |
|---|---|---|
| Unmounted placement callback cannot navigate or set completion error | Yes | `use-checkout.ts:43–45`, `:165–179`. |
| Navigation checks ownership before and after asynchronous session read | Yes, locally observed/reconciled identity | `use-checkout.ts:165`, `:171–174`; `auth.ts:50–52`. Cross-tab atomicity remains excluded. |
| A’s response updates only A’s attempts/cart/notices | Yes | `use-checkout.ts:148`, `:152–153`; per-UID stores. |
| A’s notification survives remount and attempt replacement | Retention yes; acknowledgment incomplete | `request-lifecycle.ts:143–150`; F1. |
| Remount preserves request identity | Yes | Module singleton `request-lifecycle.ts:155`; `nextSends:89–92`. |
| Settlement follows pending → applied → persisted | Yes | `cart-sync.ts:110–135`. |
| Persistence requires an acknowledged revision, rather than React state | Yes | `cart-sync.ts:135`, `:194–195`; no-op settlement can legitimately require no additional write. |
| Succeeded-attempt cleanup waits for settlement | Yes | `use-checkout.ts:58–60`. A subsequent order may replace the attempt while settlement remains independently retained. |
| Save failure/lost response retries newest state | Yes, subject to ambiguous-write limitation | `cart-sync.ts:187–202`; capped backoff `:39`. |
| Unmount cannot cancel accepted customer-cart changes | Yes | Module timers `cart-sync.ts:169–172`; no hook cleanup owns them. |
| Ordered unchanged lines removed; edited/added/re-added lines preserved; deleted lines not restored | Yes | `cart-sync.ts:43–65`, `:121–125`; `use-checkout.ts:123`, `:152`. |
| Cart operations use the owning UID’s pinned token | Yes | `cart/service.ts:6–23`; explicit Authorization is preserved by installed Supabase code at `node_modules/@supabase/supabase-js/dist/index.mjs:115`. |
| Dirty/concurrently changed carts reject stale loads | Yes | `cart-sync.ts:150–159`; current-object-only merge `:54–60`. |
| External-store snapshots remain cached | Yes | `cart-sync.ts:79`; `request-lifecycle.ts:130`, `:143`; getters allocate no replacement snapshots. |
| SSR/hydration avoids populated private server state in current call paths | Yes | Server snapshots return null/false; cart opening occurs in effects: `use-cart.ts:25`, `:61–65`. |
| Wishlist shares the latest serialized snapshot | Yes | `cart-sync.ts:104`, `:189`; unit coverage `cart-sync.test.cjs:84–94`. |
| Auth observer fails closed and avoids async SDK work inside callback | Yes | `auth.ts:38–44`, `:50–52`. Listener is registered once per module runtime. |
| Guest persistence and Admin isolation preserved | Yes in inspected paths | Synchronous guest cart save `use-cart.ts:42–46`; Admin migration exclusion `auth.ts:24`; cookie separation `auth-cookies.ts:8–11`. |
| Backend idempotency, pricing, ledger, migrations and default-OFF gate preserved | Yes in inspected source | Matching migration fingerprint; existing-order lookup precedes repricing at `20261212164455_promotion_v2_phase1d_pricing.sql:283–301`; gate default/revocation `:6–10`. |

Test review: the settlement spec contains **9 E2E cases**, not 10; the cart unit file contains **13 tests**. The A7 navigation expectation at `checkout-accounts.spec.ts:338–345` correctly preserves product-page location and retains UI/stored-cart assertions. Moving `withoutOrdered` coverage to identity-based tests is appropriate (`cart-sync.test.cjs:21–37`, `:84–116`). The unchanged N3 test retains its quantity assertion (`checkout-idempotency.spec.ts:256–276`). Existing account tests still use 500 ms sleeps at `checkout-accounts.spec.ts:260`, `:288`.

## Remaining limitations / production blockers

- **Durable request recovery remains absent**, including V1 with gate OFF. Reload/tab closure/browser restart loses attempts, notices and dirty settlement state (`request-lifecycle.ts:119–120`; `cart-sync.ts:5`).
- **Multi-tab and ambiguous server-write ordering remain unresolved.** Serialized client dispatch cannot prevent an older delayed write or another tab from overwriting an acknowledged snapshot. `customer_state` has no server version (`20261201154131_customer_accounts_v06.sql:7`; `cart-sync.ts:12–13`).
- Catalog changes do not directly reconcile an existing cart (`use-cart.ts:86–87`), and dirty opens skip refresh (`cart-sync.ts:92`). Missing products can remain hidden while checkout rejects them (`cart-lines.tsx:33–34`; `catalog/stock.ts:17`). Loaded customer wishlists now retain unavailable IDs.
- F1/F2, deferred R2–R6, managed Auth/PostgREST validation and production schema reconciliation remain outstanding. Claude’s claimed passing runs cannot be independently certified from source inspection.

## Verdict: CHANGES_REQUESTED

Address F1 and the decisive race-test gaps in F2, or obtain explicit owner disposition for this final authorized round. This review does not authorize commit, push, merge, deployment or activation.
````

## Phụ lục G — Codex final review vòng 6 (nguyên văn)

Nguồn: codex-1d-r6.md (`codex exec -s read-only --ephemeral`, prompt codex-1d-r6-prompt.md), chạy dưới SOURCE FREEZE song song với regression.

````markdown
## Summary

**APPROVED for the scoped round-6 source review.** F1, F2, F3 and R5-1 are addressed; no new actionable P0–P3 finding identified. Earlier lifecycle protections remain intact in the inspected dependencies.

Read-only review only: no files changed, tests/builds/migrations run, network access or production access. Claude’s execution results remain independently unverified.

## Snapshot check

| Item | Start/end result |
|---|---|
| Branch | `feature/promotion-v2` — matches |
| HEAD | `112482d4db486e0bad49809b5052a9b4eec62d5a` — matches |
| Supplied file hashes | Independently computed twice; **13/13 match**, unchanged |
| Git status | Same modified/untracked path inventory |
| Migrations | **20**, independently hashed twice; unchanged |
| Combined migration SHA-256 | `7f2f7aa0c3ce5c7a2fc6ce43ef8a6acb2809cd0e0f8e66cddd262f2512ea5222` — matches |

Migration hashing used concatenated raw bytes in filename order. No freeze violation detected in the checked snapshot; this does not certify completion of concurrent regression runs.

## Findings

| ID | Severity P0-P3 | Class a/b/c/d | File:line | Evidence | Impact | Recommendation |
|---|---|---|---|---|---|---|
| — | — | — | — | No new actionable finding in the reviewed scope. | — | — |

Existing deferred risks remain listed below.

## Status of F1, F2, F3, R5-1 and Q1, Q2, N3, M1, M2, R1, R7, N1, N2

“FIXED” means supported by static inspection within the documented single-browser-runtime contract.

| Item | Status | Evidence |
|---|---|---|
| F1 | **FIXED** | [request-lifecycle.ts:136](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:136) requires ready state, matching read UID, observed owner, route ID, owned row and open notice. [customer-orders.tsx:30](C:/SR/SCARLET_ROSE/app/features/orders/customer-orders.tsx:30) additionally requires a connected detail element and rechecks observed identity after commit. |
| F2 | **FIXED** | [use-checkout.ts:158](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:158) awaits completion before dispatching the event. [settlement spec:159](C:/SR/SCARLET_ROSE/tests/checkout-cart-settlement.spec.ts:159) and [accounts spec:271](C:/SR/SCARLET_ROSE/tests/checkout-accounts.spec.ts:271) arm before release and await completion before negative assertions. |
| F3 | **FIXED** | [cart-sync.ts:138](C:/SR/SCARLET_ROSE/app/features/cart/cart-sync.ts:138) deletes only applied settlements covered by the persistence watermark, retaining an ID tombstone. Duplicate settlement checks both collections at `:114`. |
| R5-1 | **FIXED** | [use-cart.ts:32](C:/SR/SCARLET_ROSE/app/features/cart/use-cart.ts:32) memoizes catalog-visible favorites; toggling at `:101` uses the full stored wishlist. [cart-utils.ts:24](C:/SR/SCARLET_ROSE/app/features/cart/cart-utils.ts:24) does not mutate input. |
| Q1 | **FIXED**, with identity limitations below | Mounted/session guards remain at [use-checkout.ts:44](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:44), `:167` and `:173`; notice acknowledgment now follows F1. |
| Q2 | **FIXED** | Module timers and serialized persistence remain at [cart-sync.ts:177](C:/SR/SCARLET_ROSE/app/features/cart/cart-sync.ts:177); succeeded-attempt cleanup waits for settlement at [use-checkout.ts:53](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:53). |
| N3 | **FIXED** | [cart-sync.ts:43](C:/SR/SCARLET_ROSE/app/features/cart/cart-sync.ts:43) preserves semantic no-ops; `:63` removes exact captured objects. Final frozen payload mapping remains at [use-checkout.ts:117](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:117). |
| M1 | **FIXED** | Per-UID attempts/locks at [request-lifecycle.ts:141](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:141); responses update the originating account at [use-checkout.ts:142](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:142). |
| M2 | **FIXED** | Sent-payload history remains at [request-lifecycle.ts:103](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:103); recovery queues original payloads at [use-checkout.ts:152](C:/SR/SCARLET_ROSE/app/features/checkout/use-checkout.ts:152). |
| R1 | **FIXED for retained attempts** | Unknown/reserved requests retain payload/key at [request-lifecycle.ts:89](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:89); deep freeze remains at `:181`. |
| R7 | **FIXED** | Constrained `PUBLISHED` acceptance remains at [voucher-rules.ts:48](C:/SR/SCARLET_ROSE/app/features/commerce/voucher-rules.ts:48), `:55` and `:58`. |
| N1 | **FIXED** | Prelookup authorization/session failures remain unknown: [request-lifecycle.ts:60](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:60), `:79`. |
| N2 | **FIXED** | Ambiguous keys remain reserved; existing-order state survives failures: [request-lifecycle.ts:111](C:/SR/SCARLET_ROSE/app/features/checkout/request-lifecycle.ts:111). |

F1 retains notices during loading, errors, empty/mismatched results, foreign or ownerless rows, wrong `readFor`, unknown/changed observed session and unmount. Late reads are discarded by [use-customer-orders.ts:20](C:/SR/SCARLET_ROSE/app/features/orders/use-customer-orders.ts:20), `:26`; account changes also remount the component via [store-content.tsx:127](C:/SR/SCARLET_ROSE/app/features/storefront/store-content.tsx:127). Clearing is idempotent and changes only notices (`request-lifecycle.ts:162`). Both successful detail display and the next checkout action remain reachable acknowledgment paths.

“Displayed” is stated honestly at [design:354](C:/SR/SCARLET_ROSE/docs/promotion-v2/CHECKOUT-LIFECYCLE-DESIGN.md:354): committed detail DOM, not proof of human reading or foreground visibility.

The debounce test freezes timers **before editing**, proves navigation and zero saves, verifies unchanged backend state, then resumes and verifies persistence: [settlement spec:205](C:/SR/SCARLET_ROSE/tests/checkout-cart-settlement.spec.ts:205). Neither reviewed spec retains `waitForTimeout`; the barrier additions introduce no timeout/retry mechanism.

## Invariants

| Invariant | Assessment and evidence |
|---|---|
| One order per UID/request key | Preserved: migration fingerprint unchanged; existing-order lookup precedes repricing at pricing migration `:283`. |
| Unresolved request survives remount/account switch | Preserved: module singleton and per-UID map, `request-lifecycle.ts:141`, `:171`. |
| Requests/cart operations use their owner’s session | Preserved: `checkout/service.ts:13`, `:25`; `cart/service.ts:6`, `:17`, `:23`. |
| Wrong cart mutations are not removed | Preserved: final payload mapping `use-checkout.ts:117`; identity removal `cart-sync.ts:63`. |
| Settlement does not complete before persistence | Preserved: `cart-sync.ts:138`, `:202`; documented no-change settlements may need no additional write. |
| Cleanup retains pending/retrying work | Preserved: only acknowledged applied records are deleted; async writes reference cart snapshots, `cart-sync.ts:197`. No TTL. |
| No stale completion navigation | Preserved within observed/reconciled identity contract: `use-checkout.ts:167`, `:173`, `:174`. |
| Unacknowledged notices survive attempt replacement | Preserved: separate notice map, `request-lifecycle.ts:144`, `:160`. |
| Wishlist data survives incomplete/empty catalog | Preserved: display filtering only; raw loading at `cart-sync.ts:170`, full snapshot saving at `:197`. |
| Account/remount and snapshot stability | Preserved: per-UID getter `cart-sync.ts:82`; memoized favorites `use-cart.ts:33`; no allocation inside the external-store getter. |
| A1–A7 protections | No scoped regression found: identity guards, independent notices, acknowledgment watermark, final payload mapping, no-op identity, load generations and revised navigation tests remain present. |
| Pricing, ledger and default-OFF gate | Preserved by matching migration fingerprint; gate default/revocations remain at pricing migration `:6`, `:10`. |

The fixture’s UID filtering at [start-fixture-server.cjs:284](C:/SR/SCARLET_ROSE/tests/support/start-fixture-server.cjs:284) preserves A’s seeded order and adds each account’s placements. No inspected existing test depends on B seeing A’s static order; the existing seeded-ID checkout assertion remains at `tests/refactor.spec.ts:86`.

R5-1’s E2E legitimately also passes round-5 UI behavior: consumers use product membership. The new unit assertions at `tests/unit/cart-sync.test.cjs:134` cover filtering, while E2E `tests/checkout-cart-settlement.spec.ts:434` covers preservation and account isolation.

## Remaining limitations / production blockers

- **Class c:** Reload/tab closure still loses in-memory attempts, notices and dirty work, including V1 with gate OFF (`request-lifecycle.ts:119`; `cart-sync.ts:5`).
- **Class c:** Cross-tab writes and ambiguous delayed writes can overwrite acknowledged snapshots (`cart-sync.ts:12`). Strong ordering requires backend cooperation.
- **Class c:** Notice checks use the last observed UID; instantaneous cross-tab session atomicity is not guaranteed (`app/lib/auth.ts:47`). DOM connection does not prove human reading.
- **Class c:** R2–R6 remain deferred. Managed Auth/PostgREST validation and production schema reconciliation remain outstanding.
- Tombstones, account entries and cleaner closures intentionally remain runtime-resident (`cart-sync.ts:69`, `:73`, `:77`; design `:376`).
- Reported 79/79 unit and 142/0 E2E results, historical 4/5 reproduction failures and concurrent repeated runs were not independently verified.

## Verdict: APPROVED

Approval covers the inspected round-6 scope and snapshot. It does **not** authorize commit, push, merge, deployment or production activation.
````

# Checkout Request Lifecycle, Authentication & Cart Persistence — Design (Phase 1D, round 5)

Trạng thái: **Đã triển khai; Codex final review vòng 6 APPROVED** (15/12/2026). §1–§7 là bản DRAFT gửi Codex (giữ để truy vết); §8 thiết kế vòng 5; §9 phản biện kiến trúc Codex nguyên văn; §10 quyết định; §11 kết quả vòng 5; §12–§13 vòng 6.

Phạm vi: ổn định Q1, Q2 và hồi quy N3 (xem [PHASE-01D-REVIEW.md](PHASE-01D-REVIEW.md) §0). Không migration, không đổi schema, SQL pricing hay ledger, không đổi gate; không thêm recovery xuyên reload; không viết lại checkout.

## 1. Kiến trúc hiện tại (snapshot r4)

| Mối quan tâm | Chủ sở hữu | Sống qua remount? | Ghi chú |
| --- | --- | --- | --- |
| Session/auth | Singleton `supabase` ([lib/auth.ts](../../app/lib/auth.ts)), lưu cookie, BroadcastChannel giữa các tab. Mỗi instance `useCart` giữ `session` React state qua `onReadyAuthStateChange` | Client: có. State React: **không** | Không có nguồn UID đồng bộ ở cấp module |
| Request attempt | `CheckoutAttempts` module-level, `Map<uid, attempt>` ([request-lifecycle.ts](../../app/features/checkout/request-lifecycle.ts)) | **Có** (mất khi reload) | M1/M2 đã sửa ở vòng 4 |
| Gửi request | Vòng lặp async trong closure `checkout()` của instance `useCheckout`. Token được ghim theo UID | Promise vẫn chạy sau unmount | **Q1:** hiệu ứng hoàn tất (`router.push`, thông báo) dựa vào `currentUid` là ref của instance. Instance đã unmount không còn nhận auth mới |
| Cart state (đã đăng nhập) | `useState` trong mỗi instance `useCart`. Mỗi lần mount hoặc đổi UID: `setCart([])` rồi tải lại từ `customer_state` | **Không**. Trang `[[...slug]]` remount khi điều hướng client nên state mất và tải lại từ server | |
| Cart persistence | Effect trong instance: debounce 250ms `saveCustomerState`, cleanup **hủy** timer | **Không**. Sửa giỏ rồi điều hướng trong 250ms là mất thay đổi. Mỗi lần tải xong lại lưu lại chính dữ liệu vừa tải. Request dùng token của session hiện hành, không ghim theo UID | Nguyên nhân gốc của N3, Q2 và lỗi "sửa giỏ rồi chuyển trang" có sẵn |
| Cart settlement (bỏ dòng đã đặt) | Effect trong instance `useCheckout` sau khi thành công: `setCart(withoutOrdered)` rồi đánh dấu `cartSettled` hoặc xóa attempt **ngay** | Đánh dấu ở module, dữ liệu ở instance | **Q2:** hoàn tất trước khi lưu. **N3:** `withoutOrdered` luôn trả mảng mới, reset debounce rồi bị hủy khi điều hướng |
| Guest cart | `localStorage` đồng bộ | Có | Không thay đổi trong vòng này |

**Nguyên nhân kiến trúc:** request đã ở cấp module, nhưng ba việc phụ thuộc vào nó vẫn sống trong instance React tồn tại ngắn: tác vụ lưu giỏ, xác nhận settlement và quyết định UID cho hiệu ứng hoàn tất. Mỗi lần remount do điều hướng làm mất hoặc làm cũ một trong ba việc đó. Vá từng chỗ (vòng 3–4) không bịt hết các khe.

## 2. Kiến trúc đề xuất (thay đổi có phạm vi)

1. **Customer cart store ở cấp module** (`app/features/cart/cart-sync.ts`: class thuần, test được bằng unit. Bản singleton được nối với Supabase service). Đây là nguồn sự thật cho giỏ của **từng UID đã đăng nhập** trong trang:
   - `Map<uid, Entry>` với `Entry = {status: loading|ready|error, cart, wishlist, rev, persistedRev, writing, failures, saveError}`.
   - `useCart` (nhánh đã đăng nhập) đọc qua `useSyncExternalStore`, và mọi thay đổi đi qua `mutate(uid, fn)`. Nhánh guest giữ nguyên.
   - **Persistence ở cấp module:** `mutate` tăng `rev` và hẹn flush sau 250ms (timer của module, không bị hủy khi unmount). Mỗi UID tối đa **một** lần ghi đang chạy, luôn gửi snapshot mới nhất (`sentRev`). Thành công thì `persistedRev = sentRev`; nếu `rev > persistedRev` thì flush tiếp.
   - Thất bại hoặc mất response: ghi lại sau backoff 1s, 2s, 4s… tối đa 30s, và ngay lập tức khi có mutation mới hoặc khi UID đó mở lại (`open`). Upsert toàn bộ state là idempotent.
   - **Token ghim theo UID** cho cả đọc và ghi (`tokenFor(uid)`: chỉ trả token khi session hiện hành đúng là UID đó). Session khác thì **không gửi**; entry giữ trạng thái dirty tới khi UID đó quay lại.
   - **Tải giỏ:** `open(uid)` chỉ tải khi chưa có entry, hoặc khi entry sạch (`rev === persistedRev`, không đang ghi). Dữ liệu server được gộp và **giữ nguyên object** của các dòng bằng giá trị. Entry dirty không bao giờ bị snapshot server ghi đè. Kết quả tải bị bỏ nếu `rev` đã đổi trong lúc tải (chặn ghi cũ đè dữ liệu mới).
   - Không lưu lại dữ liệu vừa tải: chỉ `mutate` mới đánh dấu dirty.
2. **Settlement theo order, idempotent, thuộc cart store:** `settle(uid, orderId, orderedLineRefs)`.
   - Phase: `pending → applied(rev) → persisted`.
   - `apply`: bỏ những dòng là **chính object** đã nằm trong payload lúc build. Dòng bị sửa hoặc thêm lại sau đó là object mới nên được giữ. Không bỏ gì thì giữ nguyên tham chiếu mảng và không tăng `rev`.
   - `persisted` khi `persistedRev ≥ appliedRev`.
   - Gọi `settle` lại với cùng `orderId` không có tác dụng.
   - Settlement chạy trong code module, nên vẫn chạy khi hook gửi đã unmount hoặc tài khoản khác đang đăng nhập. Nó chỉ chạm vào entry của đúng UID.
3. **Hiệu ứng hoàn tất (Q1):**
   - Có UID đồng bộ ở cấp module, cập nhật bởi một listener auth duy nhất (`signedInUid()` trong `lib/auth.ts`).
   - Mỗi instance `useCheckout` có cờ `mounted`.
   - Điều hướng tới trang đơn **chỉ khi** instance gửi còn mounted **và** `signedInUid() === account` **và** UID của instance là `account`. Phép kiểm tra và `router.push` diễn ra đồng bộ, không await xen giữa.
   - Ngược lại: attempt `succeeded` giữ `notify=true`, và thông báo hiện khi `account` mở trang checkout. Instance cũ không thể tắt thông báo này.
4. **Vòng đời attempt `succeeded`:** chỉ xóa khi settlement của order đó `persisted` **và** thông báo đã được hiển thị hoặc xác nhận. Một đơn mới của cùng tài khoản có thể thay attempt, vì việc settlement nằm ở cart store chứ không nằm trong attempt.
5. **Ghi nhận object dòng của payload:** `WeakMap<payload, cartLines>` lấy ngay khi build payload, tức là mảng cart của store ở thời điểm đó. Khi recovery tìm được đơn của một payload cũ, đúng các dòng của payload đó được settle.

Không thay đổi: `CheckoutAttempts`, ghim token cho RPC đặt hàng, payload và revision bất biến, recovery khi đơn đã tồn tại, phân loại lỗi, SQL và gate.

## 3. Bảng chuyển trạng thái

### 3.1 Request attempt (theo UID; không đổi từ vòng 4, chỉ bổ sung điều kiện xóa)

| Từ | Sự kiện | Sang |
| --- | --- | --- |
| idle | Submit có quote | sending (key mới) |
| sending | success(order) | succeeded(order, notify=true) → mục 3.3 |
| sending | confirmed_failure, chưa ambiguous | idle |
| sending | confirmed_failure, ambiguous | reserved |
| sending | unknown / transport | unknown (ambiguous) |
| sending | IDEMPOTENCY_PAYLOAD_MISMATCH, hoặc v09 QUOTE_REVISION_REQUIRED | existing → recovery |
| unknown | Submit | sending (đúng payload đóng băng) |
| reserved | Submit có quote | sending (payload mới, **cùng key**) |
| existing | Submit hoặc recovery | sending từng payload trong `sent[]`; chỉ success mới thoát |
| succeeded | settlement persisted ∧ (đã điều hướng ∨ thông báo đã xác nhận) | idle (xóa) |
| succeeded | Submit đơn mới | sending (key mới); settlement vẫn ở cart store |
| bất kỳ | Đổi tài khoản / đăng xuất / remount | **không đổi** |

### 3.2 Cart entry (theo UID)

| Từ | Sự kiện | Sang |
| --- | --- | --- |
| (none) | open(uid) | loading → ready(rev=persistedRev=0) / error |
| ready, sạch | open(uid) (mount hoặc điều hướng) | refresh nền; gộp giữ object; bỏ nếu rev đổi |
| ready | mutate làm đổi mảng | rev+1, hẹn flush 250ms |
| ready | mutate không đổi gì | không đổi |
| dirty | flush, session ≠ uid | dirty, không gửi |
| dirty | flush, token đúng uid | writing(sentRev) |
| writing | ok | persistedRev = sentRev; flush tiếp nếu rev > sentRev; kiểm tra settlement |
| writing | lỗi hoặc mất response | dirty + saveError, retry backoff (hoặc ngay khi mutate/open) |
| error (tải) | open(uid) | loading |

### 3.3 Settlement (theo orderId)

| Từ | Sự kiện | Sang |
| --- | --- | --- |
| — | settle(uid, order, refs) lần đầu | pending; apply ngay nếu entry ready |
| pending | entry ready | applied(appliedRev = rev sau khi bỏ dòng) |
| applied | persistedRev ≥ appliedRev | persisted (orderId ghi vào tập đã settle) |
| bất kỳ | settle lại cùng order | không đổi |

## 4. Invariants bắt buộc

| # | Invariant |
| --- | --- |
| I1 | Một request (key, payload) chỉ được gửi dưới token của session thuộc UID sở hữu nó (đã có từ vòng 4) |
| I2 | Request của UID A chỉ được đọc, sửa hoặc xóa qua entry của A; sự kiện của B không chạm được tới nó |
| I3 | Một key không bao giờ bị thay bằng key mới khi kết quả còn có thể là "đơn đã tạo" (unknown, existing, reserved) |
| I4 | Một instance đã unmount không gọi `router.push` và không cập nhật state UI |
| I5 | Hiệu ứng hoàn tất (điều hướng, thông báo, xóa thông báo) chỉ áp dụng khi UID đồng bộ hiện hành = UID sở hữu, kiểm tra đồng bộ ngay lúc thực hiện |
| I6 | Response của A chỉ thay đổi attempt, cart entry và settlement của A |
| I7 | Giỏ của A chỉ được đọc hoặc ghi dưới token của A; không có request nào mang giỏ của A dưới session B |
| I8 | Thay đổi giỏ đã nhận (`rev`) không bị mất do unmount; nó hoặc được lưu, hoặc vẫn dirty và còn retry trong trang |
| I9 | Không lần ghi nào gửi snapshot cũ hơn một lần ghi đã gửi trước đó (ghi tuần tự theo UID, luôn lấy snapshot mới nhất) |
| I10 | Snapshot server không bao giờ thay dữ liệu dirty hoặc đã đổi trong lúc tải |
| I11 | Settlement của một order bỏ dòng **tối đa một lần**, và chỉ bỏ các dòng không đổi kể từ khi build payload (cùng object). Dòng sửa, thêm hoặc thêm lại được giữ |
| I12 | Settlement chỉ `persisted` khi server xác nhận một lần ghi có `rev ≥ appliedRev`. Attempt `succeeded` không bị xóa trước đó |
| I13 | `withoutOrdered` không bỏ gì thì trả lại đúng tham chiếu cũ (không tạo ghi) |
| I14 | Remount không tạo request ID mới và không xóa attempt |
| I15 | Không log payload, giỏ hay token |

## 5. Giới hạn đã biết (không xử lý trong vòng này)

- Attempt, cart entry dirty và settlement chỉ nằm trong bộ nhớ. Reload, đóng tab hoặc khởi động lại trình duyệt làm mất các thay đổi giỏ chưa lưu (tối đa khoảng 250ms cộng thời gian retry) và mất request chưa xác định.
- Giỏ giữa nhiều tab vẫn là last-writer-wins trên một dòng `customer_state`, vì không có version phía server (cần đổi schema). Một tab khác có thể ghi đè giỏ đã settle, hoặc ngược lại.
- Ghi bị "mất response" được giả định là đã kết thúc ở server khi trình duyệt báo lỗi. Proxy giữ request rồi chuyển muộn có thể làm ghi cũ đè ghi mới; cần version phía server.
- Dòng bị sửa rồi khôi phục về đúng giá trị cũ, hoặc xóa rồi thêm lại cùng variant, được coi là dòng mới và **được giữ** sau khi đặt (ưu tiên bảo toàn dữ liệu khách). Khách có thể phải tự xóa.
- Giỏ guest giữ hành vi cũ.

## 6. Kế hoạch triển khai

| File | Thay đổi |
| --- | --- |
| `app/features/cart/cart-sync.ts` (mới) | Class `CustomerCarts` thuần với adapter `{load, save, tokenFor}`; settlement; `withoutLines` theo object |
| `app/features/cart/service.ts` | `loadCustomerState`/`saveCustomerState` nhận token ghim (`setHeader`); thêm `tokenFor(uid)`; singleton `customerCarts` |
| `app/features/cart/use-cart.ts` | Nhánh đã đăng nhập dùng store (`useSyncExternalStore`, `open`, `mutate`); bỏ effect lưu theo instance; nhánh guest giữ nguyên; bỏ export `setCart` không còn dùng |
| `app/lib/auth.ts` | `signedInUid()` đồng bộ từ một listener module |
| `app/features/checkout/use-checkout.ts` | Bỏ effect `setCart`; `settle` khi thành công (trong vòng lặp module); điều hướng có cờ mounted và UID đồng bộ; xóa attempt khi đã settle và đã xác nhận; ghi nhận object dòng của payload |
| `app/features/checkout/request-lifecycle.ts` | Bỏ `cartSettled`; `withoutOrdered` chuyển sang `cart-sync.ts` (theo object, giữ tham chiếu) |
| Tests | Unit `cart-sync`; E2E mới `checkout-cart-settlement.spec.ts`; giữ nguyên kỳ vọng của N3 và test "thêm sản phẩm mới" |

## 7. Kế hoạch test (bắt buộc theo phê duyệt vòng 5)

Tái hiện trước khi sửa (snapshot r4): Q1 (thành công muộn → unmount → đổi tài khoản), Q2 (điều hướng trước debounce, lưu thất bại), cùng 3 E2E đã FAIL. Sau khi sửa: 14 kịch bản trong phê duyệt, kiểm tra cả giỏ trên UI lẫn giỏ đã lưu ở fixture sau remount. Thứ tự request và response được điều khiển bằng `page.route` giữ hoặc nhả, `expect.poll` trên trạng thái backend; không dùng `sleep`. Chạy lặp nhóm checkout/cart E2E ×3 trên desktop và mobile.


## 8. Thiết kế đã triển khai (sau phản biện)

| Mối quan tâm | Chủ sở hữu sau vòng 5 | Sống qua remount? | Mất khi |
| --- | --- | --- | --- |
| Giỏ hàng tài khoản (cart + wishlist), revision, ghi, retry | `CustomerCarts` module-level ([cart-sync.ts](../../app/features/cart/cart-sync.ts)), instance `customerCarts` ([cart/service.ts](../../app/features/cart/service.ts)) | Có | Reload/đóng tab |
| Settlement theo đơn | `CustomerCarts.settle/isSettled` (map orderId → {uid, refs, phase, appliedRev}) | Có | Reload/đóng tab |
| Thông báo đơn cho chủ tài khoản | `CheckoutAttempts.notices` (theo UID, tách khỏi attempt) | Có | Reload/đóng tab |
| Line objects của payload | `WeakMap<payload cuối đã freeze, CartLine[]>` ([use-checkout.ts](../../app/features/checkout/use-checkout.ts)) | Có (module) | GC khi payload không còn được giữ |
| UID quan sát đồng bộ | `signedInUid()` ([lib/auth.ts](../../app/lib/auth.ts)), `undefined` tới auth event đầu (fail-closed) | Có | Reload |
| Điều hướng/hiển thị kết quả | Instance hook đang mounted, chỉ khi `presents(account)` đúng trước và sau khi đọc lại session | Không (theo thiết kế) | Unmount |
| Giỏ khách (guest) | localStorage, ghi đồng bộ (không đổi) | Có (localStorage) | — |

Luồng thành công: vòng lặp request (chạy tới cùng kể cả khi instance unmount) gọi `customerCarts.settle(account, order, payloadLines.get(params))` và `attempts.addNotice(account, order)` ngay khi nhận success — cả hai theo `account` của request, không theo instance. Sau đó chỉ instance còn mounted của đúng tài khoản mới điều hướng, và chỉ sau khi đọc lại session đã lưu (`accessTokenFor`) và kiểm tra lại `presents` sau `await`. Attempt `succeeded` chỉ bị xóa khi `isSettled(order)` (ghi chứa settlement đã được backend xác nhận, hoặc settlement không cần ghi). Thông báo chỉ xóa khi chủ tài khoản thấy trang `/donhang/<order>` của mình hoặc thao tác tiếp trên checkout đang hiển thị thông báo.

### 8.1 Bảng chuyển trạng thái đã triển khai

Cart entry (theo UID): `∅ → loading` (open) · `loading → ready` (load OK) · `loading → error` (không có session đúng UID/backend lỗi) · `error → loading` (open lại) · `ready(rev) → ready(rev+1)` (mutate có thay đổi thực, settlement xóa được dòng) · `ready → ready+writing` (flush: rev > persistedRev, có token đúng UID) · `writing → persistedRev = sentRev` (save OK; nếu rev > sentRev thì flush tiếp) · `writing → saveError + retry 1s,2s,…,30s` (save lỗi/mất response) · `writing → dirty chờ` (không có token đúng UID; tiếp tục khi `open` lại). Load trả về bị bỏ nếu không còn là load mới nhất (generation), hoặc entry đã đổi rev/dirty/đang ghi.

Settlement (theo order): `∅ → pending` (settle) · `pending → applied(appliedRev)` (cart ready; xóa đúng các object đã chụp; không còn object nào → appliedRev = rev hiện tại) · `applied → persisted` (persistedRev ≥ appliedRev). Gọi `settle` lần nữa cho cùng order: không làm gì.

Attempt: như §3.1 vòng 4, trừ `succeeded → ∅` chỉ khi `isSettled(order)`; `notify/cartSettled` bị bỏ khỏi attempt.

### 8.2 Invariants đã triển khai (thay §4 ở những điểm Codex yêu cầu)

- **I4 (Q1):** instance đã unmount, hoặc instance mà UID quan sát/đã lưu không còn là tài khoản của request, không điều hướng và không đặt message. Kiểm tra trước và sau `await accessTokenFor`.
- **I5 (đã giới hạn theo A1):** bảo đảm theo danh tính **đã quan sát và đã đọc lại** ở tab này. Không thể bảo đảm nguyên tử giữa thay đổi cookie ở tab khác và `router.push`; nếu tab khác đổi session trong khoảng giữa lần đọc lại và `push`, trang `/donhang/<id>` vẫn do server kiểm quyền (đơn của A không hiển thị cho B).
- **I6:** đọc/ghi giỏ của UID chỉ dùng token của session thuộc đúng UID đó (pinned header); settlement và notice gắn theo UID của request.
- **I8/I9 (đã giới hạn theo A3):** mỗi thay đổi được chấp nhận hoặc được backend xác nhận (ack của một lần ghi chứa snapshot đó) hoặc vẫn dirty và được retry. Ack **không** chứng minh snapshot vẫn là dữ liệu mới nhất trên server (tab khác, ghi trễ mơ hồ). Trong một tab, ghi được tuần tự hóa nên tab này không gửi snapshot cũ sau snapshot mới.
- **I10 (A6):** snapshot từ backend không bao giờ thay thế dữ liệu dirty, đang ghi, hoặc đã đổi trong lúc tải; chỉ kết quả của load mới nhất được áp dụng; merge chỉ tái dùng object hiện tại theo từng-đổi-một.
- **I11 (A4/A5):** settlement xóa đúng các object đã chụp khi build payload cuối (freeze); dòng sửa, thêm, hoặc xóa-rồi-thêm lại được giữ; thao tác no-op giữ nguyên object; thiếu metadata → không xóa gì (bảo toàn dữ liệu khách).
- **I12:** attempt thành công chỉ bị xóa sau khi settlement `persisted`; notice độc lập với attempt và không mất khi attempt mới thay thế.
- **I13:** `withoutLines` trả về chính mảng cũ khi không có gì thay đổi (không reset debounce, không ghi thừa).

## 9. Phản biện kiến trúc của Codex (nguyên văn)

Lệnh: `codex exec -s read-only --ephemeral --color never -C C:/SR/SCARLET_ROSE -o codex-1d-r5-arch.md - < codex-1d-r5-arch-prompt.md`. Hash source trước/sau review: không đổi (so với snapshot-r5-arch.txt).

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

## 10. Quyết định của Claude với từng yêu cầu

| ID | Đánh giá | Xử lý |
| --- | --- | --- |
| A1 (P2) | Hợp lệ | `signedInUid()` fail-closed (`undefined` tới auth event đầu); hoàn tất kiểm `mounted` + UID instance + UID quan sát, rồi đọc lại session đã lưu (`accessTokenFor`) và kiểm lại sau `await`. Callback auth giữ đồng bộ. I5 đã giới hạn rõ (§8.2). |
| A2 (P2) | Hợp lệ | Notice tách khỏi attempt (`CheckoutAttempts.notices` theo UID); chỉ xóa khi chủ tài khoản thấy `/donhang/<order>` hoặc thao tác tiếp trên checkout đang hiển thị thông báo. `router.push` không còn xóa notice. Attempt mới không xóa notice (unit test). |
| A3 (P2) | Hợp lệ | Ngữ nghĩa "ack cục bộ" (§8.2 I8/I9); settlement không xóa dòng nào → `appliedRev` = rev hiện tại nên chỉ cần một ghi đã xác nhận ≥ rev đó (ghi trước settlement không được tính — unit test). Bảo đảm thứ tự mạnh xuyên tab/ghi mơ hồ: **ngoài phạm vi, cần thay đổi backend** → ghi vào production blockers. |
| A4 (P2) | Hợp lệ | WeakMap gắn với `queue[0]` — payload cuối đã freeze, chính object được gửi, lưu vào `sent[]` và dùng lại khi recovery. |
| A5 (P2) | Hợp lệ | `keepUnchanged` trong `mutate`: dòng không đổi giá trị giữ object cũ (no-op giảm số lượng ở 1); sửa thực sự, xóa-rồi-thêm-lại tạo object mới. |
| A6 (P2) | Hợp lệ | Load generation (`loadSeq`), một refresh một lúc, bỏ kết quả cũ; `mergeLoaded` chỉ tái dùng object hiện tại một-đổi-một; refresh lỗi giữ giỏ đang dùng được; cart + wishlist chung một revision và một writer. |
| A7 (P2) | Hợp lệ | `checkout-accounts.spec.ts` (sản phẩm mới khi đơn đang gửi): bỏ kỳ vọng điều hướng từ instance đã unmount, thay bằng kỳ vọng ở lại trang sản phẩm; giữ nguyên mọi assertion giỏ/đơn. Bổ sung spec `checkout-cart-settlement.spec.ts` và unit `cart-sync.test.cjs`. |

## 11. Kết quả sau triển khai (vòng 5)

Codex final review vòng 5: **CHANGES_REQUESTED** (nguyên văn: [PHASE-01D-REVIEW.md](PHASE-01D-REVIEW.md) Phụ lục F). Q2 và N3 FIXED; Q1 NOT FIXED completely vì F1 (notice bị xóa khi chỉ khớp pathname, trước khi đơn thực sự hiển thị và không đối chiếu lại session). Còn mở: F1 (P2), F2 (P2, barrier test), F3 (P3, bộ nhớ), R5-1 (P3, wishlist tải về không còn lọc theo danh sách sản phẩm). Regression 15/15 PASS, E2E lặp 3×80/80, snapshot không đổi. Nguyên nhân kiến trúc và production blockers: PHASE-01D-REVIEW.md §00.6–§00.7.

## 12. Vòng 6 — Final Stabilization (F1, F2, F3, R5-1)

### 12.1 F1 — Xác nhận thông báo đơn hàng

Trước: `use-checkout.ts` xóa notice khi pathname là `/donhang/<id>`, bất kể đơn đang tải, tải lỗi, không tìm thấy hay session đã đổi.

Sau: chỉ trang chi tiết đơn ([customer-orders.tsx](../../app/features/orders/customer-orders.tsx)) xác nhận, qua hàm thuần `displayedNotice` ([request-lifecycle.ts](../../app/features/checkout/request-lifecycle.ts)). Điều kiện: có UID; UID quan sát (`signedInUid()`) bằng UID đó; route là `/donhang/<id>`; lần đọc đơn đã xong (`state === 'ready'`) **cho đúng UID đó** (`readFor`, [use-customer-orders.ts](../../app/features/orders/use-customer-orders.ts)); kết quả có dòng `id` khớp với `user_id` khớp UID; notice của đơn đó còn mở. Việc xóa chạy trong effect sau commit (component đang mounted), chỉ khi phần tử chi tiết đơn đã nằm trong document (`isConnected`) và `signedInUid()` vẫn là UID đó. `clearNotices` idempotent và không chạm attempt, request lifecycle hay cart settlement.

Ngữ nghĩa: đây là **"đơn đã được hiển thị thành công cho chủ tài khoản"**, không phải "khách đã đọc". Không có tín hiệu nào chứng minh người dùng đã đọc. Đường xác nhận thứ hai giữ nguyên: thao tác tiếp theo của chủ tài khoản trên checkout đang hiển thị thông báo.

| Tình huống | Notice |
| --- | --- |
| Đang tải; tải lỗi; không tìm thấy | Giữ |
| Trang đơn khác; danh sách đơn | Giữ |
| Dòng thuộc tài khoản khác / không có chủ | Giữ |
| Đọc cho tài khoản khác (phản hồi muộn sau đổi tài khoản) | Giữ (`readFor` ≠ UID; instance cũ đã unmount theo `key={uid}`) |
| Session đổi hoặc chưa biết | Giữ |
| Đơn đúng, của đúng tài khoản, đã render | Xóa (một lần) |

### 12.2 F2 — Test race xác định

- Sự kiện quan sát được `CHECKOUT_COMPLETE_EVENT` (`scarlet-rose:checkout-complete`, không mang dữ liệu) phát trên `document` khi một lượt xử lý click checkout kết thúc, gồm vòng lặp request và hiệu ứng hoàn tất; phát cả khi instance đã unmount.
- Test đăng ký barrier (`armCompletion`) trước khi thả response, chờ `reached()` rồi mới assert phủ định. Đã thay hai `waitForTimeout(500)` của `checkout-accounts.spec.ts`, và thêm barrier cho các test thả response trong cả hai spec.
- Test "sửa rồi điều hướng ngay" dùng `page.clock`: dừng timer trang trước thao tác, chứng minh trang đã điều hướng (remount) và **chưa có lần lưu nào**, rồi mới cho đồng hồ chạy và kiểm giỏ đã lưu.
- Không tăng timeout hoặc retry.

### 12.3 F3 — Dọn settlement

Settlement chỉ còn hai pha mở (`pending`, `applied`). Khi ghi chứa settlement được xác nhận, bản ghi bị xóa khỏi map mở (giải phóng các line object đã chụp) và order id vào tập tombstone `settled`. `isSettled` và tính idempotent của `settle` dùng tombstone, nên settle lại cùng đơn vẫn là no-op. Settlement đang chờ hoặc đang retry không bị xóa; ghi/retry chỉ tham chiếu cart entry, không tham chiếu settlement. Notice và attempt không thuộc cơ chế này. Không dùng TTL.

Còn giữ có chủ ý: tombstone (một chuỗi mỗi đơn trong tab), cart entry và hàm `clean` theo UID (cần cho refresh và dữ liệu dirty). Đây là chi phí O(số đơn + số tài khoản trong một tab); không xóa vì entry có thể còn thay đổi chưa ghi.

### 12.4 R5-1 — Wishlist

HEAD lọc wishlist tải về theo danh sách sản phẩm (và lần lưu lại sau khi tải ghi đè DB bằng bản đã lọc). Vòng 6 khôi phục việc lọc cho giá trị `favorites` mà UI dùng (`visibleWishlist`, [cart-utils.ts](../../app/features/cart/cart-utils.ts); `useMemo` để tham chiếu ổn định). Wishlist lưu trong store/DB **không** bị cắt: theo yêu cầu không tự xóa dữ liệu khi catalog có thể chưa đầy đủ (ví dụ danh sách sản phẩm rỗng do lỗi tải). Khác biệt có chủ ý so với HEAD: ID không còn trong catalog không bị xóa khỏi DB. Guest wishlist giữ nguyên như HEAD.

## 13. Kết quả vòng 6

Codex final review vòng 6: **APPROVED** (nguyên văn: [PHASE-01D-REVIEW.md](PHASE-01D-REVIEW.md) Phụ lục G). F1, F2, F3, R5-1 FIXED; không finding mới. Regression 15/15 PASS, E2E lặp 3×92/92, snapshot không đổi. Giới hạn và production blockers: PHASE-01D-REVIEW.md §000.5–§000.6.

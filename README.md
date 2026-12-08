# v0.5.1 — Women only

Chỉ bán thời trang nữ. Catalog lọc category=Nữ; sản phẩm nam được ẩn bằng active=false và RLS. Menu, footer, New Arrival, bảng size và dữ liệu giỏ hàng cũ được cập nhật.

# Fashion Store v0.2
Independent Next.js fashion storefront prototype. Extract to a NEW directory to preserve your v0.1 edits. Run in PowerShell:

```
npm install
npm run dev
```

Visit http://localhost:3000. For validation:

```
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Stop the development server before production build. Tests use demo data and never contact a payment or authentication service. Screenshots are generated under test-results. No baseline pixel comparison is claimed.

Changes: extra product samples, scrollable home product strip, search normalization and query URL, category/color filters, product thumbnail gallery, sample size table, related items, mobile expandable navigation, checkout summary, local demo order creation and lookup, account form layouts (authentication not connected). Cart and favorites retain v0.1 storage keys. Demo order stores only code, date and total, not shipping details or passwords. Child catalog remains empty. Colors and sizes are mock data, not verified stock. Shipping and payment are not implemented. Backend and admin are pending. Reference image URLs may change; replace all with authorized assets prior to publication. No original website source or official branding copied into project. Exact visual matching not verified. TypeScript transpilation syntax checked, full dependency-aware build and E2E require local execution.

## v0.3 – UI refinement
- Header grid centered on desktop, adjusted search height and spacing.
- Separate navigation data; category links filter sample data by type.
- Mobile filter toggle, image lightbox, Escape to dismiss, reduced-motion support.
- Sale route currently uses a sample price threshold, not an actual discount campaign.
- Reference screenshot is the user's v0.2 localhost image; no verified live pixel-diff yet.
- Run `npm run build` and `npm run test:e2e` locally. No backend or real authentication added.

## v0.4
Editorial routes: /lookbook, /lookbook/beyond-effortless, /lifestyle, /lifestyle/phoi-do-cong-so, /about, /about/chinh-sach-doi-tra, /lien-he. Original demo editorial text and policies, not actual store terms. Unknown routes show an error screen (HTTP status remains 200 due to client routing). Homepage carousel has manual controls. No new dependencies. Run npm install, npm run build, npm run test:e2e. Actual visual matching and backend remain pending.

## v0.5 — SCARLET ROSE catalog
- Supabase project SCARLET_ROSE: three catalog tables created remotely, seeded with 15 reference products and 225 synthetic variants (20 units each, not actual inventory).
- `.env.local` includes the project's public publishable key, not a secret/service-role key. Do not commit local env files.
- `npm install`, `npm run dev`, `npm run build`; no new dependency. The server reads live active products using PostgREST, no silent mock fallback. Missing configuration/network errors show an explicit error page.
- Product names, prices, colors and image URLs are fetched from the database. Banners and editorial content remain local. Cart, checkout and account remain demo-only; variants are database groundwork and not yet enforced by checkout. Reference images require appropriate rights before commercial use.
- Test: modify a sample product price in Supabase Table Editor and reload the catalog; revert after testing. Test detail/search/cart, then run `npm run test:e2e`. Browser integration tests require network access and the configured project.

## v0.6 – Authentication
- `npm install` installs pinned Supabase JS SDK. Existing `.env.local` includes public URL/publishable key (not service role).
- Supabase Authentication > URL Configuration: set Site URL to http://localhost:3000 for local development; allow http://localhost:3000/customer/account and http://localhost:3000/customer/reset. Add exact production URLs when deploying. Enable Email provider and confirmation; configure SMTP for real customer email delivery.
- Customer account: register, verify email, login, reset/change password, profile, add/delete address, logout. Role is read-only; missing role means customer; admins are assigned manually by database administrator. No admin UI yet.
- Signed-in cart/wishlist use customer_state with RLS; guest cart stays separate, no automatic merge. Demo checkout is NOT a real order, stock and pricing must be enforced server-side in a later release.
- Test two accounts, reload, switch accounts, verify isolation. Verify confirmation/reset links with email delivery. Build and E2E not executed in authoring environment.

## v0.7 — Admin Dashboard

Mở `/admin` sau khi đăng nhập. Cấp quyền cho đúng UUID của tài khoản chủ cửa hàng bằng SQL Editor (chỉ chạy bởi chủ project):

```sql
insert into public.user_roles(user_id, role)
values ('UUID_CUA_TAI_KHOAN_CHU_CUA_HANG', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

Lấy UUID tại Authentication > Users. Không cấp quyền cho tài khoản khách. RLS kiểm tra bảng user_roles khi đọc hồ sơ và ghi catalog. Sản phẩm mới mặc định ẩn; tồn kho mặc định 0. Giá và tồn kho cập nhật thật; checkout vẫn demo. Chỉ dùng URL ảnh có quyền sử dụng. Không có xóa vĩnh viễn hoặc doanh thu giả. Chưa triển khai quản lý đơn hàng, banner, coupon, danh mục con và upload Storage. Nếu tạo biến thể lỗi sau khi lưu sản phẩm, mở lại sản phẩm và lưu để bổ sung biến thể còn thiếu.

## v0.8 — Orders and inventory
- Login checks user_roles and routes admin to /admin, customers to /customer/account.
- Checkout requires login, COD only; shipping fees not yet calculated. Orders use place_order RPC with server-side prices, inventory locks and atomic writes. Order status changes use set_order_status RPC. Cancellation before shipping restores stock. Stock history records changes after this migration.
- Orders are visible at /customer/orders and /donhang/<UUID>; admin Orders and Stock History tabs use RLS.
- Remote migrations orders_inventory_v08 and stock_history_v08 have been applied to SCARLET_ROSE. No need to rerun them on that project.
- Test with non-production data: check admin redirect, customer access denial, create order, verify stock and history, cancel and check stock restored, verify other customer cannot read order. Do not use real customer details in tests.
- Remaining: production build/E2E, real shipping and payment, product storage, categories/collections/banners/coupons, atomic product editing, checkout retry across reloads, stock availability UX. Existing demo orders are not migrated. Guest carts are separate.

## v0.8.1 — CMS
Migration catalog_cms_v081 đã áp dụng trên SCARLET_ROSE. Admin → Nội dung & danh mục: quản lý danh mục nữ, banner, bộ sưu tập, bài viết và cài đặt. Upload ảnh JPEG/PNG/WebP tối đa 5 MB. Sản phẩm có SKU, mô tả, danh mục con. Nội dung mẫu vẫn được dùng khi chưa có nội dung công khai. Chỉ dùng ảnh có quyền sử dụng. Chưa tích hợp coupon, giá giảm, phí vận chuyển hoặc cổng thanh toán. Tạo sản phẩm và biến thể vẫn chưa atomic. Kiểm tra build và E2E trên máy có dependencies.

## v0.9 — COD, shipping and promotions
- Only COD; no QR, bank transfer, payment provider or webhook.
- Admin > Vận chuyển & ưu đãi: configure fixed shipping fee and free-shipping threshold (0 disables threshold), create/enable coupons. Default fee 0 and no active coupon. Coupons are reusable until disabled or expired.
- Admin > Sản phẩm: configure sale price and optional start/end times (browser local time).
- Checkout: enter optional coupon, click Tính tổng thanh toán, then confirm. DB quote validates stock and calculates all amounts; placement rechecks total. If price changes, recalculate before submitting. Shipping is fixed, not a carrier quotation.
- Admin > Đơn hàng > Chi tiết: set tracking code manually; mark COD collected only after completion. No carrier tracking API.
- Existing Supabase migrations applied remotely; previous checkout RPC revoked so old source versions cannot place new orders. Use v0.9 for checkout.
- Validation: SQL quote, percentage coupon, order creation tested in rollback transactions; TS transpilation syntax check only. Run npm install, npm run build and E2E locally. No real payment integration.

## v1.0 release candidate
See [release and deployment guide](docs/RELEASE-v1.0.md) for security, deployment, backups and outstanding acceptance checks. COD only.

## Feature architecture refactor

See [audit](docs/REFACTOR-AUDIT.md) and [refactor report](docs/REFACTOR-REPORT.md) for module ownership, preserved contracts, file changes and verification limits. Application code now lives under `app/features`; shared UI remains in `app/components`.

Run `npm run typecheck`, `npm run check:unused`, `npm run test:unit`, `npm run test:e2e:fixture`, then `npm run build` with the dev server stopped. Fixture E2E uses a local fake backend and never writes to the configured Supabase project. Visual comparisons run when a local original baseline exists; otherwise those three tests skip. The original live E2E command is unchanged. No ESLint ruleset is configured; `check:unused` is a separate TypeScript check.


## Google sign-in

Google login and registration setup, consent-screen branding and deployment checks: [Google Auth guide](docs/GOOGLE-AUTH.md). OAuth secrets belong in Supabase provider settings, never in the repository.


## Admin subdomain

Bản hiện tại dùng https://admin.scarletrose.vn/ cho quản trị và chặn /admin trên website bán hàng. Xem [cấu hình Admin subdomain](docs/ADMIN-SUBDOMAIN.md) để thiết lập Nginx, DNS/SSL, Supabase redirect URL và kiểm thử local.

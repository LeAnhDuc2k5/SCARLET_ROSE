# SCARLET ROSE v1.0 — release candidate

## Local verification (Windows PowerShell)
`npm install`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e`.
Review npm audit and commit the generated package-lock.json after successful install. Do not use npm audit fix --force blindly.

## Supabase Auth — outstanding warning
The connected Security Advisor reported auth_leaked_password_protection. The connected API cannot edit Auth settings. In Authentication > Sign In / Providers > Email, enable leaked password protection on Pro or above. Set minimum password length to 12 server-side, keep email confirmation enabled, use unique passwords and configure custom SMTP before public release. The client enforces 12 characters only for new passwords; server-side policy is still required. Existing accounts may log in with their current password. Do not disable email verification just to pass testing. Re-run Security Advisor. No paid plan change is authorized by this release.

## Deployment (Vercel)
Import your own Git repository, select Next.js and Node 22, add all four Supabase URL/publishable key environment variables from .env.example. Never use a service role key in NEXT_PUBLIC variables. Set SITE_URL to your verified HTTPS production origin only after content review; without it robots blocks indexing and sitemap is empty. Set Supabase Site URL to production HTTPS and allow exact /customer/account and /customer/reset redirect URLs; keep localhost only for development. Test on preview before production. No production deployment has been performed.

## Content and operating readiness
Replace reference images and banners with owned/licensed assets, set actual logo, contact details, shipping fee, return/refund policy, privacy policy and size guide. Existing sample editorial/policies are not approved business terms. No QR or payment provider integration; COD only. Shipping tracking is manually entered. Confirm fees and coupon rules. Do not open public checkout before approval of policies and stock/prices.

## Regression checks
Test guest vs Customer vs Admin, login redirect, email confirmation/reset, two-customer isolation, hidden products, image upload restriction, price changes, expired coupons, order idempotency, concurrent stock, cancellation, COD status, mobile overflow, 404, sitemap, robots and production headers. Checkout request id is currently in memory; repeat submissions across reload are not fully protected. Product + variant creation is not atomic. Full authenticated E2E and concurrency tests remain required. Streaming Next.js responses may return HTTP 200 for late notFound; test actual status. CSP is a baseline framing/object restriction, not a complete XSS mitigation.

## Backup and recovery
Use Supabase dashboard backups appropriate to your plan; export schema and data with approved pg_dump/Supabase CLI, secure encrypted backups, separately back up Storage objects and Auth configuration, and test restore to a separate staging project. Never commit exports containing customer data or secrets. Backups have not been created in this release.

## Release changes
Dynamic product metadata and canonical URLs when SITE_URL set; robots/noindex for private pages; sitemap of active catalog and CMS; route validation and not-found/loading/error pages; baseline HTTP security headers; lazy catalog images and hero priority; 12-character client password validation for signup/reset; added E2E checks. Source syntax checked, production build and full E2E not verified in the authoring environment.

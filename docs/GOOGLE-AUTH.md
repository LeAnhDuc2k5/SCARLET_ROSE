# Google sign-in for SCARLET ROSE

The login and registration pages use Supabase Google OAuth. The same Google flow signs in an existing member or creates a new Supabase Auth user. Successful sign-in returns customers to the storefront and administrators to the admin subdomain after a verified database role check. OAuth uses PKCE and SDK-managed session cookies. Role checks remain in the database; a Google identity does not grant admin access.

## Current local configuration (2026-12-08)

- Google Cloud project: SCARLET ROSE (`scarlet-rose-517016`). OAuth client: SCARLET ROSE Web, type Web application.
- Branding name is SCARLET ROSE and the owner-selected square logo has been saved.
- Audience remains External / Testing for local development. The owner account has been added to test users. No production domain has been configured.
- Google provider is enabled in Supabase project `dosswdqklskohiyfxiuu`. Its Client Secret is stored only in the provider settings. Nonce and email security defaults remain enabled.
- Site URL: `http://localhost:3000`. Allowed OAuth return URL: `http://localhost:3000/customer/login`.
- Google redirect URI: `https://dosswdqklskohiyfxiuu.supabase.co/auth/v1/callback`.
- Live checks passed: public Auth settings report Google enabled; the authorize endpoint redirects to Google with the configured client and callback; browser sign-in returns to the local homepage; Supabase Auth has recorded a Google identity/sign-in.

The real Google account/consent screen currently displays `dosswdqklskohiyfxiuu.supabase.co`, despite the saved SCARLET ROSE branding. Do not claim that the public consent name/logo is verified. To show the brand on Google, complete brand verification with a public website and required policy links when preparing deployment. Supabase documents [consent screen branding and verification](https://supabase.com/docs/guides/auth/social-sign-in/auth-google#setup-consent-screen-branding); a custom Auth domain is another optional improvement.

Before production: replace Site URL with the HTTPS website origin, add its exact `/customer/login` return URL, complete Google branding requirements and make the app available to the intended customer audience. Keep the local callback only while it is needed for development.

## Google Cloud setup

1. Open Google Auth Platform in the Google Cloud project that owns this website.
2. Set Branding / App name to **SCARLET ROSE**. This is the OAuth consent application name, not just the OAuth client label. Use the owner's support/contact email. Complete any account verification Google requires.
3. Use External audience for public customers and only the basic scopes: openid, email, profile.
4. Create an OAuth client of type Web application, named SCARLET ROSE Web.
5. Add the actual production website origin to Authorized JavaScript origins; add http://localhost:3000 while developing locally.
6. Set Authorized redirect URIs to: https://dosswdqklskohiyfxiuu.supabase.co/auth/v1/callback
7. Keep the Client Secret in Supabase's Google provider settings. Do not add it to source code, public environment variables, screenshots or this document.

Google controls the final account/consent UI. App branding verification and a custom authentication domain can affect whether Google shows the app name or the Supabase domain on individual screens. Verify the real consent screen before claiming the SCARLET ROSE name is live. See [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## Supabase setup

In Authentication / Sign In / Providers / Google, enter the OAuth Client ID and Client Secret and enable the provider. Keep nonce/email security defaults.

In Authentication / URL Configuration, set Site URL to the actual production origin and allow these exact redirect paths:

- http://localhost:3000/customer/login (local development)
- The production origin followed by /customer/login

If the application is in Google's Testing mode, only configured test users can sign in. Make the External application available to the intended customer audience before launch, following Google's publishing requirements.

## Verification

The client checks whether Google is enabled before redirecting. If configuration is incomplete, it shows an inline message and keeps email login available. Cancellation and callback errors are displayed in Vietnamese and removed from the URL. The client does not request Gmail, Drive, or other additional Google API access.

Run npm run test:unit, npm run check:unused -- --incremental false, and npx playwright test --config=playwright.fixture.config.ts tests/google-auth.spec.ts tests/login.spec.ts. Browser tests use local synthetic OAuth redirects, not real Google accounts. A live OAuth consent and return-to-site check is still required after provider setup.

Button assets come from Google's official [branding guidance](https://developers.google.com/identity/branding-guidelines); Google Sans is distributed with its license in public/fonts/google-sans-OFL.txt.


## Admin subdomain

Admin có luồng đăng nhập riêng tại https://admin.scarletrose.vn/login. Thêm URL này vào Supabase Redirect URLs cùng các URL khách hàng hiện tại; callback tại Google vẫn là Supabase /auth/v1/callback. Hai host production dùng chung cookie danh tính để xác minh và chuyển đúng khu vực; chỉ user_roles.role = admin được vào Admin. Admin đang đăng nhập không được mở giao diện mua sắm; khách hàng mở Admin được đưa về cửa hàng. Xem [Admin subdomain](ADMIN-SUBDOMAIN.md) cho cấu hình đầy đủ và URL local. Chưa xác nhận allowlist production đã được cập nhật qua dashboard.

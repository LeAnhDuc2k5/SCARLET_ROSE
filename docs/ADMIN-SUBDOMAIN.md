# Admin tại admin.scarletrose.vn

## Đăng nhập và phân quyền

- Cửa hàng phục vụ tại https://scarletrose.vn; quản trị tại https://admin.scarletrose.vn/, đăng nhập tại /login.
- /admin và đường dẫn con trên tên miền chính, www hoặc host lạ trả HTTP 404. Host quản trị không phục vụ trang sản phẩm, giỏ hàng hoặc tài khoản khách.
- Admin dùng email/mật khẩu được cấp riêng. Không có Google, đăng ký hoặc luồng khôi phục của khách trên màn hình Admin. Việc có cùng email với danh tính Google trước đây không cấp quyền quản trị cho phiên Google.
- Quyền dữ liệu yêu cầu đồng thời: user_roles.role=admin, app_metadata.admin_auth_mode=password_only do máy chủ cấp, JWT có AMR password và session_id thuộc phiên Auth còn tồn tại của chính người dùng. Không tin user_metadata hay role do trình duyệt tự khai báo.
- Server Component xác minh getUser và admin_access trước khi render dashboard. Middleware chỉ làm mới cookie Admin; getSession không dùng để phân quyền. RLS, Storage và RPC thực thi cùng điều kiện tại database.
- Khách đăng nhập Google/email như hiện tại. Email Admin nhập tại trang đăng nhập khách được từ chối và hướng dẫn dùng trang Admin; Admin không được đặt hàng bằng tài khoản quản trị. Khách chưa đăng nhập vẫn truy cập cửa hàng công khai.
- Không hiện màn hình “Đang xác minh…” khi đăng nhập hoặc điều hướng. Đổi tab/refresh token của cùng danh tính giữ bản nháp, không kiểm tra quyền lại hoặc tải lại toàn bộ dashboard. Đổi danh tính/đăng xuất sẽ xóa dữ liệu đang hiển thị và về trang đăng nhập Admin. Quyền tại database vẫn được kiểm tra cho từng truy vấn.

## Cookie, phiên và API

- Admin dùng cookie scarlet-rose-admin-session, host-only tại admin.scarletrose.vn, Path=/, Secure, SameSite=Lax; cookie khách scarlet-rose-auth vẫn Domain=.scarletrose.vn để tương thích www/apex. SDK storage/BroadcastChannel khác tên, không dùng chung phiên Admin/khách.
- Admin chỉ đọc cookie của mình; không nhập phiên localStorage cũ hoặc xử lý Google callback cũ. Luồng chuyển localStorage sang cookie và Google PKCE của khách được giữ lại.
- Đăng xuất scope=local chỉ kết thúc phiên hiện tại của khu vực đó, không đăng xuất khách đang mở ở cửa hàng hay thiết bị khác. Cookie do SDK trình duyệt quản lý, không đặt HttpOnly. Không đưa token vào URL, source hoặc Git.
- API vẫn là Supabase Auth, REST/RPC và Storage tại NEXT_PUBLIC_SUPABASE_URL với publishable key. Không có /api/admin cần đổi prefix; không đưa service_role ra trình duyệt.
- HTML/RSC quản trị no-store và noindex; robots.txt của host Admin chặn toàn bộ crawler. Không cache nội dung quản trị ở CDN.

## Cấp và khôi phục tài khoản

Giữ tài khoản/role hiện có để bảo toàn dữ liệu liên quan. Dùng Supabase Auth Admin API ở môi trường tin cậy để gán mật khẩu mạnh và app_metadata.admin_auth_mode=password_only, giữ các app_metadata khác. Không cấp quyền từ form đăng ký hoặc user_metadata. Không lưu mật khẩu hay service-role key trong source, Git, log hoặc tài liệu triển khai.

Áp dụng migration isolate_password_admin_auth sau khi đã cấp mật khẩu và xác minh đăng nhập password thành công. Migration bổ sung điều kiện vào các policy/RPC hiện có, giữ điều kiện nghiệp vụ và sở hữu đơn của khách. Không xóa tài khoản, liên kết danh tính, sản phẩm hoặc tồn kho. Khi cấp thêm Admin sau này, cần role admin và cờ do máy chủ cấp; chỉ role là chưa đủ. Nếu cần cấp lại mật khẩu, người quản lý dùng Auth Admin API hoặc quy trình vận hành riêng; màn hình này không dùng luồng khôi phục khách.

## Local

- http://admin.localhost:3000/ và /login mô phỏng host quản trị, cookie host-only.
- http://localhost:3000/admin và /admin/login là đường dẫn dự phòng chỉ trên loopback; dùng cookie Admin khác tên cookie khách ngay cả cùng host. Chuyển khu vực bằng điều hướng đầy đủ để khởi tạo đúng SDK.
- localhost, 127.0.0.1 và admin.localhost không dùng chung cookie.

## Triển khai VPS / Nginx

Code vẫn chạy chung tiến trình Next.js tại 127.0.0.1:3000; không cần app hay port thứ hai. Workflow CI/CD được giữ nguyên. Push lên main sử dụng quy trình triển khai hiện tại; cấu hình DNS/SSL và Supabase redirect URL cần được xác minh riêng.

1. Kiểm tra DNS admin.scarletrose.vn. Nếu chưa có, tạo record admin trỏ về VPS đang chạy cửa hàng (A hoặc CNAME phù hợp). Không thay nameserver hay xóa record website.
2. Kiểm tra cấu hình Nginx admin.scarletrose.vn hiện có trước khi sửa. Nếu chưa có, dùng HTTP vhost mẫu bên dưới, enable site, kiểm tra nginx -t rồi reload. Nếu đã có, bảo đảm upstream vẫn 127.0.0.1:3000 và Host được giữ nguyên. Không rewrite / thành /admin ở Nginx; Next middleware xử lý việc này.
3. Cấp chứng chỉ HTTPS cho admin.scarletrose.vn (ví dụ Certbot nginx trên VPS đang dùng Let's Encrypt). Không dùng chứng chỉ của miền chính trừ khi chứng chỉ đó thật sự bao gồm subdomain. Giữ xác minh SSL của Cloudflare/trình duyệt.
4. Bổ sung location chặn /admin vào server HTTPS của scarletrose.vn và www.scarletrose.vn nếu muốn thêm lớp chặn tại Nginx. Next middleware đã chặn ở tầng ứng dụng. Không thay thế toàn bộ vhost của website bằng ví dụ dưới đây.
5. Sau nginx -t thành công mới reload. Deploy bản code mới qua quy trình hiện tại và purge riêng cache cũ /admin của Cloudflare nếu từng cache trang đó. Bypass mọi cache rule/page rule trên host admin.scarletrose.vn; không dùng Cache Everything cho Admin.

HTTP vhost mẫu để khởi tạo (Certbot sẽ bổ sung HTTPS/redirect sau khi DNS đúng):

```nginx
server {
    listen 80;
    server_name admin.scarletrose.vn;
    client_max_body_size 110m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass 1;
        proxy_no_cache 1;
    }
}
```

Bổ sung trong server HTTPS của website bán hàng, không phải host Admin:

```nginx
location ~* ^/admin(?:/|$) {
    add_header Cache-Control "private, no-store" always;
    add_header X-Robots-Tag "noindex, nofollow" always;
    return 404;
}
```

Chỉ tin Host do Nginx chuyển đúng từ vhost. Middleware bỏ qua X-Forwarded-Host do client gửi. Tiếp tục bind Next.js trên loopback và chặn truy cập công khai cổng 3000; subdomain không thay thế phân quyền dữ liệu.

## Supabase / Google

Giữ Site URL, OAuth Client và callback Google của khách hiện tại. Admin dùng password nên không cần thêm OAuth redirect URL cho Admin. Các URL Admin cũ trong allowlist không tự cấp quyền; ứng dụng bỏ qua callback cũ và database từ chối AMR OAuth. Không tắt Google provider của khách.

## Kiểm tra sau triển khai

1. Trang chủ/sản phẩm công khai vẫn chạy; /admin trên scarletrose.vn và www trả 404.
2. admin.scarletrose.vn/ chưa đăng nhập chuyển /login; form hiện ngay, không Google và không màn hình xác minh.
3. Đăng nhập Admin bằng mật khẩu được cấp; reload giữ dashboard. Khách và phiên Google của email Admin không vào được dashboard hoặc API quản trị.
4. Mở đồng thời khách tại cửa hàng và Admin tại subdomain, đăng xuất một bên không kết thúc phiên bên kia. Đổi tab/menu không xuất hiện xác minh, không mất bản nháp.
5. Kiểm tra đọc/lưu sản phẩm, tồn kho, đơn hàng, CMS và chính sách bằng dữ liệu kiểm thử được phép. Google của khách, giỏ hàng và checkout giữ hành vi hiện tại.
6. Xác nhận HTTPS, no-store/noindex, robots và CDN không cache Admin. Fixture kiểm thử không chứng minh DNS/SSL production đã được cấu hình.

Kiểm thử local: npm run test:admin-auth-db; các spec admin-isolation, admin-host, admin, login, google-auth, stock, variants-policies và refactor dùng backend giả lập riêng, không ghi dữ liệu production.

## Kết quả xác minh bản cập nhật ngày 10/12/2026

- Migration 20261210070248_isolate_password_admin_auth đã áp dụng trên project Supabase hiện tại. Tài khoản Admin hiện có đã được cấp mật khẩu qua Auth Admin API; không tạo trùng người dùng hoặc đổi ID. Đăng nhập thật xác minh AMR password và RPC admin_access=true.
- Công cụ cấp mật khẩu một lần đã được thay bằng hàm vô hiệu hóa trả 410, bật verify_jwt; không còn mã cấp lại mật khẩu hoạt động. Thông tin đăng nhập chỉ nằm trong tệp local bị Git bỏ qua và thư mục giới hạn quyền đọc.
- Dữ liệu sau migration giữ 36 sản phẩm, 270 biến thể, tổng tồn 6949 và 1 đơn/1 dòng đơn. Policy sản phẩm Nữ hiện có vẫn được giữ nguyên. Không tạo đơn thử hoặc sửa tồn kho production.
- Security advisor không phát hiện vấn đề mới; cảnh báo Leaked Password Protection Disabled đã có trước bản cập nhật, không đổi cấu hình Auth đó.
- Backend đã yêu cầu password-only. Triển khai bản frontend này qua quy trình hiện tại để thay màn hình trên website thật; kiểm thử local không chứng minh website production đã chạy commit mới.

### Kiểm thử hoàn tất

- npm audit: 0 lỗ hổng. Lint: 0 lỗi, 23 cảnh báo có sẵn. typecheck và check:unused đạt. test:unit: 27/27 đạt. test:admin-auth-db đạt. npm run build đạt.
- Các bộ Admin/Auth/Google/login và hồi quy stock, variants-policies, community-popup, refactor đạt trên desktop/mobile. Ca đổi menu không thêm request admin_access đạt trên desktop/mobile/tablet; giao diện đăng nhập không tràn chiều ngang trên cả ba kích thước. Kiểm thử đổi focus/token giữ nguyên bản nháp đạt.
- Bản production local với Supabase thật: đăng nhập password, tải dashboard, đổi menu không xác minh lại, reload giữ phiên, đăng xuất local đều đạt; không ghi dữ liệu nghiệp vụ.
- HTTP production local: trang chủ, privacy-policy, terms-of-service và Admin login 200; /admin và /admin/login trên Host scarletrose.vn 404; Admin root chưa đăng nhập chuyển /login bằng 307, có no-store/noindex. DNS/SSL của website thật không thuộc lần kiểm thử local này.

# Admin tại admin.scarletrose.vn

## Hành vi của bản code này

- Website bán hàng: https://scarletrose.vn (www vẫn là website bán hàng).
- Quản trị: https://admin.scarletrose.vn/; trang đăng nhập riêng: /login.
- /admin và mọi đường dẫn con trên tên miền chính, www hoặc host lạ trả HTTP 404, không redirect sang trang quản trị.
- Trên subdomain quản trị, /admin redirect về / và /admin/login redirect về /login. Các trang khách hàng, sản phẩm và sitemap không được phục vụ tại host quản trị.
- Chỉ tài khoản có user_roles.role = admin được tải dữ liệu quản trị. getUser() xác minh tài khoản; RLS và RPC trong Supabase vẫn là lớp thực thi quyền đọc/ghi dữ liệu.
- Admin đăng nhập email/mật khẩu hoặc Google ngay tại subdomain. Không có đăng ký tài khoản tại đây. Quên mật khẩu dùng luồng khôi phục của website bán hàng.
- Nút Trang quản trị trong hồ sơ mở subdomain; Xem cửa hàng và Về cửa hàng mở website bán hàng.

## Phiên đăng nhập, cookie và API

Ứng dụng hiện dùng Supabase JS với localStorage, không dùng cookie đăng nhập. Trình duyệt cô lập localStorage theo origin. Subdomain Admin dùng thêm storage key riêng scarlet-rose-admin-auth; website bán hàng giữ storage key hiện tại. Không đặt Domain=.scarletrose.vn, không sao chép token qua query string và không tạo cookie dùng chung. Vì vậy cần đăng nhập riêng trên Admin. Không cần di chuyển phiên khách hàng cũ.

Đăng xuất ở cửa hàng và Admin đều gửi scope=local để kết thúc phiên đó, không chủ động đăng xuất các phiên khách hàng khác. SDK tiếp tục lưu phiên và tự làm mới access token. Việc đổi tab vẫn giữ nguyên logic tránh xác minh lại cùng một danh tính ở dashboard.

Toàn bộ API hiện là Supabase Auth, REST/RPC và Storage từ NEXT_PUBLIC_SUPABASE_URL, dùng publishable key và bearer token của người dùng. Không có Next.js /api/admin cần đổi prefix. Subdomain tiếp tục gọi đúng URL tuyệt đối này; không dùng URL tương đối /admin/api, không mở CORS tùy tiện và không đưa service_role ra trình duyệt. Không thay đổi chính sách RLS để cho phép host mới.

Không cache HTML/RSC quản trị; middleware đặt Cache-Control: private, no-store và X-Robots-Tag: noindex, nofollow, noarchive. robots.txt trên host Admin chặn toàn bộ crawler.

## Local

Chạy npm run dev hoặc bản npm run build rồi npm run start:

- http://admin.localhost:3000/ và http://admin.localhost:3000/login: mô phỏng subdomain và dùng phiên Admin riêng. Chrome hỗ trợ localhost subdomains trỏ về loopback.
- http://localhost:3000/admin và /admin/login: đường dẫn dự phòng chỉ trên loopback. Đường dẫn này không mở trên tên miền chính hoặc IP công khai.
- Link Xem cửa hàng từ admin.localhost trỏ về http://localhost:3000/.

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

## Supabase / Google: cấu hình ngoài source code

Trong Supabase Authentication → URL Configuration, giữ Site URL là website bán hàng và giữ các redirect URL khách hàng hiện tại. Thêm chính xác các URL cần dùng, không ghi đè danh sách cũ:

- https://admin.scarletrose.vn/login
- http://admin.localhost:3000/login (chỉ trong giai đoạn phát triển)
- http://localhost:3000/admin/login (chỉ nếu dùng đường dẫn dự phòng local)

Không cần wildcard toàn miền. Nếu chưa có callback khách hàng production, thêm https://scarletrose.vn/customer/login và /customer/reset cho luồng hiện tại.

Google vẫn callback về https://dosswdqklskohiyfxiuu.supabase.co/auth/v1/callback; không đổi Client Secret và không thêm redirect URI Admin trực tiếp vào Google. Supabase sẽ hoàn tất đăng nhập và trả trình duyệt về Admin /login trong allowlist ở trên. Google admin login chỉ hoạt động thật sau khi allowlist đã được cập nhật và ứng dụng Google cho phép tài khoản đó.

Đây là các thao tác hạ tầng/dashboard cần xác minh khi triển khai; kiểm thử fixture không chứng minh DNS, SSL hoặc Google production đã được cấu hình.

Tài liệu: [Next.js 15 middleware](https://nextjs.org/docs/15/app/api-reference/file-conventions/middleware), [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [Supabase sessions](https://supabase.com/docs/guides/auth/sessions).

## Kiểm tra sau triển khai

1. scarletrose.vn/ và trang sản phẩm vẫn chạy; scarletrose.vn/admin, /admin/login và www.scarletrose.vn/admin trả 404.
2. admin.scarletrose.vn/ chưa đăng nhập chuyển /login, không hiện cửa hàng. /admin trên Admin chuyển về /.
3. Đăng nhập admin bằng email và Google; URL cuối là /, reload giữ dashboard. Tài khoản khách bị từ chối; không thấy dữ liệu quản trị.
4. Đăng nhập cửa hàng không tự mở phiên Admin. Đăng xuất Admin không xóa phiên cửa hàng khác. Kiểm tra đổi tab khi đang sửa sản phẩm.
5. Kiểm tra Network: Auth/REST/RPC/Storage đi tới Supabase đúng project, không lỗi 404/CORS; thử lưu sản phẩm/tồn kho bằng dữ liệu kiểm thử được chủ cửa hàng cho phép.
6. Xác nhận no-store/noindex, robots.txt Disallow: /, SSL hợp lệ và không cache nội dung Admin ở CDN.

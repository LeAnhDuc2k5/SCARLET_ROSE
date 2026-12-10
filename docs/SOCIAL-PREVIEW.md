# Metadata và Social Link Preview — SCARLET ROSE

Ngày kiểm tra: 10/12/2026. Next.js 15.5.29. Triển khai theo quy trình main hiện có; các kết quả bản mới dưới đây được xác minh trên production build local, chưa xác nhận preview mới trong ứng dụng mạng xã hội sau deploy.

## Nội dung và cách triển khai

- Title trang chủ: SCARLET ROSE – Thời trang nữ cao cấp.
- Description: Thiết kế dành riêng cho phái đẹp – Tôn vinh nét quý phái, khẳng định đẳng cấp thượng lưu.
- Site name SCARLET ROSE, locale vi_VN, địa chỉ chính https://scarletrose.vn/.
- Một bộ giá trị dùng chung cho title/description, Open Graph và Twitter Card; không phụ thuộc nội dung About hoặc banner trong CMS.
- Favicon tiếp tục dùng biểu trưng thương hiệu hiện tại /brand/scarlet-rose-mark.svg, khai báo đúng image/svg+xml và sizes=any. Không vẽ lại logo.
- Ảnh thương hiệu /brand/social-preview.png là PNG 1200 × 630, tạo sẵn khi build bằng Next ImageResponse từ logo SVG và font Be Vietnam Pro local. Không tải Google Fonts lúc build/request, không phụ thuộc Supabase để phục vụ ảnh.
- Route ảnh riêng tránh metadata file convention ghi đè ảnh sản phẩm. GET/HEAD công khai, không đăng nhập; khai báo width/height/type/alt. Đổi URL ảnh nếu sau này đổi thiết kế và cần làm mới cache mạng xã hội.
- Sản phẩm dùng tên, mô tả, ảnh chính thực từ catalog/biến thể đã chọn. Nếu thiếu ảnh, dùng ảnh thương hiệu; không bịa kích thước ảnh sản phẩm. Open Graph/Twitter dùng một ảnh chính để tránh lặp trường ảnh; JSON-LD vẫn giữ toàn bộ ảnh sản phẩm.
- Danh mục dùng tên đang có trong CMS và mô tả riêng; các trang tất cả sản phẩm, New Arrival, Sale có nội dung phù hợp riêng. Title chia sẻ khớp title trang, gồm tên thương hiệu một lần theo template hiện có.
- Metadata vẫn được tạo trong Server Component, dùng lại getCatalog/getCMS đã memoize. Cấu hình htmlLimitedBots: /.*/ hiện tại được giữ nguyên, nên metadata nằm trong head của HTML ban đầu, không cần JavaScript. [Tài liệu Next.js 15](https://nextjs.org/docs/15/app/api-reference/config/next-config-js/htmlLimitedBots).

Canonical giữ nguyên công thức hiện có, bao gồm sản phẩm có query biến thể vẫn trỏ về sản phẩm gốc. Next.js chuẩn hóa URL root trong HTML thành https://scarletrose.vn, tương đương https://scarletrose.vn/; hành vi này đã có trên website trước bản sửa. Không đổi trailingSlash hay thêm thẻ canonical thủ công.

Không thay đổi giao diện storefront, database, OAuth, Admin, middleware, next.config, sitemap, robots.txt, các hàm Schema/JSON-LD hoặc escaping JSON-LD. Đã đối chiếu nội dung các phần này với HEAD; chỉ phần publicMetadata của seo.ts thay đổi.

## Kết quả kiểm tra website đang chạy

Nguồn HTML trang chủ trước thay đổi: title SCARLET ROSE | Thời trang nữ; og:title SCARLET ROSE; description SCARLET ROSE tại SCARLET ROSE.; ảnh banner WebP chưa có width/height. Trang sản phẩm /sanpham/16 có dữ liệu thực; danh mục /danh-muc/nu/ao có title riêng nhưng description ngắn chung chung.

- Kiểm tra HTTPS https://scarletrose.vn/ bằng Mozilla, Googlebot, facebookexternalhit, Facebot, ZaloPC, Twitterbot: tất cả HTTP 200, có metadata trong head, không gặp Cloudflare challenge. Header server=cloudflare, cf-cache-status=DYNAMIC.
- robots.txt, sitemap.xml, favicon SVG và banner đang công bố đều HTTP 200 khi dùng User-Agent Facebook.
- Nginx tại origin được xác định từ workflow hiện có: HTTP 301 về HTTPS chính thức; HTTPS 200 với SNI/Host scarletrose.vn, chứng chỉ được xác minh bình thường, Accept-Encoding gzip, deflate nhận gzip. Không bỏ qua TLS hoặc thay cấu hình Nginx/Cloudflare.
- Đây là kiểm tra GET bên ngoài với User-Agent mô phỏng và kiểm tra Firecrawl độc lập cho trang chủ, /sanpham/16, /danh-muc/nu/ao. Không phải kiểm chứng toàn bộ IP bot chính thức hay màn hình preview thực tế trong từng ứng dụng. Không có quyền đọc dashboard WAF và không thay các luật bảo mật.

## File thay đổi

| File | Nội dung |
| --- | --- |
| app/layout.tsx | Giá trị mặc định chính thức và khai báo favicon logo hiện tại |
| app/features/seo/branding.ts | Nội dung chính thức và thông số ảnh thương hiệu dùng chung |
| app/features/seo/seo.ts | Đồng bộ metadata trang chủ, sản phẩm và danh mục; giữ nguyên phần Schema/sitemap |
| app/brand/social-preview.png/route.tsx | PNG thương hiệu 1200 × 630, build từ tài nguyên local |
| tests/unit/seo.test.cjs | Kiểm thử nội dung, ảnh chính, fallback và danh mục |
| tests/social-preview.spec.ts | Kiểm tra raw HTML cho crawler, chống lặp metadata và PNG/favicons |
| docs/SOCIAL-PREVIEW.md | Báo cáo và hướng dẫn kiểm tra sau deploy |

## Kiểm thử

- Unit: 29/29 đạt.
- SEO integration hiện có: 7/7 đạt; gồm dữ liệu thực, không JavaScript, giá/tồn kho cập nhật, script injection và sitemap.
- Social preview integration: 8/8 đạt; gồm sáu User-Agent, PNG đúng kích thước và metadata danh mục/CMS.
- Typecheck đạt. Lint: 0 lỗi, 23 cảnh báo có sẵn, không thêm cảnh báo.
- Build production đạt. PNG đã kiểm tra trực quan, 1200 × 630, 48.688 byte, hiển thị đủ dấu tiếng Việt. Kiểm tra HTTP sau build với SITE_URL production đạt: trang chủ, /sanpham/16, /danh-muc/nu/ao HTTP 200; title/OG/Twitter đồng bộ trong head; PNG GET/HEAD 200, image/png. Canonical và JSON-LD trang chủ bằng dữ liệu HTML live trước thay đổi; robots.txt và sitemap.xml HTTP 200.
- .env.local trên máy phát triển không có SITE_URL, nên theo cơ chế hiện có bản local mặc định noindex và không xuất canonical/OG URL. Khi kiểm thử production đã truyền SITE_URL=https://scarletrose.vn vào tiến trình build/start, không sửa .env hay logic siteOrigin. Production đang chạy đã có origin đúng theo HTML kiểm tra.

## Kiểm tra sau deploy

1. Xác nhận đúng commit đang chạy. Mở View Source trang chủ, trang sản phẩm và danh mục; kiểm tra một title, một description, mỗi trường OG/Twitter chính một lần và một canonical. Không chỉ kiểm tra DOM sau JavaScript.
2. Mở https://scarletrose.vn/brand/social-preview.png: HTTP 200, image/png, 1200 × 630. Kiểm tra GET/HEAD với facebookexternalhit và Zalo, không redirect đăng nhập hoặc Cloudflare challenge. Nếu bị chặn, xem WAF events theo request thực; không tắt bảo vệ toàn website hoặc cho phép truy cập quản trị.
3. Dùng [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) với trang chủ, chọn Scrape Again để làm mới cache rồi kiểm tra link mới trên Facebook/Messenger. Cache của bài chia sẻ cũ có thể không được cập nhật tự động.
4. Gửi thử link mới qua Zalo và kiểm tra tiêu đề/ảnh/mô tả. Zalo có cache riêng; nếu còn ảnh cũ, kiểm tra lại HTML và URL ảnh trước khi yêu cầu làm mới cache. Không đổi canonical, robots hoặc sitemap để xử lý cache preview.
5. Kiểm tra thêm một sản phẩm có query biến thể và một danh mục: thông tin chia sẻ đúng trang, canonical vẫn như trước, JSON-LD không đổi.

Ảnh 1200 × 630, khai báo kích thước và cách làm mới cache tuân theo [Meta Images in Link Shares](https://developers.facebook.com/documentation/sharing/webmasters/images). Cách tạo ảnh dùng [Next.js 15 ImageResponse](https://nextjs.org/docs/15/app/api-reference/functions/image-response). Bản preview mới chỉ có hiệu lực trên tên miền chính sau khi deploy; chưa kiểm chứng trực tiếp preview mới trong Zalo/Facebook/Messenger ở thời điểm sửa local.

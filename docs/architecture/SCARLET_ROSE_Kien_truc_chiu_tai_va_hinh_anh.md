# Kiến trúc chịu tải và hình ảnh cho SCARLET ROSE

Ngày thiết kế 30 tháng 11 năm 2026. Phạm vi ra mắt là một cửa hàng SCARLET ROSE, dùng Supabase làm backend. Thiết kế phục vụ nhiều khách đồng thời, giữ đúng đơn và tồn kho, đồng thời hiển thị sắc nét ảnh mẫu độ phân giải cao.

Tách lưu lượng xem hàng, giao dịch mua hàng và xử lý ảnh. Trang công khai và ảnh được phục vụ chủ yếu từ cache và CDN; PostgreSQL quyết định giá, tồn kho và đơn hàng; tác vụ nặng chạy nền với giới hạn tài nguyên riêng.

## Mục tiêu tải ban đầu

Các số sau là mục tiêu nghiệm thu để chọn cấu hình, chưa phải công suất đã được kiểm chứng.

| Nội dung | Mục tiêu thiết kế |
| --- | --- |
| Khách đang sử dụng | 1.000 người đang sử dụng đồng thời, có xem hàng, tìm kiếm, chọn biến thể, thêm giỏ và đặt hàng; không chỉ mở tab chờ |
| Lưu lượng ứng dụng | 100 yêu cầu mỗi giây trong 30 phút, không tính file ảnh, JS và CSS |
| Cơ cấu 100 yêu cầu mỗi giây | 60 xem sản phẩm, 20 xem danh mục, 10 tìm kiếm và lọc, 5 xem dữ liệu cá nhân, 5 tạo đơn |
| Tải đột biến | 300 yêu cầu mỗi giây trong 2 phút để kiểm tra giới hạn và phục hồi |
| Dữ liệu tổng hợp | 10.000 sản phẩm, 50.000 biến thể, 100.000 đơn lịch sử; có tập ảnh để thử riêng |
| Đọc dữ liệu qua API | p95 không quá 800 ms ở tải mục tiêu |
| Tạo đơn | p95 không quá 1,5 giây, p99 không quá 3 giây ở tải mục tiêu, không gồm thao tác của khách hoặc dịch vụ thanh toán ngoài |
| Tính đúng giao dịch | Không bán vượt tồn, không tạo đơn trùng khi thử lại, không ghi nhận thanh toán hoặc hoàn tiền trùng |
| Lỗi ở tải mục tiêu | 5xx và timeout dưới 0,5%; 429 và 503 do giới hạn tải dưới 0,1% đối với yêu cầu hợp lệ |
| Hiển thị trên thiết bị thật | LCP không quá 2,5 giây và CLS không quá 0,1 ở phân vị 75 theo nhóm thiết bị và mạng đã thống nhất |

Một nghìn phiên không tương đương một nghìn truy vấn cơ sở dữ liệu hoặc một nghìn lần đặt hàng mỗi giây. Kịch bản tạo đơn 5 lần mỗi giây là tải kỹ thuật cố ý cao, không phải dự báo doanh số.

## Tổ chức mã nguồn OOP

Áp dụng [Kiến trúc OOP](SCARLET_ROSE_OOP_Architecture.md) và [Phân chia module](SCARLET_ROSE_Module_Design.md). Package commerce chứa 17 module, mỗi module có domain, application, infrastructure và public API riêng. Workflow liên module ở lớp ngoài, được composition root lắp bằng constructor injection.

Giá, trạng thái đơn, tồn, đổi trả và đối soát phải dựa trên PDF chức năng v3.0. Domain bảo vệ quy tắc bằng aggregate và value object; repository interface ở application, adapter Supabase hoặc PostgreSQL ở infrastructure. Mọi capability của một workflow giao dịch dùng cùng Unit of Work và cùng kết nối PostgreSQL.

Cấu trúc lớp và OOP giúp quản lý trách nhiệm và thay adapter; công suất vẫn phải được kiểm tra bằng load test. Worker ảnh tiếp tục có tài nguyên riêng, còn cache và CDN phục vụ phần xem hàng.

## Thành phần và đường đi dữ liệu

```mermaid
flowchart TD
    U[Khách truy cập] --> E[Vercel CDN và WAF]
    E --> C[Trang và dữ liệu công khai đã cache]
    E --> A[Next.js API cho dữ liệu động]
    A --> R[Redis dùng chung cho giới hạn tải]
    A --> H[Supabase Auth và Data API]
    A --> P[Transaction pooler cho giao dịch SQL]
    H --> D[(Supabase PostgreSQL)]
    P --> D
    D --> Q[Outbox và Supabase Queues]
    Q --> W[Worker nghiệp vụ]
    W --> M[Email và vận chuyển]
    AD[Quản trị tải ảnh] --> O[Storage chứa bản gốc riêng tư]
    AD --> A
    Q --> I[Worker ảnh Node.js và Sharp riêng]
    O --> I
    I --> S[Storage chứa ảnh web đã xử lý]
    S --> IC[Supabase Storage CDN]
    IC --> U
```

Next.js và TypeScript phục vụ website cùng trang quản trị. Supabase cung cấp PostgreSQL, Auth, Storage, Queues và Cron. Vercel phục vụ ứng dụng, cache và WAF. Redis được quản lý, ưu tiên Upstash qua HTTP, giữ bộ đếm giới hạn tải chung giữa các instance; Redis không quyết định tồn kho, giá hoặc kết quả thanh toán. [Tài liệu Upstash](https://upstash.com/docs/redis/sdks/ratelimit-ts/overview)

Worker ảnh chạy trong container Node.js riêng. Worker nghiệp vụ có tiến trình và giới hạn đồng thời riêng. Khởi điểm thử nghiệm worker ảnh là 2 vCPU, 4 GB RAM và một ảnh đang xử lý mỗi container; tăng số container sau khi đo RAM, tốc độ xử lý và băng thông. Không gộp encode ảnh lớn vào request đặt hàng hoặc request mở trang.

Ưu tiên Supabase, API động và worker ở Singapore nếu khả dụng và phù hợp khách Việt Nam. CDN vẫn phân phối toàn cầu. Hàm chạy gần cơ sở dữ liệu để giảm độ trễ. [Cấu hình vùng Vercel](https://vercel.com/docs/functions/configuring-functions/region)

## Cache cho trang công khai

Cấu hình cache rõ theo loại dữ liệu, không giả định truy vấn Supabase SDK tự có cache. Dùng cache và revalidation của phiên bản Next.js được khóa trong dự án. Trang xem hàng chỉ chứa dữ liệu công khai; tài khoản và giỏ tải ở phần riêng để cookie không làm toàn bộ trang mất khả năng dùng chung cache. [Cache Next.js](https://nextjs.org/docs/app/getting-started/caching)

| Dữ liệu | Chính sách khởi điểm | Cách bảo đảm cập nhật |
| --- | --- | --- |
| Trang chủ, menu, bộ sưu tập | Cache dùng chung 5 phút | Vô hiệu hóa sau khi quản trị công bố |
| Mô tả, ảnh và giá niêm yết sản phẩm | Cache dùng chung 60 giây | Vô hiệu hóa theo sản phẩm; kiểm tra lại giá lúc đặt |
| Danh mục phổ biến | Cache dùng chung 60 giây | Key gồm danh mục, bộ lọc, thứ tự và trang |
| Tìm kiếm tự do | Giới hạn kết quả và thời gian truy vấn; cache ngắn khi phù hợp | Chuẩn hóa từ khóa, tránh số key không kiểm soát |
| Tồn còn bán hiển thị | Cache tối đa 5 giây nếu dùng chung | Chỉ tham khảo; giữ hàng kiểm tra trực tiếp tại PostgreSQL |
| Hồ sơ, giỏ lưu máy chủ, đơn, thanh toán | Không shared cache; trả private và no-store | Kiểm tra quyền với mỗi yêu cầu |

Các thời gian trên là cấu hình dự án, không phải bảo đảm của nhà cung cấp. Cache key không chứa dữ liệu cá nhân. Cache khuyến mãi không vượt thời điểm bắt đầu hoặc kết thúc gần nhất; checkout kiểm tra hiệu lực bằng đồng hồ máy chủ.

Sau thay đổi sản phẩm, commit dữ liệu kèm sự kiện outbox; worker vô hiệu hóa cache và thử lại nếu lỗi. Hàng bị ẩn bị chặn mua ngay tại giao dịch dù trang công khai còn cache cũ. Gộp các lần làm mới cùng key; cho phép trả bản cache cũ của nội dung công khai trong giới hạn đã đặt khi làm mới, tránh hàng loạt request cùng truy vấn nguồn. Không dùng dữ liệu giao dịch cũ để xác nhận mua.

Làm nóng trang và ảnh bán chạy trước chiến dịch. Theo dõi cache hit riêng cho ảnh và HTML; thử cả cache lạnh, không chỉ lượt xem lặp.

## Cơ sở dữ liệu và kết nối

Đọc thông thường dùng Supabase Data API qua HTTP, có RLS và quyền bảng đúng vai trò. Giao dịch SQL nhiều bước chạy phía máy chủ qua transaction pooler. Data API không cần PostgreSQL client pool trong trình duyệt. Với SQL từ serverless, giới hạn pool nhỏ tại mỗi instance và giới hạn toàn hệ thống theo ngân sách thực tế. Cấu hình prepared statements và tính năng phụ thuộc session tương thích pooler. [Kết nối Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)

Ngân sách kết nối gồm PostgREST, Auth, API giao dịch, worker, Cron, công cụ quản trị và dự phòng. Tổng pool không chiếm hết kết nối PostgreSQL. Chọn số kết nối bằng benchmark và giới hạn compute; không nhân kết nối theo số khách hoặc tăng max connections để thay tối ưu truy vấn. [Giới hạn pool](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits)

| Nhóm dữ liệu | Ràng buộc cần có |
| --- | --- |
| Sản phẩm và biến thể | Slug duy nhất, SKU duy nhất, không trùng tổ hợp màu và kích cỡ trong một sản phẩm |
| Kho | Một dòng mỗi biến thể và kho; thực có, đang giữ và cách ly không âm; giữ cộng cách ly không vượt thực có |
| Đơn và dòng đơn | Lưu giá, ưu đãi, tên và biến thể tại thời điểm đặt; tiền dùng số nguyên VND |
| Giữ hàng | Có trạng thái, thời hạn và liên kết đơn; mỗi lần giữ chỉ được giải phóng một lần |
| Chống lặp | Unique theo actor và idempotency key, lưu hash payload cùng kết quả |
| Thanh toán | Unique theo nhà cung cấp và mã giao dịch hoặc sự kiện tương ứng |
| Outbox và ảnh | Khóa sự kiện duy nhất, phiên bản ảnh, trạng thái xử lý; không chứa file ảnh nhị phân |

Chỉ mục khởi điểm gồm đơn theo khách và thời gian; đơn theo trạng thái và thời gian; giữ hàng hoạt động theo hạn hết; biến thể theo sản phẩm; danh mục theo sản phẩm; các cột dùng trong RLS và khóa ngoại thường truy vấn. Kiểm tra kế hoạch thực thi với dữ liệu đại diện trước khi thêm chỉ mục vì chỉ mục cũng làm tăng chi phí ghi.

Danh sách trả tối đa 24 đến 48 sản phẩm mỗi lần, chỉ lấy trường cần và ảnh đại diện. Dùng cursor có khóa phân xử duy nhất cho danh sách dài, tránh truy vấn riêng từng ảnh hoặc biến thể. Tìm kiếm tiếng Việt có dữ liệu chuẩn hóa và chỉ mục thích hợp, giới hạn độ dài từ khóa; debounce khoảng 300 ms và hủy request cũ. Báo cáo quản trị dùng bảng tổng hợp cập nhật nền thay vì quét mọi đơn khi mở dashboard.

## Đặt hàng đúng khi nhiều khách mua cùng lúc

Tạo đơn là transaction đồng bộ ngắn. Chỉ báo thành công sau khi đơn và giữ kho đã commit.

1. API xác minh tài khoản hoặc phiên khách, giới hạn tải và nhận idempotency key. Khách vãng lai dùng định danh phiên do máy chủ ký; không tin actor tùy ý từ trình duyệt.
2. Cùng key và payload trả kết quả đã lưu; cùng key khác payload bị từ chối. Unique constraint trong database chặn hai request đồng thời vượt qua kiểm tra.
3. Bắt đầu transaction, khóa biến thể theo cùng thứ tự ID trong mọi luồng đặt, hủy và đổi trả. Đọc lại giá, ưu đãi, trạng thái mở bán, phí giao và tồn. Giới hạn lượt mã giảm giá được kiểm tra và giữ nguyên tử.
4. Giữ hàng có điều kiện đủ tồn; tạo đơn, dòng đơn, giữ kho, sự kiện kho, kết quả chống lặp và outbox trong cùng transaction. Một dòng không đủ hàng thì rollback toàn bộ.
5. Commit và trả mã đơn. Email hoặc vận chuyển chạy sau commit; không giữ row lock khi gọi dịch vụ ngoài. [Khóa PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html)
6. Nếu timeout sau commit, thử lại bằng cùng key và tra cứu kết quả có kiểm tra quyền. Không tạo key mới khi chưa biết đơn trước có thành công không.

Timeout transaction API khởi điểm khoảng 3 giây và lock timeout khoảng 500 ms, điều chỉnh bằng benchmark. Thử lại xung đột khóa có giới hạn, jitter và cùng key trong ngân sách request. Hết hàng hoặc giá thay đổi trả kết quả nghiệp vụ rõ ràng.

Cron giải phóng giữ hàng hết hạn theo lô nhỏ, phối hợp khóa và trạng thái với thanh toán và hủy. Thời hạn giữ theo phương thức thanh toán cần theo chính sách đã chốt; 24 giờ cho chuyển khoản trong tài liệu chức năng vẫn là đề xuất. Đơn đã nhận tiền không tự hủy theo hạn chưa thanh toán. Hoàn tiền và nhập kho hàng trả có khóa chống lặp riêng.

Khi thêm cổng thanh toán, xác minh chữ ký webhook và ghi sự kiện vào inbox bền vững trước khi xác nhận đã nhận. Worker đối soát, chuyển trạng thái có điều kiện; không tin trang trình duyệt quay về là bằng chứng thu tiền. Đối soát định kỳ trạng thái chưa rõ với nhà cung cấp.

## Hàng đợi và giới hạn tải

Outbox được ghi cùng transaction. Worker chuyển sự kiện sang hàng đợi hoặc thực thi theo loại tác vụ; bước chuyển có thể lặp nên consumer phải chống lặp. Supabase Queues lưu thông điệp bền vững trong PostgreSQL; giao thông điệp không thay thế tính chống lặp của tác vụ bên ngoài. [Supabase Queues](https://supabase.com/docs/guides/queues)

Tách hàng đợi giao dịch, thông báo, vận chuyển và ảnh. Mỗi nhóm có timeout, visibility timeout, lease và giới hạn đồng thời; gia hạn lease khi job dài. Retry có backoff và jitter; lỗi nhiều lần chuyển sang hàng cần xử lý. Email dùng idempotency nhà cung cấp nếu có; lưu kết quả để đối soát.

Queue cũng dùng tài nguyên database. Payload chỉ chứa ID và đường dẫn; dọn thông điệp hoàn tất theo lô. Giảm concurrency worker khi checkout hoặc database quá tải. Tách worker không tự cấp thêm CPU cho PostgreSQL.

WAF giới hạn lưu lượng bất thường theo IP. API dùng bộ đếm Redis chung theo actor, cộng giới hạn checkout toàn ứng dụng. Không dùng biến trong RAM một instance để đếm toàn hệ thống. WAF có bộ đếm theo vùng nên không thay thế giới hạn tổng tập trung. [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

Khởi điểm thử nghiệm là tối đa 20 giao dịch checkout API đang chạy toàn ứng dụng, điều chỉnh theo benchmark. Bộ cấp slot Redis dùng thao tác nguyên tử, lease dài hơn timeout giao dịch và giải phóng theo token chủ sở hữu. Hết slot trả 503 kèm Retry-After, giữ giỏ; vượt giới hạn theo khách trả 429. Redis lỗi thì checkout tạm từ chối có kiểm soát, trang và ảnh đã cache vẫn phục vụ. Không tự bỏ mọi giới hạn khi database đang chịu tải.

Không xếp hàng vô hạn trong request. Ở tải mục tiêu, từ chối phải dưới ngưỡng nghiệm thu, không dùng việc chặn tất cả đơn để đạt chỉ số khỏe. Flash sale vượt công suất đã đo có thể cần phòng chờ trước checkout.

## Ảnh mẫu độ phân giải cao

Giữ nguyên file gốc riêng tư cùng checksum, kích thước và phiên bản; không ghi đè bản gốc. Database lưu đường dẫn và metadata, không lưu base64. Ảnh web công khai đã duyệt phục vụ qua Storage CDN, quyền ghi chỉ dành cho quản trị và worker. Cache có thể bị loại bỏ; lượt đầu vẫn có thể phải lấy từ nguồn. [Storage CDN](https://supabase.com/docs/guides/storage/cdn/fundamentals)

Quản trị upload trực tiếp đến Storage bằng phiên có quyền; ảnh lớn dùng resumable upload. API Next.js cấp phép và xác nhận, không chuyển file gốc qua API đặt hàng. Khi hoàn tất, kiểm tra quyền với object, dung lượng và metadata trước khi ghi job idempotent. Dọn upload bỏ dở theo tuổi và trạng thái. [Resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads)

Giới hạn thử nghiệm là 50 MB và 80 megapixel cho JPEG, PNG và WebP; kiểm tra định dạng thực khi giải mã. Chốt mức nhận sau khi đo tập ảnh mẫu. File vượt mức có thông báo để chuẩn bị lại hoặc đi luồng riêng. Worker tự xoay đúng hướng, chuẩn hóa sRGB, tạo biến thể tuần tự theo ngân sách RAM. Không tự thay màu hoặc áp hiệu ứng làm đẹp. [Resize Sharp](https://sharp.pixelplumbing.com/api-resize/), [Đầu ra và profile màu](https://sharp.pixelplumbing.com/api-output/)

| Vai trò | Chiều rộng file ảnh | Ngân sách file tham khảo |
| --- | --- | --- |
| Thumbnail và giỏ | 240 px | 15 đến 40 KB |
| Thẻ sản phẩm | 480, 768 hoặc 1.200 px tùy thiết bị | 50 đến 200 KB |
| Ảnh chính sản phẩm | 1.200 hoặc 1.600 px | 180 đến 500 KB |
| Phóng to | 2.400 px, thêm 3.200 px nếu nguồn và nhu cầu cho phép | 400 KB đến 1,5 MB |
| Banner | Bản riêng điện thoại và desktop theo bố cục đã duyệt | Đo từng banner, không ép mức làm mất chi tiết |

Chiều rộng là pixel thật; chiều cao theo tỷ lệ nguồn. Không phóng vượt kích thước gốc. Crop thẻ và banner phải xem trước, ảnh chi tiết giữ toàn bộ sản phẩm. Dung lượng là mục tiêu mềm: nếu vải, đường may hoặc màu bị ảnh hưởng thì tăng chất lượng hoặc dung lượng và đo lại.

Khởi điểm đánh giá WebP chất lượng 85; có JPEG fallback khi cần. AVIF bổ sung sau khi so chất lượng và thời gian encode. Mọi biến thể tạo từ bản gốc, không nén tiếp bản dẫn xuất. Chỉ đánh dấu ready khi các bản bắt buộc đã đủ; khi thay ảnh giữ phiên bản công khai trước đó đến lúc bản mới sẵn sàng.

Trình duyệt chọn qua srcset và sizes theo kích thước CSS cùng mật độ điểm ảnh. Ví dụ ảnh rộng 600 CSS px trên màn hình 2x cần khoảng 1.200 pixel thật; màn hình 3x có thể nhận bản lớn hơn khi phù hợp. Dùng next/image với custom loader ánh xạ các file đã có; tránh optimizer chạy lần nữa. Đặt width, height hoặc aspect ratio giữ bố cục. [Next.js Image](https://nextjs.org/docs/app/api-reference/components/image)

Ảnh có khả năng là LCP được yêu cầu sớm từ HTML và không lazy load. Ảnh ngoài màn hình tải khi sắp xuất hiện; ảnh zoom tải khi khách mở zoom. Không tự tải toàn bộ gallery hoặc file gốc. Placeholder không được tính là ảnh đã tải xong.

File có hash nội dung hoặc phiên bản; URL bất biến được cache dài, thay ảnh thì đổi URL. Kiểm tra Cache-Control trên response thật. Chỉ tạo một tập kích thước đã duyệt, không mở resize tùy ý theo query của khách.

Duyệt ảnh trên điện thoại phổ biến và màn hình 2x, với vải đen, vải sáng, đường may nhỏ, họa tiết và gradient. So bản gốc ở tỷ lệ hiển thị thực và zoom trên thiết bị tham chiếu. sRGB giúp thống nhất pipeline nhưng màu nhìn thấy còn phụ thuộc màn hình và hiệu chuẩn. Chất lượng phải được duyệt cùng tốc độ, không dùng ảnh mờ để đạt điểm hiệu năng.

## Quyền truy cập và vận hành

Bảng mở qua Data API có RLS và grants đúng vai trò; đánh chỉ mục cột dùng trong chính sách. JWT khách được chuyển tiếp đúng khi đọc dữ liệu cá nhân. SQL ghi đơn dùng tài khoản máy chủ quyền hạn giới hạn; API kiểm tra actor, quyền sở hữu và quyền nhân viên. Trình duyệt không được trực tiếp sửa tồn, số tiền thu hoặc trạng thái thanh toán. Service role không đưa ra frontend; quyền admin không lấy từ user metadata. Hàm đặc quyền nếu cần phải hạn chế quyền execute và đặt search path an toàn.

Tra cứu đơn khách vãng lai giới hạn số lần thử và dữ liệu trả về; định danh phiên không lộ trong shared cache hoặc log. Bản gốc và ảnh đổi trả ở bucket riêng tư. Kiểm tra quyền đọc, upload, thay thế và xóa Storage trước ra mắt.

Ghi trace ID và theo dõi p95, p99, timeout, 5xx, 429, từ chối hết slot, cache hit, CPU, RAM, I/O, kết nối, thời gian đợi pool, lock wait, deadlock, độ trễ queue và băng thông ảnh. Đối soát đơn, tiền và kho định kỳ. Log không chứa khóa bí mật, mật khẩu hoặc dữ liệu khách đầy đủ.

Ngưỡng cảnh báo thử nghiệm: CPU trên 70% trong 10 phút; ngân sách kết nối dùng trên 70% trong 5 phút; API vượt SLO trong 5 phút; sự kiện nghiệp vụ chờ quá 60 giây. Queue ảnh có ngưỡng riêng theo thời gian xuất bản. Dùng pg_stat_statements và kế hoạch thực thi để điều tra trước khi nâng compute. Autoscale Next.js không tự tăng năng lực PostgreSQL. [Hiệu năng Supabase](https://supabase.com/docs/guides/platform/performance)

Production dùng gói phù hợp sử dụng thương mại, backup và giám sát giới hạn từng dịch vụ. Chọn compute database qua benchmark, không coi tên gói là bằng chứng đủ tải. Có cảnh báo chi phí egress. Sao lưu bản gốc theo chính sách riêng vì khôi phục database không thay thế phục hồi object ảnh; diễn tập restore và chốt RPO, RTO cùng cấu hình backup.

## Kiểm thử trước ra mắt

Staging riêng dùng dữ liệu tổng hợp, vùng và loại compute dự kiến production. Email giả lập, thanh toán sandbox; báo cáo ghi cấu hình, phiên bản và dữ liệu thử.

1. k6 dùng arrival rate để giữ lưu lượng đầu vào khi hệ thống chậm, kèm mô phỏng 1.000 phiên có khoảng dừng. Tăng 100, 300, 500 rồi 1.000 phiên; chạy tải mục tiêu 30 phút và soak test 2 giờ. Theo dõi dropped iterations và giới hạn máy phát tải. [Mô hình k6](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/)
2. Thử cache nóng, cache lạnh và nhiều khách cùng truy cập một sản phẩm vừa bị vô hiệu hóa cache. Phân bố cả sản phẩm phổ biến và ít xem; đo riêng CDN và origin.
3. Thêm bài 1.000 phiên đồng thời tải lại hoặc chuyển trang trong cửa sổ 1 đến 5 giây; đo cả cache nóng và cache lạnh, tránh chỉ kiểm tra lưu lượng trung bình. Nhiều khách cùng mua SKU còn một chiếc: chỉ một lần giữ thành công, không tồn âm. Thử giỏ nhiều SKU theo thứ tự khác nhau và mã giảm giá có lượt dùng cuối.
4. Lặp key, mất phản hồi sau commit, worker chạy lại, webhook lặp, hết hạn cùng lúc nhận tiền: không có đơn, trừ kho hoặc ghi nhận tiền trùng.
5. Vừa có 1.000 phiên vừa upload lô 100 ảnh mẫu lớn: ảnh xếp hàng, checkout vẫn đạt SLO. Đo RAM theo megapixel, không chỉ dung lượng file nén.
6. Tắt Redis và từng nhóm worker hoặc dịch vụ bên ngoài; kiểm tra phản ứng và phục hồi. Tăng 300 RPS trong 2 phút để đo lỗi có kiểm soát và thời gian phục hồi.
7. Dùng trình duyệt thật đo ảnh, LCP, CLS và chọn biến thể ở 1x, 2x, 3x. k6 HTTP không tự mô phỏng toàn bộ tải ảnh, giải mã và render như trình duyệt.
8. Đo egress và chi phí mỗi phiên, mỗi đơn, mỗi lô ảnh. Chọn cấu hình còn khoảng 30% dư địa theo nút thắt đã đo. Chỉ công bố mức chịu tải cùng workload và cấu hình đã vượt bài thử.

Khi tăng tải, tối ưu cache và truy vấn trước, rồi điều chỉnh compute, pool và giới hạn nhận giao dịch cùng nhau. Read replica hoặc dịch vụ tìm kiếm riêng chỉ thêm theo số đo; checkout và giữ kho vẫn dùng nguồn ghi chính.

## Mở rộng sau mốc một nghìn người

Tổ chức ban đầu theo ứng dụng có các module nghiệp vụ rõ ràng, cùng database giao dịch chính. Các module catalog, inventory, checkout, payments, customers, media, notifications và reporting có ranh giới dữ liệu, giao diện gọi và quyền ghi riêng. Module khác không tự sửa bảng kho hoặc trạng thái thanh toán. Những luồng cốt lõi vẫn dùng transaction trong cùng PostgreSQL để giữ tính nhất quán.

API Next.js không giữ giỏ, đơn, idempotency hoặc số tồn chỉ trong RAM. Giỏ khách vãng lai có thể lưu cục bộ để phản hồi nhanh, nhưng xác nhận mua luôn qua máy chủ. Session dùng cookie phù hợp và Supabase Auth; giới hạn tải dùng Redis chung. Cache cục bộ chỉ là tối ưu có thể bỏ đi. Nhờ vậy thêm instance không làm thất lạc phiên hoặc khác kết quả giữa máy.

Trong từng module tách domain, application và infrastructure; host web là adapter HTTP. Use case phụ thuộc port, repository cụ thể được inject tại composition root, tránh rải SQL trong giao diện. API có hợp đồng đầu vào, lỗi, cursor và key chống lặp ổn định; sự kiện có phiên bản, event ID và correlation ID. Consumer chấp nhận các trường bổ sung tương thích và chống lặp theo event ID.

| Mức tăng | Thay đổi ưu tiên | Điều kiện trước khi mở tải |
| --- | --- | --- |
| Tối ưu tại 1.000 người | Cache công khai, chỉ mục, query, ảnh responsive và giới hạn tải | Vượt các bài nghiệm thu với cấu hình đã ghi nhận |
| Tăng dần lên vài nghìn | Điều chỉnh instance web, compute PostgreSQL, pool và concurrency worker độc lập | Benchmark lại workload và điểm nóng, giữ dư địa theo nút thắt |
| Mục tiêu tiếp theo 10.000 người | Đánh giá replica cho đọc chấp nhận trễ, dịch vụ tìm kiếm riêng và tách tác vụ báo cáo | Thiết kế lại ngân sách tải, kiểm tra consistency và kiểm thử đủ mốc trước công bố |
| Chiến dịch dồn vào ít sản phẩm | Làm nóng cache, admission control, phòng chờ nếu cần | Đo tranh chấp SKU và giới hạn giao dịch nguồn ghi chính |

Các mức trên là lộ trình, không phải công suất bảo đảm của một gói hạ tầng. Tăng instance web có thể làm nghẽn database nhanh hơn nếu không giữ ngân sách kết nối và tốc độ nhận giao dịch.

Chuẩn hóa cấu hình về vùng, timeout, pool, số worker, số job đồng thời, TTL cache, giới hạn upload và admission control; thay qua cấu hình có lịch sử và rollback thay vì sửa logic nghiệp vụ. Autoscale worker dựa trên tuổi và độ dài queue nhưng có trần theo tài nguyên database, RAM và dịch vụ bên ngoài.

Nếu dùng read replica, định tuyến catalogue hoặc báo cáo chấp nhận trễ sang replica; sau cập nhật cá nhân cần đọc nhất quán thì dùng primary. Checkout, giữ kho, giới hạn coupon và ghi nhận tiền luôn dùng primary. Chỉ thêm replica sau khi xác minh query và cơ chế RLS hoặc API phù hợp với đường đọc thực tế.

Mọi thay đổi schema lớn đi theo mở rộng trước, chuyển luồng sau, dọn cũ cuối; backfill theo lô và giới hạn tốc độ, chỉ mục lớn có kế hoạch giảm khóa. Chạy worker và phiên bản web cũ mới đồng thời phải đọc được cùng sự kiện trong giai đoạn chuyển tiếp. Có staging, CI, migration được review và rollback ứng dụng trước mỗi đợt tăng tải.

Giữ nguyên URL ảnh bất biến và manifest biến thể để tăng CDN hoặc đổi nhà cung cấp ảnh sau này thông qua loader và lớp lưu trữ. Worker ảnh tăng độc lập theo queue; ảnh đã công bố tiếp tục phục vụ khi worker dừng.

## Trình tự triển khai

1. Dựng Next.js, Supabase, staging, migration, deploy và khóa phiên bản dependency.
2. Làm schema, phân quyền, giao dịch đặt hàng, giữ kho, chống lặp và kiểm tra SKU cuối.
3. Làm upload gốc, worker ảnh, biến thể sắc nét và custom loader; duyệt chất lượng mẫu.
4. Thêm cache, invalidation qua outbox, Redis giới hạn tải và queue nghiệp vụ.
5. Thêm giám sát, đối soát, backup và diễn tập phục hồi.
6. Chạy kiểm thử, chọn cấu hình đạt SLO trước khi mở production.

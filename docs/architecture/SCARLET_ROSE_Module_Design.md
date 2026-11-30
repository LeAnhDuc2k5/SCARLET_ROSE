# Phân chia module SCARLET ROSE

Ngày thiết kế 30 tháng 11 năm 2026. Phạm vi là một cửa hàng SCARLET ROSE, một kho trực tuyến, COD và chuyển khoản. Mốc thiết kế là 1.000 người đang sử dụng đồng thời, có xem hàng, tìm kiếm, chọn màu kích cỡ, thêm giỏ và đặt hàng; không chỉ mở tab chờ.

Chia thành 17 module nghiệp vụ trong một ứng dụng có ranh giới rõ ràng, dùng chung Supabase PostgreSQL. Web, worker ảnh và worker nghiệp vụ có tiến trình triển khai riêng. Việc tăng instance, worker hoặc compute không đổi hợp đồng nghiệp vụ. Năng lực 1.000 người chỉ được xác nhận sau kiểm thử trên cấu hình thực tế.

Đây là thiết kế module để triển khai mã nguồn. Tên bảng, hàm, đường dẫn và sự kiện bên dưới là hợp đồng dự kiến; chưa tạo database, API, trang web hoặc tài nguyên cloud.

## Danh mục module

| Mã | Tên trong mã nguồn | Trách nhiệm | Đợt |
| --- | --- | --- | --- |
| M01 | identity | Tài khoản và phân quyền | 1 |
| M02 | customers | Khách hàng và địa chỉ | 2 |
| M03 | media | Ảnh và tài nguyên | 1 |
| M04 | catalog | Sản phẩm và danh mục | 1 |
| M05 | inventory | Kho và giữ hàng | 2 |
| M06 | search | Tìm kiếm và bộ lọc | 2 |
| M07 | cart | Giỏ hàng | 2 |
| M08 | promotions | Khuyến mãi và mã giảm giá | 2 |
| M09 | orders | Đơn hàng và lịch sử | 2 |
| M10 | payments | Thanh toán và đối soát | 2 |
| M11 | fulfillment | Giao hàng và thu hộ | 2 |
| M12 | checkout | Xác nhận mua hàng | 2 |
| M13 | returns | Đổi trả và hàng hoàn | 3 |
| M14 | content | Trang chủ và nội dung | 1 |
| M15 | notifications | Thông báo giao dịch | 2 |
| M16 | support | Liên hệ và chăm sóc | 3 |
| M17 | reporting | Tổng quan và báo cáo | 3 |

Ba đợt là thứ tự phát triển trước ra mắt, không phải ba phạm vi bàn giao. Đổi trả, hỗ trợ và báo cáo ở đợt 3 vẫn thuộc phiên bản đầu. KH08 yêu thích và đánh giá tiếp tục ở phần mở rộng đã thống nhất.

## Quy tắc ranh giới

Mỗi bảng có một module sở hữu quyền ghi. Module khác gọi facade công khai hoặc nhận sự kiện; không sửa thẳng bảng của module chủ. Có thể dùng khóa ngoại giữa các bảng để bảo đảm dữ liệu trong cùng PostgreSQL; khóa ngoại không cấp quyền ghi liên module.

Dữ liệu đọc tổng hợp cho giao diện được lắp ghép trong application queries. Không để catalog nhập inventory rồi inventory nhập ngược catalog. Search và reporting có projection riêng có thể xây lại; dữ liệu đơn, thanh toán và kho ở module chủ mới là nguồn sự thật.

Lớp application processes điều phối luồng chạm nhiều module trong một TransactionContext. Các lệnh kho, lượt coupon và tạo đơn dùng cùng kết nối SQL và cùng transaction, không gọi HTTP nội bộ. Facade module tham gia transaction không tự commit, không mở kết nối riêng và không gọi dịch vụ bên ngoài.

Chỉ dùng sự kiện sau commit cho việc chấp nhận trễ như email, cache, tìm kiếm và báo cáo. Event có eventId, type, schemaVersion, occurredAt và correlationId; consumer chống lặp. Payload có dữ liệu tối thiểu và không phát công khai thông tin khách.

TypeScript DTO và event schema dùng chung nằm trong contracts, không mang database client hoặc secret. Code trình duyệt không import module máy chủ. Facade của từng module là điểm vào duy nhất; import vào thư mục nội bộ bị chặn bằng quy tắc lint khi dựng mã.

## Cấu trúc mã nguồn dự kiến

```text
apps/
  web/                         Next.js cho khách và quản trị
    src/app/                   Route và composition root phía máy chủ
    src/features/              Thành phần và trạng thái giao diện
  worker-media/                Encode ảnh lớn bằng Sharp
  worker-jobs/                 Email và công việc nghiệp vụ
packages/
  modules/src/
    identity/
    customers/
    media/
    catalog/
    inventory/
    search/
    cart/
    promotions/
    orders/
    payments/
    fulfillment/
    checkout/
    returns/
    content/
    notifications/
    support/
    reporting/
  application/src/
    processes/                 Các luồng ghi nhiều module
    queries/                   Dữ liệu tổng hợp cho màn hình
    event-handlers/            Kết nối sự kiện với consumer
  contracts/src/               DTO và event schema dùng chung
  adapters/src/                Supabase SQL Auth Storage Redis email
  platform/src/                TransactionContext cấu hình queue logging
  ui/src/                      Thành phần giao diện dùng chung
supabase/
  migrations/                  Sinh bằng CLI khi bắt đầu thiết kế database
  seed/                        Dữ liệu staging và kiểm thử
tests/
  integration/                 Giao dịch quyền và chống lặp
  load/                        Kịch bản 1.000 người đồng thời
docs/
  architecture/                Thiết kế và manifest module
```

Bên trong một module có index.ts làm facade, contracts, domain rules, application services và ports cho repository hoặc dịch vụ ngoài. adapters triển khai các ports; composition root của mỗi app lắp ghép dependency. Không tạo package triển khai riêng cho từng module ngay từ đầu.

Đây là cây thư mục đề xuất, không phải danh sách thư mục mã nguồn đã được tạo. Migrations được sinh đúng quy trình CLI khi có tác vụ database, không tạo file SQL đánh dấu đã triển khai trong bước chia module.

## Luồng nghiệp vụ xuyên module

| Luồng | Điều phối | Ghi dữ liệu trong cùng transaction | Việc sau commit |
| --- | --- | --- | --- |
| Đặt hàng | checkout qua place-order | checkout_attempts, orders, inventory, promotions, payment intent và outbox | Email, cache, projection |
| Hủy trước bàn giao | cancel-order | Trạng thái orders, giải phóng inventory và lượt mã theo chính sách, outbox | Email và đối soát tiền đã về khi cần |
| Hết hạn chưa thanh toán | expire-reservation | Kiểm tra orders và payments, đổi trạng thái giữ và đơn hợp lệ, outbox | Thông báo và cập nhật khả dụng |
| Bàn giao vận chuyển | handover-shipment | Kiểm tra trả trước đã thu, xuất inventory, đổi orders và fulfillment, outbox | Gọi nhà vận chuyển nếu đã tích hợp |
| Ghi nhận thu tiền | record-payment | payments, điều kiện chuyển trạng thái liên quan, outbox | Email và cập nhật báo cáo |
| Đổi trả | resolve-return | Quyết định returns, hàng thực nhận ở inventory, yêu cầu hoàn ở payments và outbox | Thực hiện hoàn bên ngoài, nhận kết quả và đóng nghĩa vụ |

Bàn giao có tích hợp ngoài cần trạng thái chuẩn bị rõ: đặt yêu cầu qua queue và xác nhận kết quả, không giả định một HTTP call và transaction database cùng commit. Bản đầu có thể ghi mã vận đơn và bàn giao bằng thao tác đã kiểm quyền.

Tiền đã hoàn chỉ được ghi nhận khi có kết quả thành công được xác minh; transaction khởi tạo yêu cầu hoàn không được đánh dấu đã hoàn. Các bước ngoài database có trạng thái chờ, khóa chống lặp và tác vụ đối soát.

## Chi tiết từng module

## M01 Tài khoản và phân quyền

Tên trong mã nguồn là `identity`. Đợt triển khai 1.

Supabase Auth sở hữu đăng nhập và thông tin xác thực; không tự tạo bảng mật khẩu. actor và permission dùng chung qua facade.

- Dữ liệu sở hữu dự kiến: `staff_accounts`, `staff_roles`, `role_permissions`, `staff_role_assignments`.
- Lệnh và truy vấn công khai: `verifyActor`, `requirePermission`, `manageStaffAccess`.
- Phụ thuộc module: Không có.
- Sự kiện phát ra: `identity.staff-access-changed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/admin/nhan-vien`.
- Tiêu chí hoàn thành: Khách mua không cần tài khoản; nhân viên chỉ thực hiện lệnh được cấp quyền; đổi quyền có lịch sử.
- Cách chịu tải: Kiểm tra phiên có giới hạn thời gian; quyền tài chính nhạy cảm được xác minh hiện tại, không chỉ tin giao diện.

## M02 Khách hàng và địa chỉ

Tên trong mã nguồn là `customers`. Đợt triển khai 2.

Lịch sử đơn do orders trả về, support sở hữu ticket; module này không sao chép các nguồn sự thật đó.

- Dữ liệu sở hữu dự kiến: `customer_profiles`, `customer_addresses`, `customer_notes`.
- Lệnh và truy vấn công khai: `getOwnProfile`, `saveAddress`, `getCustomerSummary`.
- Phụ thuộc module: `identity`.
- Sự kiện phát ra: `customers.profile-updated.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/tai-khoan/ho-so`, `/tai-khoan/dia-chi`, `/admin/khach-hang`.
- Tiêu chí hoàn thành: Khách chỉ sửa hồ sơ của mình; địa chỉ mặc định hợp lệ; không tự gắn đơn khách vãng lai chỉ vì trùng số điện thoại.
- Cách chịu tải: Phân trang khách hàng; không tải toàn bộ lịch sử mua vào mỗi lần mở hồ sơ.

## M03 Ảnh và tài nguyên

Tên trong mã nguồn là `media`. Đợt triển khai 1.

Metadata trong PostgreSQL; file gốc riêng tư, file web công khai sau duyệt. Ảnh đổi trả có quyền riêng dù dùng chung cơ chế upload.

- Dữ liệu sở hữu dự kiến: `media_assets`, `media_variants`, `media_jobs`.
- Lệnh và truy vấn công khai: `authorizeUpload`, `finalizeUpload`, `getPublicManifest`, `publishAssetVersion`.
- Phụ thuộc module: `identity`.
- Sự kiện phát ra: `media.asset-ready.v1`, `media.asset-failed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/thu-vien-anh`.
- Tiêu chí hoàn thành: Giữ nguyên bản gốc; chỉ công bố phiên bản có đủ biến thể; ảnh nét trên thiết bị 2x và có zoom; xử lý lặp không tạo phiên bản trùng.
- Cách chịu tải: Upload trực tiếp Storage; worker Sharp riêng; biến thể tạo sẵn và URL bất biến qua CDN.

## M04 Sản phẩm và danh mục

Tên trong mã nguồn là `catalog`. Đợt triển khai 1.

Sở hữu giá niêm yết và thuộc tính, không sở hữu tồn kho hoặc giá đã chốt của đơn.

- Dữ liệu sở hữu dự kiến: `products`, `product_variants`, `categories`, `product_categories`, `collections`, `collection_items`, `attributes`, `attribute_values`, `size_guides`, `product_media_links`.
- Lệnh và truy vấn công khai: `listPublishedProducts`, `getProductDetail`, `publishProduct`, `updateVariant`.
- Phụ thuộc module: `media`.
- Sự kiện phát ra: `catalog.product-published.v1`, `catalog.product-updated.v1`, `catalog.product-hidden.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/san-pham/[slug]`, `/danh-muc/[slug]`, `/bo-suu-tap/[slug]`, `/admin/san-pham`, `/admin/danh-muc`.
- Tiêu chí hoàn thành: SKU và tổ hợp màu kích cỡ duy nhất; ảnh khớp màu; hàng ẩn không mua mới; giá không âm.
- Cách chịu tải: Cache nội dung công khai, phân trang và đọc DTO gọn; không gọi database riêng cho từng thẻ sản phẩm.

## M05 Kho và giữ hàng

Tên trong mã nguồn là `inventory`. Đợt triển khai 2.

Có sẵn warehouse_id để tránh đổi định danh khi thêm kho; nghiệp vụ ra mắt vẫn một kho. Giỏ không giữ hàng.

- Dữ liệu sở hữu dự kiến: `warehouses`, `stock_balances`, `stock_reservations`, `stock_movements`, `stock_adjustments`.
- Lệnh và truy vấn công khai: `getAvailability`, `reserveStock`, `releaseReservation`, `dispatchStock`, `receiveInspectedReturn`.
- Phụ thuộc module: `catalog`.
- Sự kiện phát ra: `inventory.availability-changed.v1`, `inventory.reservation-expired.v1`, `inventory.low-stock.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/kho`, `/admin/nhap-hang`, `/admin/kiem-ke`.
- Tiêu chí hoàn thành: Nhiều khách mua SKU còn một chiếc chỉ một lần giữ thành công; hủy hoặc nhập hàng trả lặp không làm đổi kho lần hai.
- Cách chịu tải: Khóa theo biến thể đúng thứ tự; transaction ngắn; giải phóng hết hạn theo lô nhỏ.

## M06 Tìm kiếm và bộ lọc

Tên trong mã nguồn là `search`. Đợt triển khai 2.

Projection có thể xây lại; không được là nguồn xác nhận giá hoặc tồn. Để adapter chuyển công cụ tìm kiếm về sau.

- Dữ liệu sở hữu dự kiến: `product_search_documents`.
- Lệnh và truy vấn công khai: `searchProducts`, `getFilterFacets`.
- Phụ thuộc module: `catalog`, `inventory`, `promotions`.
- Sự kiện phát ra: Không cần sự kiện riêng trong phạm vi đầu.
- Màn hình hoặc đường dẫn dự kiến: `/tim-kiem`.
- Tiêu chí hoàn thành: Tìm có dấu và không dấu; màu, kích cỡ, còn hàng cùng khớp một biến thể; giữ bộ lọc khi chuyển trang.
- Cách chịu tải: Projection tìm kiếm có chỉ mục; debounce và hủy request cũ; giới hạn số kết quả và thời gian truy vấn.

## M07 Giỏ hàng

Tên trong mã nguồn là `cart`. Đợt triển khai 2.

Số tiền trong giỏ là tạm tính; checkout tính lại tại nguồn. Giỏ khách có thể giữ cục bộ và đồng bộ theo phiên.

- Dữ liệu sở hữu dự kiến: `carts`, `cart_items`.
- Lệnh và truy vấn công khai: `getCart`, `addItem`, `changeItem`, `mergeGuestCart`.
- Phụ thuộc module: `catalog`.
- Sự kiện phát ra: Không cần sự kiện riêng trong phạm vi đầu.
- Màn hình hoặc đường dẫn dự kiến: `/gio-hang`.
- Tiêu chí hoàn thành: Giỏ giữ sau tải lại; hợp nhất khi đăng nhập không nhân đôi; kiểm tra lại lựa chọn biến thể; chưa giữ kho.
- Cách chịu tải: Phản hồi giao diện ngay và gom cập nhật; không ghi database ở mỗi lần hover hoặc xem ảnh.

## M08 Khuyến mãi và mã giảm giá

Tên trong mã nguồn là `promotions`. Đợt triển khai 2.

Không nhận số tiền giảm do client gửi như kết quả cuối cùng; quyền sửa mã tách quyền xem.

- Dữ liệu sở hữu dự kiến: `promotions`, `promotion_scopes`, `coupons`, `coupon_reservations`, `coupon_redemptions`.
- Lệnh và truy vấn công khai: `quoteDiscount`, `reserveCouponUsage`, `commitCouponUsage`, `releaseCouponUsage`.
- Phụ thuộc module: `catalog`.
- Sự kiện phát ra: `promotions.rule-changed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/khuyen-mai`.
- Tiêu chí hoàn thành: Một mã mỗi đơn ở bản đầu; hạn dùng, mức trần và lượt dùng đúng cả khi nhiều khách mua đồng thời; hoàn theo phân bổ giảm giá đã lưu.
- Cách chịu tải: Cache luật đọc công khai có mốc thời gian; giới hạn lượt được giữ nguyên tử trong giao dịch checkout.

## M09 Đơn hàng và lịch sử

Tên trong mã nguồn là `orders`. Đợt triển khai 2.

Không trực tiếp ghi sổ thanh toán hoặc tồn kho. application processes phối hợp các tác động liên module.

- Dữ liệu sở hữu dự kiến: `orders`, `order_items`, `order_status_history`, `order_internal_notes`.
- Lệnh và truy vấn công khai: `createOrderSnapshot`, `getOwnOrder`, `lookupGuestOrder`, `transitionOrder`, `requestCancellation`.
- Phụ thuộc module: `identity`.
- Sự kiện phát ra: `orders.created.v1`, `orders.status-changed.v1`, `orders.cancelled.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/dat-hang/thanh-cong`, `/tai-khoan/don-hang`, `/tra-cuu-don`, `/admin/don-hang`.
- Tiêu chí hoàn thành: Lưu snapshot giá, hàng và ưu đãi; chỉ chuyển trạng thái hợp lệ; lookup không lộ dữ liệu người khác.
- Cách chịu tải: Chỉ mục theo chủ đơn, trạng thái và thời gian; phân trang lịch sử; không subscribe toàn bộ bảng đơn.

## M10 Thanh toán và đối soát

Tên trong mã nguồn là `payments`. Đợt triển khai 2.

COD và chuyển khoản ra mắt. Route webhook chỉ kích hoạt khi có cổng đã chọn; secret và tài khoản ngân hàng có quyền riêng.

- Dữ liệu sở hữu dự kiến: `payment_intents`, `payment_transactions`, `payment_events`, `refunds`, `cod_reconciliations`, `bank_transfer_settings`.
- Lệnh và truy vấn công khai: `createPaymentInstruction`, `recordVerifiedReceipt`, `reconcileCod`, `executeApprovedRefund`.
- Phụ thuộc module: `orders`.
- Sự kiện phát ra: `payments.receipt-recorded.v1`, `payments.refund-completed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/thanh-toan`, `/admin/doi-soat`, `/api/webhooks/payments/[provider]`.
- Tiêu chí hoàn thành: Chuyển khoản chỉ đã thu sau đối soát; COD chưa nhận từ vận chuyển không tính đã thu; không thu hoặc hoàn trùng, hoàn không quá thực nhận.
- Cách chịu tải: Webhook xác minh và lưu inbox bền vững; adapter nhà cung cấp; thao tác ngoài database có retry và đối soát.

## M11 Giao hàng và thu hộ

Tên trong mã nguồn là `fulfillment`. Đợt triển khai 2.

Mỗi đơn một kiện đang xử lý ở bản đầu. Không tự tăng kho khi đơn vị vận chuyển báo hàng hoàn.

- Dữ liệu sở hữu dự kiến: `shipping_rules`, `shipping_quotes`, `shipments`, `shipment_events`, `delivery_failures`.
- Lệnh và truy vấn công khai: `quoteShipping`, `prepareShipment`, `handoverShipment`, `recordDeliveryResult`.
- Phụ thuộc module: `orders`.
- Sự kiện phát ra: `fulfillment.handed-over.v1`, `fulfillment.delivered.v1`, `fulfillment.returned-to-shop.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/giao-hang`, `/api/webhooks/shipping/[provider]`.
- Tiêu chí hoàn thành: Tính lại phí khi đổi địa chỉ; trả trước thu đủ mới bàn giao; phân biệt giao thành công với đối soát tiền COD.
- Cách chịu tải: Bản đầu cập nhật vận đơn có kiểm soát; tích hợp qua adapter và queue; sự kiện giao hàng chống lặp.

## M12 Xác nhận mua hàng

Tên trong mã nguồn là `checkout`. Đợt triển khai 2.

Module điều phối, không sở hữu bản sao tồn, giá hay sổ tiền. Quote không giữ kho; giá đổi yêu cầu xác nhận lại.

- Dữ liệu sở hữu dự kiến: `checkout_attempts`.
- Lệnh và truy vấn công khai: `quoteCheckout`, `placeOrder`, `getAttemptResult`.
- Phụ thuộc module: `customers`, `catalog`, `inventory`, `cart`, `promotions`, `orders`, `payments`, `fulfillment`.
- Sự kiện phát ra: Không cần sự kiện riêng trong phạm vi đầu.
- Màn hình hoặc đường dẫn dự kiến: `/thanh-toan`, `/api/checkout/quote`, `/api/checkout/place-order`.
- Tiêu chí hoàn thành: Guest checkout; tổng tiền được tính tại máy chủ; bấm lặp cùng key tạo đúng một đơn; một SKU thiếu thì rollback toàn đơn.
- Cách chịu tải: Giới hạn tải dùng chung; idempotency theo actor; một transaction PostgreSQL cho mọi ghi cốt lõi.

## M13 Đổi trả và hàng hoàn

Tên trong mã nguồn là `returns`. Đợt triển khai 3.

application processes gọi inventory và payments bằng lệnh đã duyệt. Trả hàng vận chuyển thất bại phải kiểm hàng thực nhận.

- Dữ liệu sở hữu dự kiến: `return_requests`, `return_items`, `return_inspections`, `return_actions`, `return_policies`.
- Lệnh và truy vấn công khai: `submitReturn`, `reviewReturn`, `recordInspection`, `approveResolution`.
- Phụ thuộc module: `orders`, `fulfillment`, `media`.
- Sự kiện phát ra: `returns.approved.v1`, `returns.inspection-completed.v1`, `returns.closed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/tai-khoan/doi-tra`, `/admin/doi-tra`.
- Tiêu chí hoàn thành: Đúng dòng, số lượng, hạn và giá thực trả; hàng chỉ bán lại sau kiểm; đổi hàng và hoàn tiền được theo dõi riêng.
- Cách chịu tải: Ảnh bằng chứng riêng tư; quy trình có trạng thái và khóa chống lặp; không chạy encode ảnh trong request gửi yêu cầu.

## M14 Trang chủ và nội dung

Tên trong mã nguồn là `content`. Đợt triển khai 1.

Liên kết collection bằng ID của catalog, không sở hữu danh mục trùng. Cấu hình thương hiệu và liên hệ ở đây.

- Dữ liệu sở hữu dự kiến: `content_pages`, `homepage_sections`, `navigation_items`, `site_contact_settings`.
- Lệnh và truy vấn công khai: `getPublishedPage`, `previewPage`, `publishPage`, `configureHomepage`.
- Phụ thuộc module: `media`, `catalog`.
- Sự kiện phát ra: `content.published.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/`, `/gioi-thieu`, `/chinh-sach/[slug]`, `/admin/noi-dung`.
- Tiêu chí hoàn thành: Soạn nháp, xem trước, công bố; chính sách và liên hệ dễ tìm; xem trước không bị cache công khai.
- Cách chịu tải: Cache nội dung đã công bố; invalidation theo trang và bộ sưu tập; banner có bản điện thoại và desktop.

## M15 Thông báo giao dịch

Tên trong mã nguồn là `notifications`. Đợt triển khai 2.

Nhận sự kiện qua contracts và consumer ở lớp application; không nhập checkout để gửi email ngay trong transaction.

- Dữ liệu sở hữu dự kiến: `notification_jobs`, `notification_deliveries`, `notification_preferences`.
- Lệnh và truy vấn công khai: `enqueueTransactionalEmail`, `deliverNotification`, `getDeliveryResult`.
- Phụ thuộc module: `customers`.
- Sự kiện phát ra: `notifications.delivery-failed.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin/thong-bao`.
- Tiêu chí hoàn thành: Đơn vẫn hợp lệ khi email lỗi; không gửi lại tùy ý khi worker chạy lặp; có kết quả và retry hữu hạn.
- Cách chịu tải: Worker nghiệp vụ và queue riêng; timeout, backoff, idempotency nhà cung cấp khi hỗ trợ.

## M16 Liên hệ và chăm sóc

Tên trong mã nguồn là `support`. Đợt triển khai 3.

Đổi trả do returns sở hữu; support có thể liên kết nhưng không tạo quy trình hoàn tiền thứ hai.

- Dữ liệu sở hữu dự kiến: `support_tickets`, `support_messages`, `support_assignments`.
- Lệnh và truy vấn công khai: `submitContact`, `assignTicket`, `resolveTicket`.
- Phụ thuộc module: `customers`, `orders`.
- Sự kiện phát ra: `support.ticket-created.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/lien-he`, `/admin/ho-tro`.
- Tiêu chí hoàn thành: Khách nhận xác nhận tiếp nhận; nhân viên được phân công; ghi chú nội bộ không lộ ra ngoài.
- Cách chịu tải: Chống spam và phân trang; tìm đơn qua API orders; không join toàn bộ lịch sử khi mở danh sách ticket.

## M17 Tổng quan và báo cáo

Tên trong mã nguồn là `reporting`. Đợt triển khai 3.

Không được sửa đơn hoặc sổ tiền để làm khớp báo cáo; bảng tổng hợp có thể dựng lại.

- Dữ liệu sở hữu dự kiến: `daily_sales_summaries`, `inventory_summary_snapshots`, `report_export_jobs`.
- Lệnh và truy vấn công khai: `getDashboard`, `getSalesReport`, `requestExport`.
- Phụ thuộc module: `orders`, `payments`, `inventory`, `returns`, `fulfillment`.
- Sự kiện phát ra: `reporting.export-ready.v1`.
- Màn hình hoặc đường dẫn dự kiến: `/admin`, `/admin/bao-cao`.
- Tiêu chí hoàn thành: Doanh thu và thực thu có định nghĩa riêng; trừ trả hàng hoàn tất; COD chưa đối soát không vào thực thu; xuất theo quyền.
- Cách chịu tải: Projection và tổng hợp nền; export chạy queue; có mốc cập nhật và khả năng đối chiếu sổ gốc.

## Năng lực nền tảng dùng chung

| Thành phần | Trách nhiệm | Quy tắc |
| --- | --- | --- |
| Database và transaction | Kết nối SQL qua pooler, Data API, transaction context | Ngân sách kết nối chung cho web worker Auth và PostgREST; RLS và grants trên dữ liệu được expose |
| Cache và revalidation | Cache công khai và invalidation qua outbox | Không shared cache hồ sơ, đơn hay thanh toán; TTL khuyến mãi không vượt mốc hiệu lực |
| Queue và outbox inbox | Sự kiện bền vững, consumer lease, retry, hàng lỗi | Chỉ chứa ID và payload nhỏ; không chứa file ảnh |
| Rate limit và admission | Redis chung và WAF; giới hạn theo actor và tổng checkout | Không đếm toàn hệ thống bằng RAM từng instance; quá tải trả có kiểm soát và giữ giỏ |
| Quan sát và audit | Trace, lỗi, p95 p99, queue lag và lịch sử hành động | Có người thao tác, đối tượng, thời điểm; không log secret hoặc toàn bộ thông tin khách |
| Cấu hình và secret | Timeout, TTL, pool, worker concurrency và khóa nhà cung cấp | Có cấu hình kiểu rõ ràng và rollback; secret chỉ ở máy chủ |

Audit ghi cùng giao dịch khi cần đối soát; không trộn audit nghiệp vụ với log debug. Module sở hữu hành động chịu trách nhiệm ghi audit qua port chung.

Cấu hình nghiệp vụ thuộc module chủ: content giữ thương hiệu và liên hệ; fulfillment giữ quy tắc phí giao; payments giữ thông tin đối soát; returns giữ chính sách đổi trả; checkout giữ thời hạn quote và chính sách giữ đơn được phê duyệt. Không tạo một module settings có quyền sửa mọi bảng.

MFA cho nhân viên có quyền tài chính, quyền xuất dữ liệu, quyền hoàn tiền và quyền quản lý tài khoản được thiết kế trong identity. Phiên khách mua hàng vẫn hỗ trợ guest checkout.

## Luồng ảnh độ phân giải cao

1. identity xác thực quản trị, media cấp quyền upload trực tiếp vào Storage riêng tư.
2. media xác nhận object và metadata rồi ghi job bền vững. Upload lớn dùng resumable upload; request web không tải ảnh gốc qua máy chủ Next.js.
3. worker-media lấy job, kiểm định dạng thực, số megapixel và ngân sách RAM; xoay đúng hướng và tạo biến thể từ bản gốc.
4. Tạo các bản 240, 480, 768, 1.200, 1.600 và 2.400 px; 3.200 px chỉ khi nguồn và yêu cầu zoom phù hợp. Không phóng vượt kích thước gốc.
5. WebP chất lượng khởi điểm 85 để duyệt mẫu; JPEG fallback khi cần. Đường may, chất vải, họa tiết và màu sắc là tiêu chí duyệt, không ép dung lượng làm mờ ảnh.
6. Khi đủ biến thể bắt buộc, media công bố manifest mới; catalog hoặc content gắn phiên bản đã sẵn sàng. Khi thay ảnh giữ bản công khai cũ đến khi bản mới đủ.
7. Giao diện chọn theo sizes và srcset, kể cả thiết bị 2x hoặc 3x. Ảnh 600 CSS px ở 2x nhận khoảng 1.200 px thật. Ảnh zoom chỉ tải khi mở.
8. File web có URL phiên bản bất biến qua CDN; worker ảnh có CPU và RAM riêng, có thể tăng số container mà không đổi checkout.

Nguồn gốc giữ nguyên file và checksum trong bucket riêng tư. Không lưu ảnh gốc trong PostgreSQL. Ảnh đổi trả đi cùng cơ chế media nhưng không trở thành ảnh sản phẩm công khai.

## Mở rộng sau một nghìn người

Web, worker-media và worker-jobs không giữ nguồn sự thật trong RAM cục bộ. Có thể tăng instance riêng cho phần thiếu tài nguyên; session, idempotency và giới hạn tải dùng dịch vụ chung. Backend vẫn là Supabase, worker chỉ xử lý tác vụ chạy nền.

Tăng worker có trần tài nguyên và ngân sách kết nối; autoscale web không đồng nghĩa PostgreSQL tự tăng. Khi cần, nâng compute database, tối ưu query, thêm search adapter hoặc read replica cho đường đọc chấp nhận trễ. Checkout và giữ kho dùng primary.

Các module search, media, notifications và reporting là ứng viên tách tiến trình hoặc dịch vụ khi có số đo. Orders, inventory và checkout giữ trong cùng ranh giới giao dịch lúc đầu. Nếu tách chúng thành dịch vụ độc lập sau này phải thiết kế lại phối hợp giao dịch; không coi việc đổi URL API là đủ.

Mốc tiếp theo như 3.000 hoặc 10.000 người cần workload và benchmark mới. Cấu hình pool, timeout, cache TTL, giới hạn nhận checkout và số worker được quản lý tập trung để mở rộng bằng cấu hình trong phạm vi kiến trúc đã kiểm chứng.

## Đối chiếu chức năng khách hàng

Nguồn phạm vi là SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.docx trong thư mục docs. Mỗi mã dưới đây có một module chủ chịu trách nhiệm hoàn thành; module phối hợp không có quyền tự ghi dữ liệu của nhau.

| Mã chức năng | Module chủ | Module phối hợp |
| --- | --- | --- |
| KH01 | content | catalog |
| KH02 | catalog | — |
| KH03 | search | — |
| KH04 | search | inventory |
| KH05 | catalog | media, inventory |
| KH06 | catalog | — |
| KH07 | cart | — |
| KH09 | checkout | customers |
| KH10 | checkout | promotions, fulfillment |
| KH11 | payments | checkout |
| KH12 | notifications | orders |
| KH13 | identity | customers |
| KH14 | orders | fulfillment |
| KH15 | returns | — |
| KH16 | content | support |
| QT01 | catalog | — |
| QT02 | catalog | media |
| QT03 | inventory | — |
| QT04 | inventory | checkout |
| QT05 | orders | fulfillment |
| QT06 | payments | returns |
| QT07 | fulfillment | payments |
| QT08 | returns | inventory, payments |
| QT09 | promotions | — |
| QT10 | customers | support |
| QT11 | content | — |
| QT12 | identity | content, fulfillment, payments, checkout |
| QT13 | reporting | — |

KH08 yêu thích và đánh giá thuộc module engagement dự kiến sau ra mắt, phụ thuộc catalog, orders, media và identity. Tích điểm thuộc loyalty dự kiến. Thanh toán online, hãng vận chuyển, OTP hoặc tài khoản mạng xã hội được thêm bằng adapter theo phạm vi được chốt; nhiều kho và đồng bộ kênh bán cần nghiệp vụ bổ sung riêng.

## Thứ tự triển khai

| Đợt | Phần việc | Điều kiện hoàn thành |
| --- | --- | --- |
| 0 | Workspace, contracts, TransactionContext, adapters Supabase, staging, CI và quan sát tối thiểu | Có đường deploy và cấu hình môi trường rõ; secret không lộ client |
| 1 | identity, media, catalog, content | Đăng sản phẩm có SKU hợp lệ và ảnh nét; trang công khai dùng cache; quản trị đúng quyền |
| 2 | customers, inventory, promotions, search, cart, orders, payments, fulfillment, checkout, notifications | Guest checkout COD hoặc chuyển khoản; không vượt kho, không đơn trùng; lỗi email không mất đơn |
| 3 | returns, support, reporting cùng quy trình đối soát | Đổi trả đúng kho và thực thu, báo cáo khớp sổ, đủ chức năng trước ra mắt |
| 4 | Hoàn thiện tải, bảo mật, restore và chất lượng ảnh | Vượt bài 1.000 người dùng đồng thời trên cấu hình được ghi nhận |

Trong đợt 2, xây primitive orders, inventory, promotions, payments và fulfillment trước khi hoàn thiện checkout; thứ tự phụ thuộc trong manifest là căn cứ. Email chỉ nối qua queue sau khi giao dịch tạo đơn đã đúng.

## Tiêu chí kiểm tra ranh giới và tải

- Tất cả 28 mã chức năng ra mắt có module chủ duy nhất; KH08 nằm riêng trong mở rộng.
- Mỗi tên bảng dự kiến có một chủ; dependency gọi trực tiếp không có vòng lặp.
- Luồng đặt hàng và hủy dùng cùng TransactionContext qua các module cần ghi; không có commit con.
- Nhiều người mua SKU còn một chiếc chỉ một lần giữ thành công; thử lại cùng key không tạo đơn mới.
- Người dùng không xem dữ liệu người khác; nhân viên không tự nâng quyền hoặc hoàn tiền ngoài quyền.
- Kiểm thử 1.000 người đang thao tác với khoảng dừng thực tế, kèm tải mở 100 request mỗi giây theo workload và dữ liệu đại diện.
- Thử 1.000 phiên tải lại hoặc chuyển trang trong 1 đến 5 giây; đo cache nóng, lạnh và một sản phẩm phổ biến.
- Vừa có khách mua vừa upload 100 ảnh mẫu lớn; ảnh xếp hàng ở worker riêng, checkout vẫn đạt chỉ tiêu.
- Mục tiêu checkout p95 không quá 1,5 giây và p99 không quá 3 giây; tỷ lệ 5xx và timeout dưới 0,5% tại tải mục tiêu.
- Kiểm thử trình duyệt thật cho LCP, CLS, biến thể 1x 2x 3x và độ rõ chi tiết; load test HTTP không thay cho kiểm tra render.

Những tên file, bảng và route trong thiết kế không xác nhận đã có mã chạy. Chỉ cập nhật trạng thái module thành implemented sau khi có mã, kiểm thử nghiệp vụ tương ứng và kiểm tra tích hợp.

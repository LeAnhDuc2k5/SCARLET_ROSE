# Phân chia module SCARLET ROSE

Ngày thiết kế 30 tháng 11 năm 2026. Phạm vi là một cửa hàng SCARLET ROSE, một kho trực tuyến, COD và chuyển khoản. Mốc thiết kế là 1.000 người đang sử dụng đồng thời, có xem hàng, tìm kiếm, chọn màu kích cỡ, thêm giỏ và đặt hàng; không chỉ mở tab chờ.

Chia thành 17 module nghiệp vụ theo OOP, SOLID và Clean Architecture trong một modular monolith, dùng chung Supabase PostgreSQL. Web, worker ảnh và worker nghiệp vụ có tiến trình triển khai riêng. Việc tăng instance, worker hoặc compute không đổi hợp đồng nghiệp vụ. Năng lực 1.000 người chỉ được xác nhận sau kiểm thử trên cấu hình thực tế.

Đây là thiết kế module nghiệp vụ để triển khai backend. Tên bảng, hàm, đường dẫn và sự kiện bên dưới là hợp đồng dự kiến; chưa tạo database, API hoặc tài nguyên cloud. Trang chủ thời trang nữ đã có bản frontend demo trong apps/web; xem README để chạy. Các component frontend chưa phải phần triển khai 17 module backend.

## Nguồn chức năng chuẩn

Phạm vi nghiệp vụ lấy từ [PDF chức năng phiên bản 3.0](../SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf), đủ 10 trang. Mốc 1.000 người dùng đồng thời, Supabase và ảnh mẫu sắc nét độ phân giải cao là yêu cầu kỹ thuật đã được xác nhận trong trao đổi, không phải mã chức năng tự thêm vào PDF.

Phiên bản ra mắt có 28 mã KH và QT; KH08 và các nhóm mở rộng trang 9 ở ngoài phạm vi ra mắt. Những quy tắc không có mã riêng vẫn được đối chiếu ở phần cuối. Chính sách còn cần xác nhận như giữ chuyển khoản 24 giờ được cấu hình, không tự chốt.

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

Mỗi module chứa domain, application, infrastructure và public API của mình. Domain bảo vệ trạng thái bằng aggregate, entity, value object và policy; không import Next.js, SQL hoặc Supabase SDK. Use case nhận các port qua constructor; adapter PostgreSQL, Storage hoặc nhà cung cấp ngoài nằm trong infrastructure của module.

Module khác chỉ dùng public contract. Repository và mapper là nội bộ. Mỗi bảng có một module chủ quyền ghi; query tổng hợp được lắp ở application của host hoặc workflow theo public contract. Search và reporting dùng read model và không tạo aggregate giả.

Các luồng nhiều module ở workflows; module không import ngược workflows. Unit of Work của workflow giữ một PostgreSQL connection và một commit cho đơn, tồn, lượt mã, intent thanh toán và outbox. Các capability giao dịch không tự commit hoặc mở connection riêng.

Composition root là nơi lắp các class và adapter. Client React chỉ nhận DTO qua api-contracts; không import package commerce. Việc gửi email, xử lý ảnh, làm mới cache và báo cáo chạy sau commit qua sự kiện bền vững.

## Cấu trúc mã nguồn dự kiến

Cấu trúc và quy tắc class được quy định đầy đủ trong [Kiến trúc OOP](SCARLET_ROSE_OOP_Architecture.md).

```text
apps/
  web/
    src/
      app/                         Next.js routes và Server Components
      features/                    Giao diện theo tính năng
      server/                      HTTP mapper và bootstrap có server-only
  worker-media/src/                Host xử lý ảnh và vòng đời tiến trình
  worker-jobs/src/                 Host nhận job và sự kiện
packages/
  commerce/
    src/
      modules/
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
      workflows/                   Use case chạm nhiều module
        checkout/
        cancellation/
        reservation-expiry/
        handover/
        payment-receipt/
        return-resolution/
      composition/                 Lắp ghép dependency phía máy chủ
        create-commerce-application.ts
        transactions/              Adapter Unit of Work dùng cùng kết nối SQL
        event-handlers/            Nối sự kiện với public API của module
      shared/
        kernel/                    Giá trị nghiệp vụ nhỏ thật sự dùng chung
        application/               Clock và IdGenerator ports
        infrastructure/            PostgreSQL pool, Redis và SDK clients
  api-contracts/src/               Request response HTTP dùng được ở browser
  ui/src/                          Thành phần React dùng chung
supabase/
  migrations/                      Chỉ tạo khi triển khai database
  seed/
tests/
  architecture/                    Quy tắc import khi có mã nguồn
  integration/                     PostgreSQL, RLS và giao dịch liên module
  e2e/                             Luồng đúng theo PDF
  load/                            Mốc 1.000 người sử dụng đồng thời
docs/architecture/
```

Cấu trúc trong từng module có domain, application, infrastructure và public; wiring.ts chỉ dùng tại composition. Ví dụ Orders gồm Order aggregate, OrderLine entity, OrderCancellationPolicy, OrderRepository interface, ConfirmOrderUseCase và PostgresOrderRepository adapter.

Migrations, package exports, lint và mã ứng dụng chỉ được tạo khi bắt đầu triển khai. Cây trên là thiết kế dự kiến và không xác nhận các thư mục mã nguồn đã có.

## Luồng nghiệp vụ xuyên module

| Luồng | Điều phối | Ghi dữ liệu trong cùng transaction | Việc sau commit |
| --- | --- | --- | --- |
| Đặt hàng | PlaceOrderWorkflow qua CheckoutUnitOfWork | checkout_attempts, orders, inventory, promotions, payment intent và outbox | Email, cache, projection |
| Hủy trước bàn giao | CancelOrderWorkflow | Trạng thái orders, giải phóng inventory và lượt mã theo chính sách, outbox | Email và đối soát tiền đã về khi cần |
| Hết hạn chưa thanh toán | ExpireReservationWorkflow | Kiểm tra orders và payments, đổi trạng thái giữ và đơn hợp lệ, outbox | Thông báo và cập nhật khả dụng |
| Bàn giao vận chuyển | HandoverShipmentWorkflow | Kiểm tra trả trước đã thu, xuất inventory, đổi orders và fulfillment, outbox | Gọi nhà vận chuyển nếu đã tích hợp |
| Ghi nhận thu tiền | RecordPaymentWorkflow | payments, điều kiện chuyển trạng thái liên quan, outbox | Email và cập nhật báo cáo |
| Đổi trả | ResolveReturnWorkflow | Quyết định returns, hàng thực nhận ở inventory, yêu cầu hoàn ở payments và outbox | Thực hiện hoàn bên ngoài, nhận kết quả và đóng nghĩa vụ |

Bàn giao có tích hợp ngoài cần trạng thái chuẩn bị rõ: đặt yêu cầu qua queue và xác nhận kết quả, không giả định một HTTP call và transaction database cùng commit. Bản đầu có thể ghi mã vận đơn và bàn giao bằng thao tác đã kiểm quyền.

Tiền đã hoàn chỉ được ghi nhận khi có kết quả thành công được xác minh; transaction khởi tạo yêu cầu hoàn không được đánh dấu đã hoàn. Các bước ngoài database có trạng thái chờ, khóa chống lặp và tác vụ đối soát.

## Chi tiết từng module

## M01 Tài khoản và phân quyền

Tên mã nguồn là `identity`. Đợt triển khai 1.

Supabase Auth sở hữu đăng nhập và thông tin xác thực; không tự tạo bảng mật khẩu. actor và permission dùng chung qua facade.

- Đường dẫn: `packages/commerce/src/modules/identity`.
- Chức năng PDF chủ: `KH13`, `QT12`. Phối hợp: Không có.
- Aggregate root: `StaffAccount`.
- Entity: `RoleAssignment`. Value object: `PermissionCode`.
- Domain policy: `StaffAccessPolicy`.
- Port hoặc interface: `IdentityProvider`, `StaffAccountRepository`, `PermissionReader`.
- Use case class: `ManageStaffAccessUseCase`.
- Query class: `VerifyActorQuery`, `RequirePermissionQuery`.
- Public API: `IdentityApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `staff_accounts`, `staff_roles`, `role_permissions`, `staff_role_assignments`.
- Phụ thuộc public contract: Không có.
- Sự kiện: `identity.staff-access-changed.v1`.
- Màn hình dự kiến: `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/admin/nhan-vien`.
- Tiêu chí hoàn thành: Khách mua không cần tài khoản; nhân viên chỉ thực hiện lệnh được cấp quyền; đổi quyền có lịch sử.
- Cách chịu tải: Kiểm tra phiên có giới hạn thời gian; quyền tài chính nhạy cảm được xác minh hiện tại, không chỉ tin giao diện.

## M02 Khách hàng và địa chỉ

Tên mã nguồn là `customers`. Đợt triển khai 2.

Lịch sử đơn do orders trả về, support sở hữu ticket; module này không sao chép các nguồn sự thật đó.

- Đường dẫn: `packages/commerce/src/modules/customers`.
- Chức năng PDF chủ: `QT10`. Phối hợp: `KH09`, `KH13`.
- Aggregate root: `CustomerProfile`.
- Entity: Không có. Value object: `CustomerAddress`, `PhoneNumber`.
- Domain policy: `CustomerOwnershipPolicy`.
- Port hoặc interface: `CustomerRepository`, `CustomerReadModel`.
- Use case class: `SaveAddressUseCase`.
- Query class: `GetOwnProfileQuery`, `GetCustomerSummaryQuery`.
- Public API: `CustomersApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `customer_profiles`, `customer_addresses`, `customer_notes`.
- Phụ thuộc public contract: `identity`.
- Sự kiện: `customers.profile-updated.v1`.
- Màn hình dự kiến: `/tai-khoan/ho-so`, `/tai-khoan/dia-chi`, `/admin/khach-hang`.
- Tiêu chí hoàn thành: Khách chỉ sửa hồ sơ của mình; địa chỉ mặc định hợp lệ; không tự gắn đơn khách vãng lai chỉ vì trùng số điện thoại.
- Cách chịu tải: Phân trang khách hàng; không tải toàn bộ lịch sử mua vào mỗi lần mở hồ sơ.

## M03 Ảnh và tài nguyên

Tên mã nguồn là `media`. Đợt triển khai 1.

Metadata trong PostgreSQL; file gốc riêng tư, file web công khai sau duyệt. Ảnh đổi trả có quyền riêng dù dùng chung cơ chế upload.

- Đường dẫn: `packages/commerce/src/modules/media`.
- Chức năng PDF chủ: Không có. Phối hợp: `KH05`, `QT02`.
- Aggregate root: `MediaAsset`.
- Entity: `MediaVariant`. Value object: `ImageDimensions`, `AssetVersion`.
- Domain policy: `ImagePublicationPolicy`.
- Port hoặc interface: `MediaAssetRepository`, `ObjectStorage`, `ImageProcessor`, `MediaJobQueue`.
- Use case class: `AuthorizeUploadUseCase`, `FinalizeUploadUseCase`, `PublishAssetVersionUseCase`.
- Query class: `GetPublicManifestQuery`.
- Public API: `MediaApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `media_assets`, `media_variants`, `media_jobs`.
- Phụ thuộc public contract: `identity`.
- Sự kiện: `media.asset-ready.v1`, `media.asset-failed.v1`.
- Màn hình dự kiến: `/admin/thu-vien-anh`.
- Tiêu chí hoàn thành: Giữ nguyên bản gốc; chỉ công bố phiên bản có đủ biến thể; ảnh nét trên thiết bị 2x và có zoom; xử lý lặp không tạo phiên bản trùng.
- Cách chịu tải: Upload trực tiếp Storage; worker Sharp riêng; biến thể tạo sẵn và URL bất biến qua CDN.

## M04 Sản phẩm và danh mục

Tên mã nguồn là `catalog`. Đợt triển khai 1.

Sở hữu giá niêm yết và thuộc tính, không sở hữu tồn kho hoặc giá đã chốt của đơn.

- Đường dẫn: `packages/commerce/src/modules/catalog`.
- Chức năng PDF chủ: `KH02`, `KH05`, `KH06`, `QT01`, `QT02`. Phối hợp: `KH01`.
- Aggregate root: `Product`, `Category`, `Collection`, `SizeGuide`.
- Entity: `ProductVariant`. Value object: `Sku`, `ProductSlug`, `VariantSelection`.
- Domain policy: `ProductPublicationPolicy`.
- Port hoặc interface: `ProductRepository`, `CatalogReadModel`, `PublishedMediaReader`.
- Use case class: `PublishProductUseCase`, `UpdateVariantUseCase`.
- Query class: `ListPublishedProductsQuery`, `GetProductDetailQuery`.
- Public API: `CatalogApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `products`, `product_variants`, `categories`, `product_categories`, `collections`, `collection_items`, `attributes`, `attribute_values`, `size_guides`, `product_media_links`.
- Phụ thuộc public contract: `media`.
- Sự kiện: `catalog.product-published.v1`, `catalog.product-updated.v1`, `catalog.product-hidden.v1`.
- Màn hình dự kiến: `/san-pham/[slug]`, `/danh-muc/[slug]`, `/bo-suu-tap/[slug]`, `/admin/san-pham`, `/admin/danh-muc`.
- Tiêu chí hoàn thành: SKU và tổ hợp màu kích cỡ duy nhất; ảnh khớp màu; hàng ẩn không mua mới; giá không âm.
- Cách chịu tải: Cache nội dung công khai, phân trang và đọc DTO gọn; không gọi database riêng cho từng thẻ sản phẩm.

## M05 Kho và giữ hàng

Tên mã nguồn là `inventory`. Đợt triển khai 2.

Có sẵn warehouse_id để tránh đổi định danh khi thêm kho; nghiệp vụ ra mắt vẫn một kho. Giỏ không giữ hàng.

- Đường dẫn: `packages/commerce/src/modules/inventory`.
- Chức năng PDF chủ: `QT03`, `QT04`. Phối hợp: `KH04`, `KH05`, `QT08`.
- Aggregate root: `StockItem`, `StockReservation`.
- Entity: `StockMovement`. Value object: `StockQuantity`, `WarehouseId`.
- Domain policy: `StockAvailabilityPolicy`, `ReturnRestockPolicy`.
- Port hoặc interface: `InventoryRepository`, `ReservationRepository`, `AvailabilityReadModel`.
- Use case class: `ReserveStockUseCase`, `ReleaseReservationUseCase`, `DispatchStockUseCase`, `ReceiveInspectedReturnUseCase`.
- Query class: `GetAvailabilityQuery`.
- Public API: `InventoryApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `warehouses`, `stock_balances`, `stock_reservations`, `stock_movements`, `stock_adjustments`.
- Phụ thuộc public contract: `catalog`.
- Sự kiện: `inventory.availability-changed.v1`, `inventory.reservation-expired.v1`, `inventory.low-stock.v1`.
- Màn hình dự kiến: `/admin/kho`, `/admin/nhap-hang`, `/admin/kiem-ke`.
- Tiêu chí hoàn thành: Nhiều khách mua SKU còn một chiếc chỉ một lần giữ thành công; hủy hoặc nhập hàng trả lặp không làm đổi kho lần hai.
- Cách chịu tải: Khóa theo biến thể đúng thứ tự; transaction ngắn; giải phóng hết hạn theo lô nhỏ.

Workflow chủ nghiệp vụ được lắp ở composition: `expire-reservation`.

## M06 Tìm kiếm và bộ lọc

Tên mã nguồn là `search`. Đợt triển khai 2.

Projection có thể xây lại; không được là nguồn xác nhận giá hoặc tồn. Để adapter chuyển công cụ tìm kiếm về sau.

- Đường dẫn: `packages/commerce/src/modules/search`.
- Chức năng PDF chủ: `KH03`, `KH04`. Phối hợp: Không có.
- Aggregate root: Không có.
- Entity: Không có. Value object: `SearchCriteria`.
- Domain policy: Không có.
- Port hoặc interface: `ProductSearchReader`, `SearchProjectionWriter`.
- Use case class: Không có.
- Query class: `SearchProductsQuery`, `GetFilterFacetsQuery`.
- Public API: `SearchApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `product_search_documents`.
- Phụ thuộc public contract: `catalog`, `inventory`, `promotions`.
- Sự kiện: Không có.
- Màn hình dự kiến: `/tim-kiem`.
- Tiêu chí hoàn thành: Tìm có dấu và không dấu; màu, kích cỡ, còn hàng cùng khớp một biến thể; giữ bộ lọc khi chuyển trang.
- Cách chịu tải: Projection tìm kiếm có chỉ mục; debounce và hủy request cũ; giới hạn số kết quả và thời gian truy vấn.

## M07 Giỏ hàng

Tên mã nguồn là `cart`. Đợt triển khai 2.

Số tiền trong giỏ là tạm tính; checkout tính lại tại nguồn. Giỏ khách có thể giữ cục bộ và đồng bộ theo phiên.

- Đường dẫn: `packages/commerce/src/modules/cart`.
- Chức năng PDF chủ: `KH07`. Phối hợp: Không có.
- Aggregate root: `ShoppingCart`.
- Entity: `CartItem`. Value object: `CartOwner`, `CartLineKey`.
- Domain policy: `CartMergePolicy`.
- Port hoặc interface: `CartRepository`, `PurchasableVariantReader`.
- Use case class: `AddItemUseCase`, `ChangeItemUseCase`, `MergeGuestCartUseCase`.
- Query class: `GetCartQuery`.
- Public API: `CartApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `carts`, `cart_items`.
- Phụ thuộc public contract: `catalog`.
- Sự kiện: Không có.
- Màn hình dự kiến: `/gio-hang`.
- Tiêu chí hoàn thành: Giỏ giữ sau tải lại; hợp nhất khi đăng nhập không nhân đôi; kiểm tra lại lựa chọn biến thể; chưa giữ kho.
- Cách chịu tải: Phản hồi giao diện ngay và gom cập nhật; không ghi database ở mỗi lần hover hoặc xem ảnh.

## M08 Khuyến mãi và mã giảm giá

Tên mã nguồn là `promotions`. Đợt triển khai 2.

Không nhận số tiền giảm do client gửi như kết quả cuối cùng; quyền sửa mã tách quyền xem.

- Đường dẫn: `packages/commerce/src/modules/promotions`.
- Chức năng PDF chủ: `QT09`. Phối hợp: `KH10`.
- Aggregate root: `Promotion`, `Coupon`.
- Entity: `CouponReservation`. Value object: `CouponCode`, `DiscountAllocation`.
- Domain policy: `DiscountPolicy`, `CouponEligibilityPolicy`.
- Port hoặc interface: `PromotionRepository`, `CouponRepository`, `PromotionReadModel`.
- Use case class: `ReserveCouponUsageUseCase`, `CommitCouponUsageUseCase`, `ReleaseCouponUsageUseCase`.
- Query class: `QuoteDiscountQuery`.
- Public API: `PromotionsApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `promotions`, `promotion_scopes`, `coupons`, `coupon_reservations`, `coupon_redemptions`.
- Phụ thuộc public contract: `catalog`.
- Sự kiện: `promotions.rule-changed.v1`.
- Màn hình dự kiến: `/admin/khuyen-mai`.
- Tiêu chí hoàn thành: Một mã mỗi đơn ở bản đầu; hạn dùng, mức trần và lượt dùng đúng cả khi nhiều khách mua đồng thời; hoàn theo phân bổ giảm giá đã lưu.
- Cách chịu tải: Cache luật đọc công khai có mốc thời gian; giới hạn lượt được giữ nguyên tử trong giao dịch checkout.

## M09 Đơn hàng và lịch sử

Tên mã nguồn là `orders`. Đợt triển khai 2.

Order bảo vệ chuyển trạng thái và snapshot. CancelOrderWorkflow phối hợp giữ kho, lượt mã và thanh toán qua public capability trong cùng Unit of Work.

- Đường dẫn: `packages/commerce/src/modules/orders`.
- Chức năng PDF chủ: `KH14`, `QT05`. Phối hợp: `KH12`.
- Aggregate root: `Order`.
- Entity: `OrderLine`. Value object: `OrderId`, `OrderStatus`, `ShippingAddressSnapshot`, `OrderPriceSnapshot`.
- Domain policy: `OrderCancellationPolicy`.
- Port hoặc interface: `OrderRepository`, `OrderReadModel`.
- Use case class: `CreateOrderSnapshotUseCase`, `ConfirmOrderUseCase`, `StartPreparationUseCase`, `MarkHandedOverUseCase`, `CompleteOrderUseCase`, `CancelBeforeHandoverUseCase`.
- Query class: `GetOwnOrderQuery`, `LookupGuestOrderQuery`.
- Public API: `OrdersApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `orders`, `order_items`, `order_status_history`, `order_internal_notes`.
- Phụ thuộc public contract: `identity`.
- Sự kiện: `orders.created.v1`, `orders.status-changed.v1`, `orders.cancelled.v1`.
- Màn hình dự kiến: `/dat-hang/thanh-cong`, `/tai-khoan/don-hang`, `/tra-cuu-don`, `/admin/don-hang`.
- Tiêu chí hoàn thành: Lưu snapshot giá, hàng và ưu đãi; chỉ chuyển trạng thái hợp lệ; lookup không lộ dữ liệu người khác.
- Cách chịu tải: Chỉ mục theo chủ đơn, trạng thái và thời gian; phân trang lịch sử; không subscribe toàn bộ bảng đơn.

Workflow chủ nghiệp vụ được lắp ở composition: `cancel-order`.

## M10 Thanh toán và đối soát

Tên mã nguồn là `payments`. Đợt triển khai 2.

COD và chuyển khoản trong bản đầu. Ghi yêu cầu hoàn và kết quả đã xác minh riêng; PaymentGateway chỉ kích hoạt khi có tích hợp được chốt.

- Đường dẫn: `packages/commerce/src/modules/payments`.
- Chức năng PDF chủ: `KH11`, `QT06`. Phối hợp: `QT07`, `QT08`, `QT12`.
- Aggregate root: `Payment`, `Refund`.
- Entity: `PaymentReceipt`. Value object: `PaymentMethod`, `PaymentReference`.
- Domain policy: `RefundLimitPolicy`.
- Port hoặc interface: `PaymentRepository`, `RefundRepository`, `PaymentReadModel`, `PaymentGateway`.
- Use case class: `CreatePaymentInstructionUseCase`, `RecordVerifiedReceiptUseCase`, `ReconcileCodUseCase`, `RequestApprovedRefundUseCase`, `RecordRefundOutcomeUseCase`.
- Query class: Không có.
- Public API: `PaymentsApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `payment_intents`, `payment_transactions`, `payment_events`, `refunds`, `cod_reconciliations`, `bank_transfer_settings`.
- Phụ thuộc public contract: `orders`.
- Sự kiện: `payments.receipt-recorded.v1`, `payments.refund-completed.v1`.
- Màn hình dự kiến: `/admin/thanh-toan`, `/admin/doi-soat`.
- Tiêu chí hoàn thành: Chuyển khoản chỉ đã thu sau đối soát; COD chưa nhận từ vận chuyển không tính đã thu; không thu hoặc hoàn trùng, hoàn không quá thực nhận.
- Cách chịu tải: Webhook xác minh và lưu inbox bền vững; adapter nhà cung cấp; thao tác ngoài database có retry và đối soát.

Route tích hợp ngoài chỉ mở khi được chốt phạm vi: `/api/webhooks/payments/[provider]`.

Workflow chủ nghiệp vụ được lắp ở composition: `record-payment`.

## M11 Giao hàng và thu hộ

Tên mã nguồn là `fulfillment`. Đợt triển khai 2.

Mỗi đơn một kiện đang xử lý ở bản đầu. Không tự tăng kho khi đơn vị vận chuyển báo hàng hoàn.

- Đường dẫn: `packages/commerce/src/modules/fulfillment`.
- Chức năng PDF chủ: `QT07`. Phối hợp: `KH10`, `KH14`, `QT05`, `QT12`.
- Aggregate root: `Shipment`.
- Entity: `ShipmentEvent`. Value object: `TrackingNumber`, `ShippingQuote`.
- Domain policy: `ShippingFeePolicy`, `HandoverPolicy`.
- Port hoặc interface: `ShipmentRepository`, `ShippingRulesRepository`, `ShippingProvider`.
- Use case class: `PrepareShipmentUseCase`, `HandoverShipmentUseCase`, `RecordDeliveryResultUseCase`.
- Query class: `QuoteShippingQuery`.
- Public API: `FulfillmentApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `shipping_rules`, `shipping_quotes`, `shipments`, `shipment_events`, `delivery_failures`.
- Phụ thuộc public contract: `orders`.
- Sự kiện: `fulfillment.handed-over.v1`, `fulfillment.delivered.v1`, `fulfillment.returned-to-shop.v1`.
- Màn hình dự kiến: `/admin/giao-hang`.
- Tiêu chí hoàn thành: Tính lại phí khi đổi địa chỉ; trả trước thu đủ mới bàn giao; phân biệt giao thành công với đối soát tiền COD.
- Cách chịu tải: Bản đầu cập nhật vận đơn có kiểm soát; tích hợp qua adapter và queue; sự kiện giao hàng chống lặp.

Route tích hợp ngoài chỉ mở khi được chốt phạm vi: `/api/webhooks/shipping/[provider]`.

Workflow chủ nghiệp vụ được lắp ở composition: `handover-shipment`.

## M12 Xác nhận mua hàng

Tên mã nguồn là `checkout`. Đợt triển khai 2.

Sở hữu CheckoutAttempt và quote. PlaceOrderWorkflow ở lớp workflows điều phối đặt hàng; module không import workflow hoặc chứa bản điều phối thứ hai.

- Đường dẫn: `packages/commerce/src/modules/checkout`.
- Chức năng PDF chủ: `KH09`, `KH10`. Phối hợp: `KH11`, `QT04`, `QT12`.
- Aggregate root: `CheckoutAttempt`.
- Entity: Không có. Value object: `IdempotencyKey`, `CheckoutQuote`.
- Domain policy: `CheckoutValidationPolicy`.
- Port hoặc interface: `CheckoutAttemptRepository`, `CheckoutQuoteReader`.
- Use case class: `BeginAttemptUseCase`, `CompleteAttemptUseCase`.
- Query class: `QuoteCheckoutQuery`, `GetAttemptResultQuery`.
- Public API: `CheckoutApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `checkout_attempts`.
- Phụ thuộc public contract: `customers`, `catalog`, `inventory`, `cart`, `promotions`, `orders`, `payments`, `fulfillment`.
- Sự kiện: Không có.
- Màn hình dự kiến: `/thanh-toan`, `/api/checkout/quote`, `/api/checkout/place-order`.
- Tiêu chí hoàn thành: Guest checkout; tổng tiền được tính tại máy chủ; bấm lặp cùng key tạo đúng một đơn; một SKU thiếu thì rollback toàn đơn.
- Cách chịu tải: Giới hạn tải dùng chung; idempotency theo actor; một transaction PostgreSQL cho mọi ghi cốt lõi.

Workflow chủ nghiệp vụ được lắp ở composition: `place-order`.

## M13 Đổi trả và hàng hoàn

Tên mã nguồn là `returns`. Đợt triển khai 3.

ReturnRequest bảo vệ điều kiện, duyệt và kiểm hàng. ResolveReturnWorkflow phối hợp inventory và payments; chỉ đóng khi hoàn tất nghĩa vụ.

- Đường dẫn: `packages/commerce/src/modules/returns`.
- Chức năng PDF chủ: `KH15`, `QT08`. Phối hợp: `QT06`.
- Aggregate root: `ReturnRequest`.
- Entity: `ReturnItem`, `ReturnInspection`. Value object: `ReturnReason`, `ReturnResolution`.
- Domain policy: `ReturnEligibilityPolicy`, `RefundAllocationPolicy`.
- Port hoặc interface: `ReturnRepository`, `ReturnReadModel`, `ReturnEvidenceReader`.
- Use case class: `SubmitReturnUseCase`, `ReviewReturnUseCase`, `RecordInspectionUseCase`, `ApproveResolutionUseCase`.
- Query class: Không có.
- Public API: `ReturnsApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `return_requests`, `return_items`, `return_inspections`, `return_actions`, `return_policies`.
- Phụ thuộc public contract: `orders`, `fulfillment`, `media`.
- Sự kiện: `returns.approved.v1`, `returns.inspection-completed.v1`, `returns.closed.v1`.
- Màn hình dự kiến: `/tai-khoan/doi-tra`, `/admin/doi-tra`.
- Tiêu chí hoàn thành: Đúng dòng, số lượng, hạn và giá thực trả; hàng chỉ bán lại sau kiểm; đổi hàng và hoàn tiền được theo dõi riêng.
- Cách chịu tải: Ảnh bằng chứng riêng tư; quy trình có trạng thái và khóa chống lặp; không chạy encode ảnh trong request gửi yêu cầu.

Workflow chủ nghiệp vụ được lắp ở composition: `resolve-return`.

## M14 Trang chủ và nội dung

Tên mã nguồn là `content`. Đợt triển khai 1.

Liên kết collection bằng ID của catalog, không sở hữu danh mục trùng. Cấu hình thương hiệu và liên hệ ở đây.

- Đường dẫn: `packages/commerce/src/modules/content`.
- Chức năng PDF chủ: `KH01`, `KH16`, `QT11`. Phối hợp: `QT12`.
- Aggregate root: `ContentPage`, `Homepage`.
- Entity: `HomepageSection`. Value object: `PageSlug`.
- Domain policy: `ContentPublicationPolicy`.
- Port hoặc interface: `ContentRepository`, `PublishedContentReader`.
- Use case class: `PublishPageUseCase`, `ConfigureHomepageUseCase`.
- Query class: `GetPublishedPageQuery`, `PreviewPageQuery`.
- Public API: `ContentApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `content_pages`, `homepage_sections`, `navigation_items`, `site_contact_settings`.
- Phụ thuộc public contract: `media`, `catalog`.
- Sự kiện: `content.published.v1`.
- Màn hình dự kiến: `/`, `/gioi-thieu`, `/chinh-sach/[slug]`, `/admin/noi-dung`.
- Tiêu chí hoàn thành: Soạn nháp, xem trước, công bố; chính sách và liên hệ dễ tìm; xem trước không bị cache công khai.
- Cách chịu tải: Cache nội dung đã công bố; invalidation theo trang và bộ sưu tập; banner có bản điện thoại và desktop.

## M15 Thông báo giao dịch

Tên mã nguồn là `notifications`. Đợt triển khai 2.

Consumer ở composition gọi public application API sau commit. Không import checkout hoặc gửi email trong transaction tạo đơn.

- Đường dẫn: `packages/commerce/src/modules/notifications`.
- Chức năng PDF chủ: `KH12`. Phối hợp: Không có.
- Aggregate root: `NotificationDelivery`.
- Entity: Không có. Value object: `NotificationRecipient`.
- Domain policy: `NotificationRetryPolicy`.
- Port hoặc interface: `NotificationRepository`, `EmailSender`, `NotificationQueue`.
- Use case class: `EnqueueTransactionalEmailUseCase`, `DeliverNotificationUseCase`.
- Query class: `GetDeliveryResultQuery`.
- Public API: `NotificationsApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `notification_jobs`, `notification_deliveries`, `notification_preferences`.
- Phụ thuộc public contract: `customers`.
- Sự kiện: `notifications.delivery-failed.v1`.
- Màn hình dự kiến: `/admin/thong-bao`.
- Tiêu chí hoàn thành: Đơn vẫn hợp lệ khi email lỗi; không gửi lại tùy ý khi worker chạy lặp; có kết quả và retry hữu hạn.
- Cách chịu tải: Worker nghiệp vụ và queue riêng; timeout, backoff, idempotency nhà cung cấp khi hỗ trợ.

## M16 Liên hệ và chăm sóc

Tên mã nguồn là `support`. Đợt triển khai 3.

Đổi trả do returns sở hữu; support có thể liên kết nhưng không tạo quy trình hoàn tiền thứ hai.

- Đường dẫn: `packages/commerce/src/modules/support`.
- Chức năng PDF chủ: Không có. Phối hợp: `KH16`, `QT10`.
- Aggregate root: `SupportTicket`.
- Entity: `SupportMessage`. Value object: `TicketStatus`.
- Domain policy: `TicketAssignmentPolicy`.
- Port hoặc interface: `SupportTicketRepository`, `SupportReadModel`.
- Use case class: `SubmitContactUseCase`, `AssignTicketUseCase`, `ResolveTicketUseCase`.
- Query class: Không có.
- Public API: `SupportApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `support_tickets`, `support_messages`, `support_assignments`.
- Phụ thuộc public contract: `customers`, `orders`.
- Sự kiện: `support.ticket-created.v1`.
- Màn hình dự kiến: `/lien-he`, `/admin/ho-tro`.
- Tiêu chí hoàn thành: Khách nhận xác nhận tiếp nhận; nhân viên được phân công; ghi chú nội bộ không lộ ra ngoài.
- Cách chịu tải: Chống spam và phân trang; tìm đơn qua API orders; không join toàn bộ lịch sử khi mở danh sách ticket.

## M17 Tổng quan và báo cáo

Tên mã nguồn là `reporting`. Đợt triển khai 3.

Không được sửa đơn hoặc sổ tiền để làm khớp báo cáo; bảng tổng hợp có thể dựng lại.

- Đường dẫn: `packages/commerce/src/modules/reporting`.
- Chức năng PDF chủ: `QT13`. Phối hợp: Không có.
- Aggregate root: Không có.
- Entity: Không có. Value object: `ReportPeriod`.
- Domain policy: `SalesMetricPolicy`.
- Port hoặc interface: `SalesReportReader`, `InventoryReportReader`, `ReportProjectionWriter`, `ReportExportWriter`.
- Use case class: `RequestExportUseCase`.
- Query class: `GetDashboardQuery`, `GetSalesReportQuery`.
- Public API: `ReportingApi` qua `public/index.ts`.
- Dữ liệu sở hữu: `daily_sales_summaries`, `inventory_summary_snapshots`, `report_export_jobs`.
- Phụ thuộc public contract: `orders`, `payments`, `inventory`, `returns`, `fulfillment`.
- Sự kiện: `reporting.export-ready.v1`.
- Màn hình dự kiến: `/admin`, `/admin/bao-cao`.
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

Identity kiểm quyền tài chính, xuất dữ liệu, hoàn tiền và quản lý nhân viên theo PDF. MFA cho tài khoản đặc quyền là tùy chọn kỹ thuật cần chốt riêng, không tự thêm vào chức năng nghiệm thu. Khách vẫn mua được không cần tài khoản.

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

Nguồn chuẩn là [PDF chức năng phiên bản 3.0](../SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf). Mỗi mã có một module chủ; module phối hợp chỉ gọi public capability, không sửa bảng riêng của nhau.

| Mã | Chức năng trong PDF | Trang PDF | Module chủ | Phối hợp |
| --- | --- | --- | --- | --- |
| KH01 | Trang chủ | 2 | content | catalog |
| KH02 | Danh mục và bộ sưu tập | 2 | catalog | — |
| KH03 | Tìm kiếm sản phẩm | 2 | search | — |
| KH04 | Lọc và sắp xếp | 2 | search | inventory |
| KH05 | Chi tiết sản phẩm | 2 | catalog | media, inventory |
| KH06 | Hướng dẫn chọn kích cỡ | 2 | catalog | — |
| KH07 | Giỏ hàng | 3 | cart | — |
| KH09 | Đặt hàng | 3 | checkout | customers |
| KH10 | Mã giảm giá và phí giao | 3 | checkout | promotions, fulfillment |
| KH11 | Thanh toán | 3 | payments | checkout |
| KH12 | Xác nhận và thông báo | 3 | notifications | orders |
| KH13 | Tài khoản và địa chỉ | 4 | identity | customers |
| KH14 | Lịch sử và tra cứu đơn | 4 | orders | fulfillment |
| KH15 | Yêu cầu đổi trả | 4 | returns | — |
| KH16 | Hỗ trợ và chính sách | 4 | content | support |
| QT01 | Danh mục và thuộc tính | 5 | catalog | — |
| QT02 | Thông tin sản phẩm | 5 | catalog | media |
| QT03 | Nhập hàng và kiểm kê | 5 | inventory | — |
| QT04 | Giữ hàng và xuất kho | 5 | inventory | checkout |
| QT05 | Xử lý đơn hàng | 6 | orders | fulfillment |
| QT06 | Thu tiền và hoàn tiền | 6 | payments | returns |
| QT07 | Giao hàng và tiền thu hộ | 6 | fulfillment | payments |
| QT08 | Duyệt đổi trả và hàng hoàn | 6 | returns | inventory, payments |
| QT09 | Khuyến mãi và mã giảm giá | 7 | promotions | — |
| QT10 | Khách hàng và hỗ trợ | 7 | customers | support |
| QT11 | Nội dung website | 7 | content | — |
| QT12 | Tài khoản và phân quyền | 7 | identity | content, fulfillment, payments, checkout |
| QT13 | Tổng quan và báo cáo | 7 | reporting | — |

KH08 yêu thích và đánh giá nằm ở trang 9, chỉ triển khai sau khi xác nhận mở rộng. Thanh toán trực tuyến, hãng vận chuyển tự động, OTP, tài khoản mạng xã hội, thành viên, bài viết phối đồ, nhiều kho và đồng bộ kênh giữ ở phạm vi mở rộng của PDF.

## Quy tắc nghiệp vụ từ PDF

BR là mã đối chiếu nội bộ cho các đoạn quy tắc trong PDF, không phải chức năng bổ sung.

| Mã đối chiếu | Trang PDF | Module liên quan | Quy tắc phải giữ |
| --- | --- | --- | --- |
| BR01 | 2 | search, catalog, inventory | Lọc màu, kích cỡ và còn hàng phải cùng khớp một biến thể; đổi màu cập nhật đúng ảnh. |
| BR02 | 3, 5, 8 | cart, checkout, inventory | Giỏ không giữ kho; tạo đơn kiểm tra lại giá, ưu đãi, tồn; thao tác lặp không tạo đơn trùng. |
| BR03 | 3, 8 | promotions, checkout | Một mã mỗi đơn ở bản đầu; tổng gồm tiền hàng sau ưu đãi và phí giao. |
| BR04 | 3, 8 | payments, orders | Chuyển khoản chỉ đã thu sau đối soát; tiền đến sau hủy không tự khôi phục đơn. |
| BR05 | 3 | notifications, orders | Email lỗi không làm mất đơn; khách vẫn có mã để tra cứu. |
| BR06 | 4 | identity, customers, orders | Xác minh email; reset một lần có hạn; chỉ xem dữ liệu của mình; không tự gắn đơn vãng lai chỉ vì trùng số điện thoại. |
| BR07 | 4, 6 | orders, fulfillment | Chỉ hủy trước bàn giao; đổi sản phẩm hoặc số lượng bằng hủy và tạo lại có xác nhận; đổi địa chỉ trước bàn giao phải tính lại phí. |
| BR08 | 4, 6, 8 | returns, inventory, payments | Kiểm điều kiện và hàng thực nhận trước nhập lại bán; công bố phí và chênh lệch; chỉ đóng đổi trả khi hoàn tất nghĩa vụ. |
| BR09 | 5 | catalog | Mã SKU và tổ hợp màu kích cỡ không trùng; sản phẩm đủ thông tin và lựa chọn hợp lệ trước mở bán; giá và tồn không âm. |
| BR10 | 5, 8 | inventory | Quản lý từng SKU; tồn bán bằng thực có trừ giữ và cách ly; giữ, xuất, giải phóng, nhập lại chống lặp; SKU cuối chỉ một đơn giữ được. |
| BR11 | 5, 8 | orders, catalog, promotions | Tên và giá sản phẩm sửa sau này không đổi đơn cũ; lưu giá và phân bổ ưu đãi tại lúc đặt. |
| BR12 | 6 | fulfillment, payments | Đơn trả trước chỉ bàn giao khi thu đủ; giao thành công không đồng nghĩa đã nhận COD; hoàn không vượt phần thực thu còn lại. |
| BR13 | 7 | identity, customers, support, payments, reporting | Phân quyền theo nhiệm vụ; hoàn tiền, xuất dữ liệu khách, cấu hình tài chính có quyền riêng; thao tác quan trọng có lịch sử. |
| BR14 | 7 | reporting, orders, payments, returns | Doanh thu và thực thu khác nhau; phí giao riêng; bán chạy là số lượng bán ròng 30 ngày; số liệu đối chiếu về giao dịch gốc. |
| BR15 | 7, 9 | content, catalog, media | Có nháp, xem trước, công bố; SEO cho sản phẩm và danh mục; trang riêng không công khai trên công cụ tìm kiếm. |
| BR16 | 8 | returns, orders, payments, promotions | Hoàn theo giá thực trả sau phân bổ giảm; ví dụ trả áo 500.000 đồng trong đơn giảm chung nêu ở PDF thì hoàn tiền hàng 450.000 đồng. |
| BR17 | 8, 10 | checkout, inventory, payments | 24 giờ giữ chuyển khoản là đề xuất cần chốt; đơn đã thu không tự hết hạn; các chính sách còn chờ xác nhận phải cấu hình được. |
| BR18 | 9, 10 | content, media, catalog, checkout | Đúng nhận diện và tiếng Việt; điện thoại và desktop không tràn ngang; form giữ dữ liệu hợp lệ, có trạng thái tải, trống, lỗi và thành công. |
| BR19 | 9, 10 | identity, orders, reporting | Bảo vệ dữ liệu, giới hạn thử sai, ghi lỗi, có đầu mối hỗ trợ; thử sao lưu và phục hồi trước bàn giao. |

## Thứ tự triển khai

| Đợt | Phần việc | Điều kiện hoàn thành |
| --- | --- | --- |
| 0 | Workspace, api-contracts, composition root, Unit of Work, adapter Supabase đúng module, staging, CI và quan sát tối thiểu | Có đường deploy và cấu hình môi trường rõ; secret không lộ client |
| 1 | identity, media, catalog, content | Đăng sản phẩm có SKU hợp lệ và ảnh nét; trang công khai dùng cache; quản trị đúng quyền |
| 2 | customers, inventory, promotions, search, cart, orders, payments, fulfillment, checkout, notifications | Guest checkout COD hoặc chuyển khoản; không vượt kho, không đơn trùng; lỗi email không mất đơn |
| 3 | returns, support, reporting cùng quy trình đối soát | Đổi trả đúng kho và thực thu, báo cáo khớp sổ, đủ chức năng trước ra mắt |
| 4 | Hoàn thiện tải, bảo mật, restore và chất lượng ảnh | Vượt bài 1.000 người dùng đồng thời trên cấu hình được ghi nhận |

Trong đợt 2, xây primitive orders, inventory, promotions, payments và fulfillment trước khi hoàn thiện checkout; thứ tự phụ thuộc trong manifest là căn cứ. Email chỉ nối qua queue sau khi giao dịch tạo đơn đã đúng.

## Tiêu chí kiểm tra ranh giới và tải

- Tất cả 28 mã chức năng ra mắt có module chủ duy nhất; KH08 nằm riêng trong mở rộng.
- Mỗi tên bảng dự kiến có một chủ; dependency gọi trực tiếp không có vòng lặp.
- Luồng đặt hàng và hủy dùng capability giao dịch từ cùng Unit of Work; không có commit con hoặc mở connection thứ hai.
- Nhiều người mua SKU còn một chiếc chỉ một lần giữ thành công; thử lại cùng key không tạo đơn mới.
- Người dùng không xem dữ liệu người khác; nhân viên không tự nâng quyền hoặc hoàn tiền ngoài quyền.
- Kiểm thử 1.000 người đang thao tác với khoảng dừng thực tế, kèm tải mở 100 request mỗi giây theo workload và dữ liệu đại diện.
- Thử 1.000 phiên tải lại hoặc chuyển trang trong 1 đến 5 giây; đo cache nóng, lạnh và một sản phẩm phổ biến.
- Vừa có khách mua vừa upload 100 ảnh mẫu lớn; ảnh xếp hàng ở worker riêng, checkout vẫn đạt chỉ tiêu.
- Mục tiêu checkout p95 không quá 1,5 giây và p99 không quá 3 giây; tỷ lệ 5xx và timeout dưới 0,5% tại tải mục tiêu.
- Kiểm thử trình duyệt thật cho LCP, CLS, biến thể 1x 2x 3x và độ rõ chi tiết; load test HTTP không thay cho kiểm tra render.

Những tên file, bảng và route trong thiết kế không xác nhận đã có mã chạy. Chỉ cập nhật trạng thái module thành implemented sau khi có mã, kiểm thử nghiệp vụ tương ứng và kiểm tra tích hợp.

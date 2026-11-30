# Kiến trúc OOP cho SCARLET ROSE

Ngày thiết kế 30 tháng 11 năm 2026. Áp dụng OOP, SOLID và Clean Architecture trong một modular monolith, tổ chức theo nghiệp vụ. Phần nghiệp vụ gắn với các chức năng của [PDF chức năng phiên bản 3.0](../SCARLET_ROSE_Tong_hop_chuc_nang_website_v3.0.pdf). Supabase, mục tiêu 1.000 người dùng đồng thời và ảnh mẫu sắc nét độ phân giải cao là các yêu cầu kỹ thuật đã thống nhất trong trao đổi.

Đây là cấu trúc nghiệp vụ dự kiến cho backend. Các class và interface nghiệp vụ nêu dưới đây chưa được triển khai. apps/web đã có bản trang chủ thời trang nữ bằng React function components, feature components và TypeScript, chưa kết nối Supabase. Bản thiết kế không thay đổi phạm vi chức năng trong PDF.

## Căn cứ chức năng

Phiên bản ra mắt có 28 mã chức năng: KH01 đến KH07, KH09 đến KH16 và QT01 đến QT13. KH08 nằm ở phần mở rộng trang 9. Thanh toán trực tuyến, tự động tích hợp hãng vận chuyển, OTP, tài khoản mạng xã hội, thành viên, nhiều kho và đồng bộ kênh bán tiếp tục ở phần mở rộng.

Các quy tắc xử lý ở trang 2 đến trang 8 và tiêu chí giao diện, vận hành, nghiệm thu ở trang 9 và trang 10 đều phải được giữ trong thiết kế, kể cả khi không có mã KH hoặc QT riêng. module-manifest.json lưu cả mã chức năng, trang PDF và các quy tắc này để đối chiếu.

Những chính sách PDF còn yêu cầu xác nhận, như thời hạn giữ chuyển khoản 24 giờ, không được tự biến thành điều kiện cố định. Chúng được cấu hình ở module chủ sau khi được chốt.

## Lựa chọn kiến trúc

Ba tiến trình triển khai là web, worker-media và worker-jobs. Cùng một package commerce chứa 17 module, mỗi module sở hữu domain, application, infrastructure và public API của mình. Các workflow phối hợp nhiều module ở lớp bên ngoài module. composition root lắp ghép dependency cụ thể cho từng host.

Không tách một dịch vụ mạng cho từng module ở phiên bản đầu. Đặt hàng, giữ kho, giữ lượt coupon và tạo payment intent vẫn có thể commit nguyên tử trong một PostgreSQL transaction.

Pool và adapter không giữ trạng thái người dùng có thể tái sử dụng trong một tiến trình. ActorContext, Unit of Work, connection đang giao dịch và aggregate mutable có lifetime theo request hoặc job; không lưu chúng trong singleton dùng chung giữa khách hàng.

Phần React dùng function component và hook theo cơ chế của Next.js. OOP được áp dụng vào đối tượng nghiệp vụ, use case và adapter phía máy chủ. Chỉ dữ liệu có thể tuần tự hóa đi qua ranh giới server và client. [Server và Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)

## Cây thư mục chuẩn của dự án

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

Không còn các package toàn cục modules, application, adapters và platform tách rời nghiệp vụ. Repository, mapper, service nghiệp vụ và adapter riêng của module nằm cạnh module đó. shared chỉ giữ thành phần dùng chung có phạm vi nhỏ và không chứa quy trình đặt hàng hay quy tắc đổi trả.

api-contracts chứa schema request và response ở biên HTTP. public của module chứa hợp đồng gọi nội bộ phía máy chủ. Hai hợp đồng được ánh xạ tại biên khi khác nhau; domain entity không trở thành response HTTP mặc định.

## Cấu trúc một module có nghiệp vụ

Ví dụ orders trực tiếp đáp ứng KH14 và QT05; phối hợp các module khác cho tạo đơn, hủy, thanh toán và giao hàng.

```text
orders/
  domain/
    aggregates/order.aggregate.ts
    entities/order-line.entity.ts
    value-objects/order-status.ts
    value-objects/order-price-snapshot.ts
    policies/order-cancellation.policy.ts
    events/order-cancelled.domain-event.ts
    errors/invalid-order-transition.error.ts
  application/
    use-cases/confirm-order.use-case.ts
    use-cases/start-preparation.use-case.ts
    queries/get-order-details.query.ts
    ports/order.repository.ts
    ports/order-read-model.ts
  infrastructure/
    persistence/postgres-order.repository.ts
    persistence/order.mapper.ts
    read-models/postgres-order-read-model.ts
  public/
    orders-api.ts
    orders.dto.ts
    orders.events.ts
    index.ts
  wiring.ts
  tests/
    unit/
    integration/
```

domain sở hữu tính hợp lệ của trạng thái. application điều phối một hành động trong module và khai báo các port cần thiết. infrastructure cài đặt các port bằng PostgreSQL, Supabase hoặc nhà cung cấp ngoài. public là hợp đồng được module khác sử dụng. wiring.ts chỉ dành cho composition root lắp ghép, không phải đường tắt để module khác đọc repository.

Search và reporting chủ yếu là read model. Chúng dùng query object, interface và adapter; không tạo aggregate giả chỉ để mọi thư mục trông giống nhau. Join table cũng không mặc nhiên cần một entity class.

## Trách nhiệm của từng loại đối tượng

| Đối tượng | Trách nhiệm | Ví dụ trong phạm vi PDF |
| --- | --- | --- |
| Aggregate root | Bảo vệ trạng thái và điều kiện hợp lệ của một nhóm đối tượng | Order.confirm và Order.cancelBeforeHandover theo trạng thái giao hàng |
| Entity | Có định danh trong nghiệp vụ, được aggregate quản lý | ProductVariant với SKU, OrderLine với lựa chọn đã mua |
| Value object | Bất biến và hợp lệ ngay khi tạo | Sku, StockQuantity, OrderPriceSnapshot, Money |
| Domain policy | Quyết định nghiệp vụ thuần khi không hợp lý để đặt vào một entity | ReturnEligibilityPolicy và RefundAllocationPolicy |
| Use case | Kiểm quyền và thực hiện một hành động, gọi domain và port | ConfirmOrderUseCase và PublishProductUseCase |
| Workflow | Phối hợp nhiều module và ranh giới giao dịch | PlaceOrderWorkflow và ResolveReturnWorkflow |
| Repository port | Hợp đồng lưu hoặc lấy aggregate | OrderRepository |
| Read model port | Hợp đồng truy vấn DTO phục vụ màn hình hoặc báo cáo | OrderReadModel |
| Infrastructure adapter | Cài đặt port và chuyển đổi dữ liệu ngoài | PostgresOrderRepository, SupabaseObjectStorage, SharpImageProcessor |
| Composition root | Tạo đối tượng và truyền dependency | createCommerceApplication |

Money dùng đơn vị nguyên VND ở phiên bản đầu và kiểm tra số nguyên an toàn. Giá và phân bổ giảm trên OrderLine được chụp tại lúc đặt; hoàn tiền lấy snapshot đó, không tính lại theo giá hiện tại.

## Áp dụng SOLID

| Nguyên tắc | Quy tắc áp dụng |
| --- | --- |
| Single Responsibility | Order bảo vệ đơn; PlaceOrderWorkflow phối hợp giao dịch; PostgresOrderRepository lưu dữ liệu |
| Open Closed | PaymentGateway, ShippingProvider và ImageProcessor có thể có adapter mới mà không sửa domain; chỉ kích hoạt tính năng mới khi phạm vi được chốt |
| Liskov Substitution | Mọi adapter thực hiện cùng hợp đồng lỗi và kết quả; test double không được coi là bằng chứng khóa và transaction PostgreSQL |
| Interface Segregation | Tách repository ghi và read model; mỗi port có các phương thức thực sự cần |
| Dependency Inversion | Use case nhận interface qua constructor; infrastructure cài đặt interface và được lắp tại composition root |

Ưu tiên composition và constructor injection. Không tạo chuỗi kế thừa BaseController, BaseService, BaseRepository cho mọi module. Chỉ dùng kế thừa khi có quan hệ thay thế thật và hợp đồng rõ. TypeScript hỗ trợ class, interface và các mức truy cập; kiến trúc dự án lựa chọn chúng theo trách nhiệm thực tế. [TypeScript Classes](https://www.typescriptlang.org/docs/handbook/2/classes.html)

## Quy tắc phụ thuộc

| Nơi khai báo | Được phụ thuộc | Không được phụ thuộc |
| --- | --- | --- |
| domain | Domain của chính module và shared kernel thuần | Next.js, Supabase SDK, SQL, Redis, module khác |
| application | Domain và public của chính module, các port, public contract của module đã khai báo phụ thuộc | Adapter cụ thể, HTTP Request Response, secret |
| infrastructure | Port và domain của chính module, public contract khi cần, SDK và shared infrastructure | Repository hoặc domain nội bộ của module khác |
| public | DTO, interface và integration event không làm lộ hạ tầng | PostgreSQL client, service role, aggregate mutable |
| workflows | Public contract của các module tham gia và port Unit of Work riêng | Repository cụ thể, import vào domain hoặc infrastructure riêng của module khác |
| composition | Wiring của module, workflow và adapter để lắp ghép | Logic quyết định giá, hủy đơn hoặc hoàn tiền |
| client UI và api-contracts | DTO HTTP, schema và UI thuần | Package commerce, driver database và secret |

Module không import workflows hoặc composition. Workflow không được gọi vòng lại một facade vốn gọi chính workflow đó. API đặt hàng gọi PlaceOrderWorkflow do composition root cung cấp; module checkout sở hữu CheckoutAttempt và quote, không chứa thêm một bản điều phối đặt hàng.

Khi có mã nguồn, package exports và lint sẽ thực thi các ranh giới này. Hiện tại manifest ghi quy tắc dự kiến, chưa có kiểm tra import của ứng dụng chạy.

## Hành vi trong aggregate

Order dùng constructor có kiểm soát, factory tạo mới và đường rehydrate được kiểm tra. Trạng thái và các dòng đơn không có public setter để bỏ qua luật. Phương thức confirm, startPreparation, markHandedOver và cancelBeforeHandover nêu rõ hành động nghiệp vụ; không mở hàm setStatus nhận mọi trạng thái.

StockItem.reserve kiểm tra số lượng dương và số có thể bán. ReturnRequest.approve và recordInspection bảo vệ tiến trình xử lý. Payment.recordVerifiedReceipt và Refund.recordSucceeded chỉ chấp nhận dữ liệu đã được use case xác minh. MediaAsset.publishVersion chỉ cho phép khi đủ biến thể bắt buộc.

Getter trả value object bất biến, DTO hoặc bản sao, không trả array hay object mutable để caller sửa bên trong aggregate. Không công khai database row làm domain entity. Mapper chuyển row thành aggregate và ngược lại.

Repository ghi có hợp đồng version rõ ràng, ví dụ save nhận expectedVersion, hoặc chỉ cho ghi qua capability đang giữ row lock. Xung đột trả lỗi concurrency có kiểu để use case xử lý; không âm thầm ghi đè đối tượng được request khác cập nhật.

Quy tắc aggregate không thay unique constraint, check constraint, row lock hay optimistic concurrency tại database. Cả hai tầng cần phối hợp để xử lý cạnh tranh thực tế.

## Unit of Work cho giao dịch liên module

Mỗi workflow có một interface Unit of Work vừa đủ dùng, ví dụ CheckoutUnitOfWork. run nhận callback với các capability giao dịch có kiểu rõ ràng của checkout, orders, inventory, promotions, payments và outbox. Callback không nhận SQL client hay một hàm query tùy ý.

Adapter PostgresCheckoutUnitOfWork ở composition/transactions lấy một kết nối từ pool, BEGIN, lắp các capability của module trên cùng kết nối, chạy callback rồi COMMIT hoặc ROLLBACK. Mọi lỗi trong callback phải rollback toàn bộ. Repository hoặc facade bên trong không tự mở connection mới hay commit con.

Luồng thực thi cụ thể:

1. HTTP adapter xác thực phiên, kiểm dữ liệu vào và chuyển DTO thành command, bao gồm actor và idempotency key.
2. PlaceOrderWorkflow kiểm quyền, lấy Clock và IdGenerator được inject, sau đó gọi CheckoutUnitOfWork.
3. Module checkout kiểm key và payload hash; cùng yêu cầu trả kết quả đã lưu, payload khác cùng key bị từ chối.
4. Module catalog cung cấp dữ liệu mở bán và giá; promotions quyết định ưu đãi; fulfillment quyết định phí giao. Quote và thông tin hiện tại được kiểm lại trong phạm vi dữ liệu giao dịch thích hợp.
5. Inventory khóa các SKU theo thứ tự thống nhất và giữ đủ hàng. Promotions giữ lượt coupon có điều kiện trong cùng transaction.
6. Order được tạo với các OrderLine và snapshot giá, giảm giá, phí giao. Payments ghi hướng dẫn hoặc intent COD hay chuyển khoản; chưa đánh dấu đã thu.
7. Lưu đơn, giữ kho, lượt mã, kết quả checkout và outbox. Commit thành công mới trả mã đơn.
8. Event dispatcher xử lý outbox sau commit để gửi email, làm mới cache và projection.

Nguồn cập nhật có cạnh tranh như giá, hiệu lực ưu đãi hoặc chính sách phí phải có chiến lược khóa hoặc phiên bản phù hợp; không chỉ dựa vào kiểm tra trước transaction. Luật thay đổi thông tin phải thống nhất giữa các workflow để tránh bỏ qua kiểm tra cuối.

Khoảng khóa giữ ngắn; email, vận chuyển, resize ảnh và cổng thanh toán không chạy bên trong transaction. Unit of Work phối hợp một lần ghi nhận thay đổi của giao dịch; phạm vi cụ thể ở đây là lựa chọn của SCARLET ROSE. [Unit of Work](https://martinfowler.com/eaaCatalog/unitOfWork.html)

## Workflow và nguồn chức năng

| Workflow | Module chủ nghiệp vụ | Chức năng và trang PDF |
| --- | --- | --- |
| PlaceOrderWorkflow | checkout | KH09 KH10 KH11, quy tắc trang 3 5 8 |
| CancelOrderWorkflow | orders | KH14 QT05, trang 4 6 8 |
| ExpireReservationWorkflow | inventory | QT04 và thời hạn được cấu hình, trang 5 8 |
| HandoverShipmentWorkflow | fulfillment | QT04 QT07, trả trước thu đủ, trang 5 6 |
| RecordPaymentWorkflow | payments | KH11 QT06 QT07, trang 3 6 8 |
| ResolveReturnWorkflow | returns | KH15 QT06 QT08, trang 4 6 8 |

Các workflow thuộc lớp application bên ngoài module nhưng có chủ nghiệp vụ để nghiệm thu. Việc chỉ đổi trạng thái một đơn trong module orders không được tự ghi kho hoặc tiền. Workflow phối hợp các tác động đó bằng public capability giao dịch.

Tiền hoàn thực tế và cập nhật từ dịch vụ ngoài là quy trình nhiều bước. RequestRefundUseCase ghi yêu cầu; worker gọi adapter ngoài transaction; RecordRefundOutcomeUseCase ghi kết quả đã xác minh và chống lặp. Không đánh dấu đã hoàn khi mới gửi yêu cầu.

## Hình ảnh và tài nguyên

MediaAsset sở hữu trạng thái ảnh, file gốc và manifest biến thể; ImageProcessor là port, SharpImageProcessor là adapter. Worker-media nhận job qua public application API rồi cập nhật aggregate qua repository. Logic này không nằm trong HTTP route hoặc component React.

File gốc giữ nguyên và riêng tư; các file web được tạo từ bản gốc, có phiên bản bất biến và CDN. sizes và srcset chọn ảnh theo thiết bị; ảnh phóng to chỉ tải khi mở. Chất vải, đường may và màu sắc được duyệt cùng tốc độ. Đây là triển khai yêu cầu ảnh ở KH05, QT02 và yêu cầu chất lượng ảnh đã thống nhất trong trao đổi.

## Tiêu chuẩn kiểm tra khi bắt đầu viết mã

- Domain unit test dùng đối tượng thuần, Clock hoặc thời gian được cung cấp, không khởi động Supabase hay Next.js.
- Application test inject port giả cho quyền và các nhánh nghiệp vụ; không thay test transaction thật bằng mock.
- Adapter integration test dùng PostgreSQL staging để kiểm row lock, rollback, unique key, RLS và mapping.
- Architecture test chặn import ngược tầng và đọc private module.
- E2E đối chiếu đúng 28 chức năng ra mắt và các quy tắc không có mã riêng trong PDF.
- Load test vẫn giữ mốc 1.000 người đang thao tác và trường hợp upload ảnh lớn đồng thời.

Các tiêu chuẩn này là kế hoạch cho phần mã nguồn sẽ triển khai; thay đổi tài liệu hiện tại chỉ xác nhận tính nhất quán của thiết kế và đối chiếu chức năng.

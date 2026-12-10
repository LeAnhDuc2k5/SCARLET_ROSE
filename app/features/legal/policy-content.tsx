import type { ReactNode } from 'react';
import Link from 'next/link';
import type { LegalPath } from './pages';

export type LegalSection = { id: string; title: string; body: ReactNode };

export function OwnerNote({ children }: { children: ReactNode }) {
  return <div className="legal-owner-note">
    <strong>Cần chủ website bổ sung</strong>
    <p>{children}</p>
  </div>;
}

// Checked against account/cart/checkout/orders/community services and auth cookie settings.
// These are reviewable drafts: unconfirmed business rules remain visibly marked.
const privacy: LegalSection[] = [
  { id: 'thong-tin-thu-thap', title: 'Thông tin khách hàng được thu thập', body: <>
    <p>Tùy chức năng bạn sử dụng, SCARLET ROSE tiếp nhận các thông tin sau:</p>
    <ul>
      <li><strong>Tài khoản:</strong> email, thông tin xác thực đăng nhập, họ tên và số điện thoại bạn cung cấp khi đăng ký hoặc cập nhật hồ sơ.</li>
      <li><strong>Giao nhận:</strong> tên người nhận, số điện thoại, địa chỉ và ghi chú giao hàng; các địa chỉ bạn chủ động lưu trong tài khoản.</li>
      <li><strong>Mua sắm:</strong> sản phẩm, màu sắc, kích cỡ, số lượng trong giỏ hàng; danh sách yêu thích; đơn hàng, giá, mã giảm giá, phí vận chuyển, trạng thái giao hàng và thu tiền COD.</li>
      <li><strong>Đăng ký cộng đồng:</strong> email, thời điểm và trạng thái đồng ý nhận tin, mã ưu đãi được cấp và trạng thái sử dụng mã.</li>
      <li><strong>Hỗ trợ:</strong> nội dung bạn chủ động gửi tới email liên hệ của cửa hàng.</li>
    </ul>
    <p>Luồng thanh toán hiện tại là COD; website không có biểu mẫu thu thập số thẻ ngân hàng để thanh toán trực tuyến.</p>
  </> },
  { id: 'dang-nhap-google', title: 'Dữ liệu khi đăng nhập bằng Google', body: <>
    <p>Nếu bạn chọn đăng nhập hoặc đăng ký bằng Google, dịch vụ xác thực Supabase tiếp nhận dữ liệu nhận diện từ Google để tạo hoặc liên kết tài khoản: mã định danh Google, email, trạng thái xác minh email, tên và ảnh đại diện khi Google cung cấp các trường này, cùng mã thông báo xác thực cần thiết để hoàn tất đăng nhập.</p>
    <p>SCARLET ROSE không nhận mật khẩu Google. Luồng đăng nhập hiện tại sử dụng thông tin hồ sơ cơ bản và email, không yêu cầu quyền đọc Gmail, tệp Google Drive hoặc danh bạ.</p>
    <p>Bạn có thể quản lý quyền kết nối trong tài khoản Google. Thu hồi kết nối Google không tự động xóa hồ sơ hoặc đơn hàng đã lưu tại SCARLET ROSE; vui lòng gửi yêu cầu riêng theo mục quyền dữ liệu bên dưới.</p>
    <p>Tham khảo <a href="https://developers.google.com/identity/openid-connect/openid-connect">thông tin hồ sơ Google cung cấp khi đăng nhập</a> và <a href="https://policies.google.com/privacy">Chính sách quyền riêng tư của Google</a>.</p>
  </> },
  { id: 'muc-dich-su-dung', title: 'Mục đích sử dụng dữ liệu', body: <>
    <ul>
      <li>Tạo, xác thực và duy trì tài khoản; khôi phục mật khẩu và phân quyền truy cập.</li>
      <li>Lưu hồ sơ, địa chỉ, giỏ hàng và sản phẩm yêu thích theo tài khoản.</li>
      <li>Ghi nhận, tính tổng, xử lý và theo dõi đơn hàng; hỗ trợ các vấn đề về giao nhận và thanh toán.</li>
      <li>Ghi nhận đăng ký nhận tin, cấp và kiểm tra ưu đãi cộng đồng khi bạn đồng ý tham gia.</li>
      <li>Tiếp nhận và xử lý yêu cầu hỗ trợ, chỉnh sửa hoặc xóa dữ liệu.</li>
    </ul>
    <p>Đăng ký nhận tin là lựa chọn riêng. Bạn có thể yêu cầu ngừng nhận tin qua email liên hệ; việc ngừng nhận tin không đồng nghĩa với xóa tài khoản hay lịch sử đơn hàng.</p>
    <OwnerNote>Xác nhận quy trình gửi email tiếp thị, bên cung cấp dịch vụ và cách thực hiện yêu cầu ngừng nhận tin trước khi triển khai gửi tin. Việc đăng ký hiện cấp mã trên website; quy trình gửi email tiếp thị cần được xác nhận riêng.</OwnerNote>
  </> },
  { id: 'luu-tru-du-lieu', title: 'Lưu trữ và thời hạn lưu dữ liệu', body: <>
    <p>Dữ liệu xác thực, hồ sơ, địa chỉ, giỏ hàng của tài khoản, đơn hàng và đăng ký cộng đồng được xử lý, lưu trữ thông qua Supabase. Một số trạng thái mua sắm và hiển thị được lưu trên trình duyệt như mô tả tại mục cookie.</p>
    <p>Đăng xuất hoặc xóa dữ liệu trình duyệt không đồng nghĩa với xóa dữ liệu tài khoản và đơn hàng đã lưu trên hệ thống.</p>
    <OwnerNote>Thời hạn lưu cho từng loại dữ liệu, thời điểm xóa hoặc ẩn danh, thời hạn của bản sao lưu, vị trí lưu trữ và việc chuyển dữ liệu ra nước ngoài nếu có. Chưa có thời hạn cụ thể được chủ website xác nhận; không mặc định rằng dữ liệu sẽ tự xóa sau một số ngày nhất định.</OwnerNote>
  </> },
  { id: 'chia-se-du-lieu', title: 'Tiếp cận và chia sẻ dữ liệu', body: <>
    <p>Nhân sự có quyền quản trị có thể xem hồ sơ khách hàng, đơn hàng và danh sách đăng ký nhận tin để vận hành cửa hàng. Supabase xử lý xác thực và lưu trữ; Google tham gia xử lý đăng nhập khi bạn chọn phương thức này. Trình duyệt cũng kết nối tới nơi lưu trữ ảnh hoặc video khi hiển thị nội dung sản phẩm.</p>
    <OwnerNote>Danh sách đối tác vận chuyển, lưu trữ, gửi email, CDN hoặc phân tích được sử dụng thực tế; loại dữ liệu cung cấp cho từng bên, mục đích và căn cứ chia sẻ; các trường hợp cung cấp dữ liệu theo yêu cầu hợp pháp. Chưa có danh sách đối tác đầy đủ được xác nhận.</OwnerNote>
  </> },
  { id: 'cookie-phien-dang-nhap', title: 'Cookie và phiên đăng nhập', body: <>
    <ul>
      <li><strong>Cookie đăng nhập:</strong> lưu thông tin phiên để duy trì đăng nhập và làm mới phiên. Trên tên miền chính và subdomain quản trị, cookie được cấu hình dùng chung phạm vi tên miền để xác định tài khoản và chuyển đúng khu vực theo quyền.</li>
      <li><strong>Lưu trữ trên thiết bị:</strong> trình duyệt lưu giỏ hàng và danh sách yêu thích của khách chưa đăng nhập, cờ đã tham gia cộng đồng và trạng thái đã đóng lời mời trong phiên truy cập.</li>
      <li><strong>Phiên cũ:</strong> thông tin đăng nhập từng lưu trên trình duyệt được chuyển sang cơ chế cookie hiện tại khi có thể xác thực.</li>
    </ul>
    <p>Bạn có thể đăng xuất hoặc quản lý cookie và dữ liệu website trong cài đặt trình duyệt. Chặn hoặc xóa cookie có thể làm gián đoạn đăng nhập; xóa dữ liệu trên thiết bị có thể làm mất giỏ hàng hoặc lựa chọn đã lưu tại thiết bị đó.</p>
    <OwnerNote>Thời hạn cookie thực tế và các cookie bổ sung do dịch vụ hạ tầng hoặc công cụ đo lường tạo ra, nếu có. Trang này chưa xác nhận danh sách cookie của toàn bộ cấu hình triển khai ngoài source code.</OwnerNote>
  </> },
  { id: 'bao-mat-thong-tin', title: 'Bảo mật thông tin khách hàng', body: <>
    <p>Hệ thống sử dụng xác thực tài khoản và kiểm tra quyền truy cập để tách dữ liệu tài khoản khách hàng khỏi chức năng quản trị. Cookie đăng nhập trên tên miền chính thức được cấu hình Secure và SameSite=Lax.</p>
    <p>Bạn nên giữ kín mật khẩu, không chia sẻ mã xác thực hoặc liên kết đặt lại mật khẩu và đăng xuất khi dùng thiết bị chung. Nếu nghi ngờ tài khoản bị sử dụng trái phép, hãy liên hệ cửa hàng và đổi mật khẩu.</p>
    <OwnerNote>Đầu mối phụ trách bảo vệ dữ liệu, quy trình xử lý sự cố, quản lý quyền nhân sự và các biện pháp vận hành đã được kiểm chứng. Nội dung này không xác nhận chứng chỉ bảo mật hay bảo đảm an toàn tuyệt đối.</OwnerNote>
  </> },
  { id: 'quyen-du-lieu', title: 'Yêu cầu chỉnh sửa và xóa dữ liệu', body: <>
    <p>Bạn có thể cập nhật họ tên, số điện thoại và thêm hoặc xóa địa chỉ đã lưu trong <Link href="/customer/account">Tài khoản của tôi</Link>. Xóa địa chỉ đã lưu không tự thay đổi địa chỉ của đơn hàng đã tạo.</p>
    <p>Để yêu cầu xem, chỉnh sửa thông tin khác, xóa tài khoản hoặc dữ liệu, rút lại đồng ý nhận tin hay phản ánh việc xử lý dữ liệu, hãy gửi email theo mục liên hệ. Nêu email tài khoản, nội dung yêu cầu và mã đơn liên quan nếu có; không gửi mật khẩu hoặc mã xác thực.</p>
    <p>Website hiện chưa có nút tự xóa toàn bộ tài khoản. Yêu cầu xóa cần được tiếp nhận và xử lý riêng; việc thu hồi quyền trên Google hoặc đăng xuất không thay thế yêu cầu này.</p>
    <OwnerNote>Quy trình xác minh người yêu cầu, thời hạn phản hồi, phạm vi dữ liệu được xóa và những dữ liệu cần tiếp tục lưu theo nghĩa vụ áp dụng. Việc xóa không được mô tả là tự động hoặc hoàn tất ngay khi gửi email.</OwnerNote>
  </> },
];

const terms: LegalSection[] = [
  { id: 'su-dung-website', title: 'Quy định sử dụng website', body: <>
    <p>SCARLET ROSE cung cấp thông tin sản phẩm thời trang, chức năng tài khoản, giỏ hàng và đặt hàng. Bạn có thể xem các trang thông tin và chính sách công khai mà không cần đăng nhập; việc đặt hàng và xem lịch sử đơn hàng yêu cầu tài khoản.</p>
    <p>Vui lòng cung cấp thông tin chính xác và sử dụng website đúng mục đích. Không mạo danh, sử dụng trái phép tài khoản của người khác, cố truy cập dữ liệu không thuộc quyền của mình hoặc gây gián đoạn hoạt động website.</p>
    <p>Thông tin xử lý dữ liệu được trình bày tại <Link href="/privacy-policy">Chính sách bảo mật</Link>. Việc xem trang thông tin không tự đăng ký bạn vào danh sách nhận tin.</p>
  </> },
  { id: 'tai-khoan-khach-hang', title: 'Tài khoản khách hàng', body: <>
    <p>Bạn có thể đăng ký hoặc đăng nhập bằng email và mật khẩu, hoặc sử dụng Google. Liên kết xác minh và khôi phục tài khoản được xử lý theo luồng xác thực hiện có. Bạn chịu trách nhiệm bảo vệ thông tin đăng nhập và cập nhật thông tin liên hệ chính xác.</p>
    <p>Tài khoản khách hàng có thể lưu hồ sơ, địa chỉ, giỏ hàng và danh sách yêu thích, đồng thời tra cứu đơn hàng của mình. Tài khoản quản trị sử dụng khu vực riêng; tài khoản khách hàng không được truy cập chức năng quản trị.</p>
    <OwnerNote>Điều kiện độ tuổi hoặc năng lực giao dịch áp dụng, quy trình xử lý tài khoản vi phạm và đầu mối giải quyết vấn đề tài khoản trước khi ban hành điều khoản chính thức.</OwnerNote>
  </> },
  { id: 'dat-hang-thanh-toan', title: 'Đặt hàng và thanh toán', body: <>
    <ol>
      <li>Chọn sản phẩm, màu sắc, kích cỡ và số lượng còn hàng; kiểm tra lại giỏ hàng.</li>
      <li>Đăng nhập và cung cấp họ tên người nhận, số điện thoại, địa chỉ giao hàng, ghi chú nếu có.</li>
      <li>Nhập mã ưu đãi nếu sử dụng, chọn “Tính tổng thanh toán” và kiểm tra tiền hàng, giảm giá, phí vận chuyển, tổng thanh toán.</li>
      <li>Chọn “Xác nhận đơn hàng”. Khi tạo đơn thành công, hệ thống hiển thị mã đơn và trang chi tiết để bạn theo dõi.</li>
    </ol>
    <p>Phương thức thanh toán hiện có là <strong>thanh toán khi nhận hàng (COD)</strong>. Giá và tồn kho được kiểm tra lại khi tính và tạo đơn; nếu thông tin thay đổi hoặc hệ thống báo lỗi, hãy kiểm tra lại trước khi gửi yêu cầu mới.</p>
    <p>Đơn mới được ghi nhận với trạng thái “Chờ xác nhận”. Bạn có thể theo dõi trạng thái trong <Link href="/customer/orders">Đơn hàng của tôi</Link>; việc hệ thống cấp mã đơn không có nghĩa đơn đã được giao hoặc đã thu tiền.</p>
    <OwnerNote>Thời điểm chấp nhận giao dịch, quy trình xác nhận hoặc hủy đơn, cách xử lý giá hiển thị sai, nghĩa vụ thuế/hóa đơn và các khoản phí khác nếu có. Hệ thống hiện chưa có quy trình hủy đơn tự phục vụ cho khách hàng.</OwnerNote>
  </> },
  { id: 'uu-dai', title: 'Mã giảm giá và ưu đãi', body: <>
    <p>Điều kiện từng mã được kiểm tra tại bước tính tổng. Mã không hợp lệ hoặc không đáp ứng điều kiện sẽ không được áp dụng. Hãy kiểm tra số tiền giảm thực tế trước khi xác nhận đơn.</p>
    <p>Ưu đãi cộng đồng hiện cấp một mã giảm 5% tiền hàng cho mỗi email đăng ký nhận tin có đồng ý. Mã dùng một lần, yêu cầu đăng nhập bằng tài khoản có email đã xác thực trùng email đăng ký; không giảm phí vận chuyển và không cộng dồn mã khác trong cùng đơn.</p>
    <p>Mã cộng đồng được ghi nhận sử dụng khi tạo đơn thành công, kể cả khi đơn bị hủy sau đó. Ngừng nhận tin không tự thu hồi mã đã được cấp.</p>
    <OwnerNote>Quy trình hỗ trợ ưu đãi khi đơn bị hủy hoặc phát sinh yêu cầu đổi trả, cùng điều kiện công bố cho những chương trình khuyến mãi khác.</OwnerNote>
  </> },
  { id: 'giao-hang', title: 'Giao hàng', body: <>
    <p>Phí vận chuyển được hiển thị trong phần tổng kết sau khi tính tổng thanh toán và trước khi xác nhận đơn. Vui lòng kiểm tra địa chỉ, số điện thoại và khoản phí này trước khi đặt hàng.</p>
    <p>Hệ thống cho phép theo dõi trạng thái xử lý đơn và hiển thị mã vận đơn khi người quản trị cập nhật. Nếu cần thay đổi địa chỉ hoặc có vấn đề giao nhận, hãy liên hệ cửa hàng kèm mã đơn; sửa địa chỉ trong sổ địa chỉ không tự sửa đơn đã tạo.</p>
    <p>Phạm vi và thời gian theo từng loại sản phẩm được cập nhật tại <Link href="/about/chinh-sach-giao-nhan">Chính sách giao nhận</Link>. Nội dung còn chờ xác nhận trên trang đó chưa phải cam kết giao hàng.</p>
    <OwnerNote>Đơn vị vận chuyển, quy định kiểm hàng, giao không thành công, phụ phí và trách nhiệm khi hàng chậm, mất hoặc hư hỏng.</OwnerNote>
  </> },
  { id: 'doi-tra-hoan-tien', title: 'Đổi trả và hoàn tiền', body: <>
    <p>Xem <Link href="/about/chinh-sach-doi-tra">Chính sách đổi trả</Link> để biết điều kiện theo từng loại sản phẩm và trạng thái xác nhận của cửa hàng. Các nội dung còn chờ chủ website bổ sung trên trang đó chưa được xác nhận.</p>
    <p>Nếu sản phẩm hoặc đơn hàng có vấn đề, hãy liên hệ cửa hàng, cung cấp mã đơn và mô tả tình trạng để được tiếp nhận. Thông tin tại đây không loại trừ các quyền của khách hàng theo quy định pháp luật áp dụng.</p>
    <OwnerNote>Thời hạn tiếp nhận; điều kiện sản phẩm, nhãn mác và chứng từ; sản phẩm được hoặc không được đổi trả; xử lý hàng lỗi/giao sai; phí gửi trả; địa chỉ nhận hàng; phương thức và thời gian hoàn tiền. Chưa có quy trình hoàn tiền trực tuyến tự động được triển khai.</OwnerNote>
  </> },
  { id: 'so-huu-tri-tue', title: 'Quyền sở hữu trí tuệ', body: <>
    <p>Tên thương hiệu, logo, hình ảnh, nội dung và thiết kế hiển thị trên website có thể thuộc SCARLET ROSE hoặc các chủ thể quyền tương ứng. Việc nội dung xuất hiện trên website không mặc nhiên cấp quyền sao chép, phân phối hoặc sử dụng cho mục đích thương mại.</p>
    <p>Vui lòng liên hệ để làm rõ quyền sử dụng nội dung. Nếu cho rằng nội dung ảnh hưởng tới quyền của mình, bạn có thể gửi phản ánh kèm đường dẫn và thông tin liên quan.</p>
    <OwnerNote>Chủ thể sở hữu hoặc được cấp phép, phạm vi quyền với hình ảnh và nội dung của bên thứ ba, và quy trình tiếp nhận phản ánh sở hữu trí tuệ. Không mặc định toàn bộ nội dung đều do cửa hàng sở hữu độc quyền.</OwnerNote>
  </> },
  { id: 'trach-nhiem-cac-ben', title: 'Trách nhiệm của các bên', body: <>
    <p>Khách hàng cần kiểm tra thông tin sản phẩm và tổng tiền, cung cấp thông tin giao nhận chính xác, bảo vệ tài khoản và liên hệ khi phát hiện sai sót. Cửa hàng cần công bố thông tin sản phẩm, điều kiện bán hàng và đầu mối hỗ trợ rõ ràng, đồng thời tiếp nhận vấn đề phát sinh trong quá trình xử lý đơn.</p>
    <p>Khi có thắc mắc hoặc tranh chấp, vui lòng liên hệ kèm mã đơn và nội dung cần giải quyết. Các mục đang chờ xác nhận không được hiểu là một cam kết đã ban hành hoặc căn cứ loại bỏ quyền theo pháp luật của khách hàng.</p>
    <OwnerNote>Quy trình và thời hạn xử lý khiếu nại, trách nhiệm đối với giao dịch và sự cố, cơ chế giải quyết tranh chấp, pháp nhân vận hành và ngày điều khoản có hiệu lực. Không bổ sung điều khoản miễn trừ trách nhiệm toàn bộ khi chưa được xác nhận.</OwnerNote>
  </> },
];

export function policySections(path: LegalPath): LegalSection[] {
  return path === '/privacy-policy' ? privacy : terms;
}

export const LEGAL_PAGES = {
  '/privacy-policy': {
    title: 'Chính sách bảo mật',
    description: 'Thông tin về dữ liệu khách hàng, đăng nhập Google, cookie và cách yêu cầu chỉnh sửa hoặc xóa dữ liệu tại SCARLET ROSE.',
  },
  '/terms-of-service': {
    title: 'Điều khoản dịch vụ',
    description: 'Thông tin sử dụng website, tài khoản, đặt hàng, thanh toán COD, giao nhận và các nội dung chính sách cần SCARLET ROSE xác nhận.',
  },
} as const;

export type LegalPath = keyof typeof LEGAL_PAGES;
export function isLegalPath(path: string): path is LegalPath {
  return Object.prototype.hasOwnProperty.call(LEGAL_PAGES, path);
}

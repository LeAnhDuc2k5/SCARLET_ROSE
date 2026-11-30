import type { Product } from "../model/product";
// Illustration fixtures, not production catalogue, stock or sales data.
export const PRODUCTS: readonly Product[] = [
  {
    id: "SR-BL-001",
    name: "Blazer The Signature",
    subtitle: "Cấu trúc tinh tế. Phong thái tự tin.",
    category: "tops",
    price: 2490000,
    badge: "MỚI",
    image: "/images/product-navy",
    material: "Vải suit dệt mịn",
    description:
      "Phom blazer thanh lịch, đường cắt gọn gàng và sắc navy trầm. Một thiết kế dễ kết hợp cho những ngày bạn muốn xuất hiện theo cách của riêng mình.",
    colors: [
      {
        id: "navy",
        name: "Navy",
        hex: "#101d34",
        image: "/images/product-navy",
        stock: { S: 8, M: 6, L: 4, XL: 2 },
      },
    ],
  },
  {
    id: "SR-SH-002",
    name: "Sơ mi lụa Soft Drape",
    subtitle: "Mềm mại trong từng chuyển động.",
    category: "tops",
    price: 1190000,
    badge: "MỚI",
    image: "/images/product-ivory",
    material: "Chất liệu lụa mềm",
    description:
      "Sắc ivory nhẹ nhàng cùng phần cổ đổ mềm mại. Phom dáng thả tự nhiên mang đến cảm giác thanh thoát cho trang phục thường ngày.",
    colors: [
      {
        id: "ivory",
        name: "Ivory",
        hex: "#e5dfd3",
        image: "/images/product-ivory",
        stock: { S: 5, M: 7, L: 0, XL: 3 },
      },
    ],
  },
  {
    id: "SR-DR-003",
    name: "Đầm midi Quiet Elegance",
    subtitle: "Vẻ đẹp đến từ sự vừa đủ.",
    category: "dresses",
    price: 1890000,
    badge: "THE EDIT",
    image: "/images/product-dress",
    material: "Vải dệt mềm có độ rủ",
    description:
      "Đường cổ điêu khắc, eo ôm vừa vặn và chân váy xòe nhẹ. Một sắc đen thanh lịch để bạn tự do thể hiện cá tính.",
    colors: [
      {
        id: "black",
        name: "Đen",
        hex: "#222222",
        image: "/images/product-dress",
        stock: { S: 4, M: 5, L: 3, XL: 1 },
      },
    ],
  },
  {
    id: "SR-TR-004",
    name: "Quần suông Modern Form",
    subtitle: "Thoải mái, chỉn chu, rất riêng.",
    category: "trousers",
    price: 1390000,
    badge: "MỚI",
    image: "/images/product-trousers",
    material: "Vải tailoring đứng phom",
    description:
      "Cạp cao và đường ly tinh tế kết hợp ống suông rộng. Tông nâu chocolate dễ phối cùng những thiết kế tối giản trong tủ đồ.",
    colors: [
      {
        id: "chocolate",
        name: "Chocolate",
        hex: "#614333",
        image: "/images/product-trousers",
        stock: { S: 6, M: 4, L: 5, XL: 0 },
      },
    ],
  },
];

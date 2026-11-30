import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "SCARLET ROSE | Vẻ đẹp của riêng bạn",
  description:
    "Khám phá những thiết kế thời trang nữ thanh lịch, hiện đại và mang dấu ấn riêng của SCARLET ROSE.",
  icons: { icon: "/brand/scarlet-rose.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}

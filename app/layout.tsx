import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Cormorant_Garamond } from 'next/font/google';
import './globals.css';
import { siteOrigin } from './lib/site';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans-vn',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif-vn',
  display: 'swap',
});

const origin = siteOrigin();

export const metadata: Metadata = {
  title: { default: 'SCARLET ROSE | Thời trang nữ', template: '%s | SCARLET ROSE' },
  description: 'Khám phá thời trang nữ, bộ sưu tập và các thiết kế của SCARLET ROSE.',
  icons: { icon: '/brand/scarlet-rose-mark.svg' },
  ...(origin ? { metadataBase: new URL(origin) } : { robots: { index: false, follow: false } }),
  openGraph: { type: 'website', locale: 'vi_VN', siteName: 'SCARLET ROSE' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${cormorant.variable}`}>
      <body>{children}</body>
    </html>
  );
}

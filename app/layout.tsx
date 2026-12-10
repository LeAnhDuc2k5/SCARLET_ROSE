import type { Metadata } from 'next';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cormorant-garamond/700-italic.css';
import './globals.css';
import { siteOrigin } from './lib/site';
import { HOME_TITLE, HOME_DESCRIPTION, SITE_NAME } from './features/seo/branding';

const origin = siteOrigin();

export const metadata: Metadata = {
  title: { default: HOME_TITLE, template: '%s | SCARLET ROSE' },
  description: HOME_DESCRIPTION,
  icons: { icon: { url: '/brand/scarlet-rose-mark.svg', type: 'image/svg+xml', sizes: 'any' } },
  ...(origin ? { metadataBase: new URL(origin) } : { robots: { index: false, follow: false } }),
  openGraph: { type: 'website', locale: 'vi_VN', siteName: SITE_NAME },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}

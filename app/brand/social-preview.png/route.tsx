import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SOCIAL_IMAGE } from '../../features/seo/branding';

// A dedicated asset route avoids overriding product-specific OG images through metadata file precedence.
export const dynamic = 'force-static';
export const runtime = 'nodejs';

export async function GET() {
  const [logo, latin, vietnamese] = await Promise.all([
    readFile(join(process.cwd(), 'public/brand/scarlet-rose-logo.svg')),
    readFile(join(process.cwd(), 'node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-400-normal.woff')),
    readFile(join(process.cwd(), 'node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-vietnamese-400-normal.woff')),
  ]);
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', padding: 38, background: '#f8f6f2', color: '#061737', fontFamily: 'BeVietnam, BeLatin' }}>
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px solid #d6cec1' }}>
        {/* The existing vector wordmark is reused without redrawing or changing the brand. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={'data:image/svg+xml;base64,' + logo.toString('base64')} width="800" height="270" alt="SCARLET ROSE" />
        <div style={{ display: 'flex', marginTop: 10, fontSize: 26, letterSpacing: 4 }}>THỜI TRANG NỮ CAO CẤP</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 23 }}>Thiết kế dành riêng cho phái đẹp</div>
        <div style={{ display: 'flex', marginTop: 8, fontSize: 22 }}>Tôn vinh nét quý phái, khẳng định đẳng cấp thượng lưu.</div>
        <div style={{ display: 'flex', marginTop: 32, fontSize: 17, letterSpacing: 5 }}>SCARLETROSE.VN</div>
      </div>
    </div>,
    { width: SOCIAL_IMAGE.width, height: SOCIAL_IMAGE.height, fonts: [
      { name: 'BeLatin', data: latin, weight: 400, style: 'normal' },
      { name: 'BeVietnam', data: vietnamese, weight: 400, style: 'normal' },
    ], headers: { 'Cache-Control': 'public, max-age=86400' } },
  );
}

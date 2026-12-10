import { expect, test } from '@playwright/test';
import { HOME_TITLE, HOME_DESCRIPTION, SOCIAL_IMAGE } from '../app/features/seo/branding';
import { adminId, sessionFor } from './support/auth-fixture';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses the isolated catalog fixture only.');
const official = 'https://fixture.example.test';
const agents = ['Googlebot/2.1', 'facebookexternalhit/1.1', 'Facebot', 'Zalo', 'ZaloPC-win32/24.8.4', 'Twitterbot/1.0'];
test.beforeEach(async ({ request }) => { await request.get('http://127.0.0.1:3101/__reset'); });

for (const agent of agents) test('homepage metadata is unique in initial HTML for ' + agent, async ({ request }) => {
  const response = await request.get('/', { headers: { 'User-Agent': agent } });
  expect(response.status()).toBe(200);
  const html = await response.text(), head = html.match(/<head[\s\S]*?<\/head>/)![0];
  expect(head.match(/<title>/g)).toHaveLength(1);expect(head).toContain('<title>' + HOME_TITLE + '</title>');
  const tags: Record<string, string> = { description: HOME_DESCRIPTION, 'og:title': HOME_TITLE, 'og:description': HOME_DESCRIPTION, 'og:url': official + '/', 'og:site_name': 'SCARLET ROSE', 'og:locale': 'vi_VN', 'og:image': official + SOCIAL_IMAGE.path, 'og:image:width': '1200', 'og:image:height': '630', 'og:image:type': 'image/png', 'twitter:card': 'summary_large_image', 'twitter:title': HOME_TITLE, 'twitter:description': HOME_DESCRIPTION, 'twitter:image': official + SOCIAL_IMAGE.path };
  for (const [name, content] of Object.entries(tags)) {
    const pattern = new RegExp('<meta (?:name|property)="' + name + '" content="([^"]*)"', 'g');
    const matches = [...head.matchAll(pattern)];expect(matches, name).toHaveLength(1);// Next.js normalizes a root og:url by omitting the trailing slash; both identify the same homepage.
    expect(name === 'og:url' ? new URL(matches[0][1]).href : matches[0][1]).toBe(content);
  }
  expect(head.match(/rel="canonical"/g)).toHaveLength(1);expect(new URL(head.match(/rel="canonical" href="([^"]*)"/)![1]).href).toBe(official + '/');
  expect(head.match(/rel="icon"/g)).toHaveLength(1);expect(head).toContain('/brand/scarlet-rose-mark.svg');
});

test('brand image is public PNG with exact dimensions and favicon remains the existing logo', async ({ request }) => {
  const response = await request.get(SOCIAL_IMAGE.path, { headers: { 'User-Agent': 'facebookexternalhit/1.1' } });
  expect(response.status()).toBe(200);expect(response.headers()['content-type']).toContain('image/png');
  const png = await response.body();expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.readUInt32BE(16)).toBe(1200);expect(png.readUInt32BE(20)).toBe(630);expect(png.length).toBeLessThan(1000000);
  expect((await request.head(SOCIAL_IMAGE.path)).status()).toBe(200);
  const icon = await request.get('/brand/scarlet-rose-mark.svg');expect(icon.status()).toBe(200);expect(icon.headers()['content-type']).toContain('image/svg+xml');
});

test('CMS copy cannot override official homepage metadata and categories have their own server metadata', async ({ request }) => {
  expect((await request.patch('http://127.0.0.1:3101/rest/v1/store_settings?id=eq.1', { headers: { Authorization: 'Bearer ' + sessionFor(adminId).access_token }, data: { about: 'Old CMS description' } })).ok()).toBe(true);
  const home = await (await request.get('/')).text();expect(home).toContain('name="description" content="' + HOME_DESCRIPTION + '"');
  const titles = [], descriptions = [];
  for (const path of ['/danh-muc/nu', '/danh-muc/nu/new', '/danh-muc/nu/sale', '/danh-muc/nu/ao']) {
    const response = await request.get(path);expect(response.status()).toBe(200);const head = (await response.text()).match(/<head[\s\S]*?<\/head>/)![0];
    const title = head.match(/<title>([^<]*)<\/title>/)![1];titles.push(title);descriptions.push(head.match(/name="description" content="([^"]*)"/)![1]);
    expect(head).toContain('property="og:title" content="' + title + '"');expect(head).toContain('name="twitter:title" content="' + title + '"');
    expect(head).toContain('rel="canonical" href="' + official + path + '"');
  }
  expect(new Set(titles).size).toBe(4);expect(new Set(descriptions).size).toBe(4);
});

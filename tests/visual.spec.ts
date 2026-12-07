import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

test.skip(!process.env.REFACTOR_FIXTURE, 'Compares only local fixture pages.');

// External images are replaced identically in both runs; CSS and actual webfonts are retained.
test('rendered layout and typography match the original across core guest routes', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/*', async route => {
    if (route.request().resourceType() === 'image' && route.request().url().startsWith('https://')) {
      await route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#eee"/></svg>' });
    } else await route.continue();
  });
  const baseline = process.env.REFACTOR_BASELINE === '1';
  const directory = join('.refactor', 'visual-baseline', info.project.name);
  test.skip(!baseline && !existsSync(directory), 'Requires a visual baseline generated from the original source.');
  if (baseline) mkdirSync(directory, { recursive: true });
  for (const [name, path] of [
    ['home', '/'], ['catalog', '/danh-muc/nu'], ['product', '/sanpham/1'],
    ['cart', '/giohang'], ['checkout', '/thanhtoan'], ['login', '/customer/login'],
    ['lookbook', '/lookbook'], ['policy', '/about/chinh-sach-doi-tra'], ['admin-gate', '/admin'],
  ]) {
    await page.goto(path);
    // Wait for hydration/auth gate to settle and the same fonts to finish loading.
    await page.waitForFunction(() => !document.body.innerText.includes('Đang tải giỏ hàng') && !document.body.innerText.includes('Đang kiểm tra phiên') && !document.body.innerText.includes('Đang xác minh quyền truy cập'));
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'nextjs-portal { display:none !important; }' });
    const layout = await page.evaluate(() => Array.from(document.querySelectorAll('header,header *,main,main *,footer,footer *'))
      .filter(element => !['SCRIPT', 'STYLE', 'LINK', 'META'].includes(element.tagName))
      .map(element => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          tag: element.tagName,
          class: element.getAttribute('class'),
          text: Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent?.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' '),
          bounds: [rect.x, rect.y, rect.width, rect.height].map(value => Math.round(value * 100) / 100),
          style: [style.color, style.backgroundColor, style.fontSize, style.fontWeight, style.lineHeight, style.display, style.borderRadius, style.padding, style.margin],
        };
      }));
    const file = join(directory, `${name}.json`);
    if (baseline) writeFileSync(file, JSON.stringify(layout, null, 2));
    else expect(layout, `${info.project.name}: ${path}`).toEqual(JSON.parse(readFileSync(file, 'utf8')));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBeTruthy();
    await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true, animations: 'disabled' });
  }
});

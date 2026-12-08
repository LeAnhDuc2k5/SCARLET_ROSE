import { test, expect, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local product fixture.');

test.beforeEach(async ({ page, request }) => {
  await request.get('http://127.0.0.1:3101/__reset');
  await page.route('https://**/*', route => route.request().resourceType() === 'image'
    ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#ece9e4"/></svg>' })
    : route.abort());
  await page.goto('/sanpham/1');
  await expect(page.getByRole('button', { name: 'Phóng to ảnh', exact: true })).toBeEnabled();
});

async function swipe(page: Page, horizontal: number, vertical = 0) {
  const photo = page.getByRole('button', { name: 'Phóng to ảnh', exact: true });
  await photo.scrollIntoViewIfNeeded();
  const box = (await photo.boundingBox())!;
  const x = box.x + box.width * (horizontal < 0 ? 0.85 : horizontal > 0 ? 0.15 : 0.5);
  const y = box.y + box.height * 0.5;
  const track = page.locator('.detail-media-track');
  const before = await track.evaluate(el => el.scrollLeft);
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 8; step++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + Math.sign(horizontal) * box.width * 0.68 * step / 8, y: y + vertical * step / 8 }] });
      await page.waitForTimeout(30);
    }
    const movedWhileTouching = (await track.evaluate(el => el.scrollLeft)) - before;
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return movedWhileTouching;
  } finally {
    await session.detach();
  }
}

async function expectSlide(page: Page, index: number) {
  await expect(page.locator('.detail-media-count')).toHaveText(`${index + 1} / 3`);
  await expect.poll(() => page.locator('.detail-media-track').evaluate((el, i) => Math.abs(el.scrollLeft - el.clientWidth * i), index)).toBeLessThan(2);
}

test('mobile gallery slides with the finger and snaps without a thumbnail list', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 1440) > 900, 'Touch gallery is used on mobile and tablet.');
  await expect(page.locator('.detail-gallery .thumbs')).toBeHidden();
  await expect(page.locator('.detail-media-nav')).toHaveCount(0);
  await expectSlide(page, 0);
  const movedWhileTouching = await swipe(page, -1);
  expect(movedWhileTouching).toBeGreaterThan(30);
  await expectSlide(page, 1);
  await expect(page.getByRole('dialog', { name: 'Ảnh sản phẩm' })).toHaveCount(0);
  await swipe(page, 1);
  await expectSlide(page, 0);
  await swipe(page, 1);
  await expectSlide(page, 0);
  await swipe(page, -1);
  await expectSlide(page, 1);
  await swipe(page, -1);
  await expectSlide(page, 2);
  await swipe(page, -1);
  await expectSlide(page, 2);
  await page.getByRole('button', { name: 'Phóng to ảnh', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Ảnh sản phẩm' })).toBeVisible();
  await page.getByRole('button', { name: 'Ảnh sau', exact: true }).click();
  await page.keyboard.press('Escape');
  await expectSlide(page, 0);
  await page.getByRole('button', { name: 'Phóng to ảnh', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'Ảnh sản phẩm' })).toBeVisible();
});

test('vertical touch scrolling leaves the current product photo unchanged', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 1440) > 900, 'Touch gallery is used on mobile and tablet.');
  await swipe(page, 0, -140);
  await expect(page.locator('.detail-media-count')).toHaveText('1 / 3');
  await expect(page.getByRole('dialog', { name: 'Ảnh sản phẩm' })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(30);
});

test('desktop gallery keeps thumbnail navigation', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 1440) <= 900, 'Desktop keeps the thumbnail gallery.');
  await expect(page.locator('.detail-gallery .thumbs')).toBeVisible();
  await page.getByRole('button', { name: 'Ảnh 2', exact: true }).click();
  await expect(page.locator('.detail-media-count')).toHaveText('2 / 3');
  await expect(page.getByRole('button', { name: 'Ảnh 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

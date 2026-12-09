import { expect, test } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses the isolated fixture; never modifies production.');

const pages = [
  { path: '/privacy-policy', title: 'Chính sách bảo mật', section: 'dang-nhap-google', heading: 'Dữ liệu khi đăng nhập bằng Google' },
  { path: '/terms-of-service', title: 'Điều khoản dịch vụ', section: 'doi-tra-hoan-tien', heading: 'Đổi trả và hoàn tiền' },
];

for (const policy of pages) {
  test(policy.path + ' is public, uses the store shell and stays within the viewport', async ({ page }, info) => {
    const response = await page.goto(policy.path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: policy.title, exact: true })).toBeVisible();
    await expect(page).toHaveTitle(policy.title + ' | SCARLET ROSE');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://fixture.example.test' + policy.path);
    await expect(page.locator('header.site-header')).toHaveCount(1);
    await expect(page.locator('footer.site-footer')).toHaveCount(1);
    for (const link of pages) await expect(page.locator('footer').getByRole('link', { name: link.title, exact: true })).toHaveAttribute('href', link.path);
    await expect(page.locator('.legal-draft-note')).toContainText('chờ chủ website xác nhận');
    await expect(page.locator('.legal-owner-note').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('legal-top.png') });

    await page.getByRole('navigation', { name: 'Mục lục', exact: true }).getByRole('link', { name: policy.heading, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(policy.path + '#' + policy.section + '$'));
    await expect(page.getByRole('heading', { name: policy.heading, exact: true })).toBeInViewport();
    const heading = await page.getByRole('heading', { name: policy.heading, exact: true }).boundingBox();
    const header = await page.locator('header.site-header').boundingBox();
    expect(heading!.y).toBeGreaterThanOrEqual(header!.y + header!.height - 1);

    await page.getByRole('navigation', { name: 'Mục lục', exact: true }).getByRole('link', { name: 'Thông tin liên hệ', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Thông tin liên hệ', exact: true })).toBeInViewport();
    await expect(page.locator('.legal-contact a')).toHaveAttribute('href', 'mailto:scarletrose3108@gmail.com');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('legal-contact.png') });
  });
}

test('footer navigation opens both legal pages and preserves the cart control', async ({ page }) => {
  await page.goto('/about');
  for (const policy of pages) {
    await page.locator('footer').getByRole('link', { name: policy.title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(policy.path + '$'));
    await expect(page.getByRole('heading', { name: policy.title, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Giỏ hàng', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Giỏ hàng', exact: true })).toBeVisible();
});

test('policy text and footer are available without JavaScript or a session', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    for (const policy of pages) {
      const response = await page.goto(baseURL + policy.path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { name: policy.title, exact: true })).toBeVisible();
      await expect(page.locator('footer').getByRole('link', { name: policy.title, exact: true })).toHaveAttribute('href', policy.path);
      await expect(page.locator('.legal-owner-note').first()).toBeVisible();
    }
    expect(await context.cookies()).toHaveLength(0);
  } finally { await context.close(); }
});

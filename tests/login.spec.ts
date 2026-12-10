import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local fixture backend.');
test.beforeEach(async ({ request }) => { await request.get('http://127.0.0.1:3101/__reset'); });

const customerId = '00000000-0000-4000-8000-000000000001';
const adminId = '00000000-0000-4000-8000-000000000099';

function sessionFor(id: string) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const payload = { sub: id, exp: expires, aud: 'authenticated', role: 'authenticated',session_id:'10000000-0000-4000-8000-'+id.slice(-12),amr:[{method:'password'}] };
  const accessToken = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.fixture`;
  return { access_token: accessToken, refresh_token: 'fixture-refresh-token', token_type: 'bearer', expires_at: expires, expires_in: 3600,
    user: { id, email: 'fixture@example.test', user_metadata: {} } };
}

async function submitLogin(page: Page) {
  await page.goto('/customer/login');
  await page.getByLabel('Email', { exact: true }).fill('fixture@example.test');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

for (const [role, id] of [['customer', customerId], ['admin', adminId]]) {
  test(`${role} login opens its permitted portal and retains access`, async ({ page }) => {
    await page.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({ json: sessionFor(id) }));
    await submitLogin(page);
    if (role === 'admin') {
      await expect(page.getByRole('status')).toContainText('Email này dành cho quản trị');
      await page.goto('/admin/login');
      await page.getByLabel('Email quản trị',{exact:true}).fill('fixture@example.test');
      await page.getByLabel('Mật khẩu',{exact:true}).fill('fixture-password');
      await page.getByRole('button',{name:'Đăng nhập quản trị',exact:true}).click();
      await expect(page).toHaveURL('http://127.0.0.1:3100/admin');
      await expect(page.getByRole('heading', {name:'Tổng quan',exact:true})).toBeVisible();
      await page.goto('/sanpham/1');
      await expect(page.getByRole('banner').getByRole('link',{name:'Tài khoản',exact:true})).toHaveAttribute('href','/customer/login');
    } else {
      await expect(page).toHaveURL('http://127.0.0.1:3100/');
      await expect(page.getByRole('heading', { name: 'NEW ARRIVAL' })).toBeVisible();
      await page.reload();
      await expect(page).toHaveURL('http://127.0.0.1:3100/');
      await page.goto('/customer/account');
      await expect(page.getByRole('heading', { name: 'TÀI KHOẢN CỦA TÔI' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Trang quản trị', exact: true })).toHaveCount(0);
    }
  });
}

test('an existing session leaves the login page even when profile loading fails', async ({ page }) => {
  await page.addInitScript(session => localStorage.setItem('sb-127-auth-token', JSON.stringify(session)), sessionFor(customerId));
  await page.route(url => ['/rest/v1/profiles', '/rest/v1/addresses'].includes(url.pathname),
    route => route.fulfill({ status: 500, json: { message: 'Fixture profile unavailable' } }));
  await page.goto('/customer/login');
  await expect(page).toHaveURL('http://127.0.0.1:3100/');
  await expect(page.getByRole('heading', { name: 'NEW ARRIVAL' })).toBeVisible();
});

test('invalid credentials stay on the login page with an error', async ({ page }) => {
  await page.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({
    status: 400, json: { code: 'invalid_credentials', message: 'Email hoặc mật khẩu không đúng.' },
  }));
  await submitLogin(page);
  await expect(page.getByRole('status')).toHaveText('Email hoặc mật khẩu không đúng.');
  await expect(page).toHaveURL(/\/customer\/login$/);
});

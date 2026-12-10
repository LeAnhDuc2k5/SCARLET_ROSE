import { expect, test } from '@playwright/test';
import { sessionFor, readSessionCookies } from './support/auth-fixture';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only local OAuth redirects; never contacts Google or the live project.');
test.beforeEach(async ({ request }) => { await request.get('http://127.0.0.1:3101/__reset'); });


for (const [pagePath, button, userId] of [
  ['/customer/login', 'Đăng nhập bằng Google', '00000000-0000-4000-8000-000000000001'],
  ['/customer/register', 'Đăng ký bằng Google', '00000000-0000-4000-8000-000000000003'],
]) {
  test(`${button} returns to the homepage with a persistent customer session`, async ({ page }, info) => {
    await page.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({json:sessionFor(userId)}));
    await page.route(url => url.pathname === '/auth/v1/authorize', async route => {
      const url = new URL(route.request().url());
      expect(url.searchParams.get('provider')).toBe('google');
      expect(url.searchParams.get('prompt')).toBe('select_account');
      expect(url.searchParams.get('redirect_to')).toBe('http://127.0.0.1:3100/customer/login');
      const callback = new URL(url.searchParams.get('redirect_to')!);
      callback.searchParams.set('code','fixture-google-code');
      expect(url.searchParams.get('code_challenge')).toBeTruthy();
      await route.fulfill({status:302,headers:{location:callback.href}});
    });
    await page.goto(pagePath);
    const google = page.getByRole('button',{name:button,exact:true});
    await expect(google).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    await page.screenshot({path:info.outputPath('google-button.png'),fullPage:true});
    await google.click();
    await expect(page).toHaveURL('http://127.0.0.1:3100/');
    await expect(page.getByRole('heading',{name:'NEW ARRIVAL'})).toBeVisible();
    const session = await readSessionCookies(page);
    expect(session.user.id).toBe(userId);
    await page.reload();
    await expect(page.getByRole('banner').getByRole('link',{name:'Tài khoản',exact:true})).toHaveAttribute('href','/customer/account');
    await page.goto('/admin');
    await expect(page).toHaveURL('http://127.0.0.1:3100/admin/login');
  });
}

test('disabled Google provider shows an inline message and keeps email login available',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/settings',route=>route.fulfill({json:{external:{google:false}}}));
  await page.goto('/customer/login');
  await page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Đăng nhập Google chưa được bật');
  await expect(page).toHaveURL(/\/customer\/login$/);
  await expect(page.getByRole('button',{name:'Đăng nhập',exact:true})).toBeEnabled();
});

test('a failed Google preflight is recoverable',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/settings',route=>route.abort());
  await page.goto('/customer/login');
  await page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Không thể kết nối Google lúc này');
  await expect(page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true})).toBeEnabled();
});

test('cancelling Google returns to a clean login URL with a readable message',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/authorize',route=>route.fulfill({status:302,headers:{location:'http://127.0.0.1:3100/customer/login#error=access_denied&error_code=access_denied&error_description=Cancelled'}}));
  await page.goto('/customer/login');
  await page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Bạn đã hủy đăng nhập bằng Google');
  await expect(page).toHaveURL('http://127.0.0.1:3100/customer/login');
  await expect(page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true})).toBeEnabled();
});

test('Google is only offered on login and registration, not password recovery',async({page})=>{
  for(const path of ['/customer/forgot','/customer/reset']){
    await page.goto(path);
    await expect(page.locator('.google-sign-in')).toHaveCount(0);
  }
});

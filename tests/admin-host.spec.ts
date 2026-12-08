import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses an isolated backend, never production auth.');
const origin = 'http://admin.localhost:3100';
const adminId = '00000000-0000-4000-8000-000000000099';
const customerId = '00000000-0000-4000-8000-000000000001';
function sessionFor(id: string) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access_token = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url') + '.'
    + Buffer.from(JSON.stringify({sub:id,exp,aud:'authenticated',role:'authenticated'})).toString('base64url') + '.fixture';
  return { access_token,refresh_token:'fixture-refresh-token',token_type:'bearer',expires_at:exp,expires_in:3600,
    user:{id,email:'fixture@example.test',user_metadata:{}} };
}
async function login(page: Page, id: string) {
  await page.route(url => url.pathname === '/auth/v1/token', route => route.fulfill({json:sessionFor(id)}));
  await page.goto(origin + '/login');
  await page.getByLabel('Email', {exact:true}).fill('fixture@example.test');
  await page.getByLabel('Mật khẩu', {exact:true}).fill('fixture-password');
  await page.getByRole('button', {name:'Đăng nhập',exact:true}).click();
}

test.beforeEach(async ({ page, request }) => {
  await request.get('http://127.0.0.1:3101/__reset');
  await page.route('https://**/*', route => route.request().resourceType() === 'image'
    ? route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>'})
    : route.abort());
});

test('main domain denies internal admin routes, including a forged forwarded host', async ({ request }) => {
  for (const host of ['scarletrose.vn','www.scarletrose.vn','unknown.test']) {
    for (const path of ['/admin','/admin/login','/%61dmin','/admin%2flogin']) {
      const response = await request.get('http://127.0.0.1:3100' + path, {headers:{host,'x-forwarded-host':'admin.scarletrose.vn'},maxRedirects:0});
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toContain('admin-shell');
    }
  }
  const root = await request.get('http://127.0.0.1:3100/', {headers:{host:'admin.scarletrose.vn'}});
  expect(root.ok()).toBeTruthy();
  expect(await root.text()).toContain('SCARLET ROSE · ADMIN');
  expect(root.headers()['cache-control']).toContain('no-store');
  expect(root.headers()['x-robots-tag']).toContain('noindex');
  expect(root.headers()['set-cookie']).toBeUndefined();
  const alias=await request.get('http://127.0.0.1:3100/admin?from=bookmark', {headers:{host:'admin.scarletrose.vn'},maxRedirects:0});
  expect(alias.status()).toBe(307);
  expect(alias.headers().location).toBe('https://admin.scarletrose.vn/?from=bookmark');
  const robots=await request.get('http://127.0.0.1:3100/robots.txt', {headers:{host:'admin.scarletrose.vn'}});
  expect(await robots.text()).toContain('Disallow: /');
});

test('admin root opens its own login and excludes storefront pages', async ({ page, request }, info) => {
  await page.goto(origin + '/');
  await expect(page).toHaveURL(origin + '/login');
  await expect(page.getByRole('heading',{name:'Đăng nhập quản trị',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Đăng nhập',exact:true})).toBeEnabled();
  await expect(page.getByRole('link',{name:'← Về cửa hàng'})).toHaveAttribute('href','http://localhost:3100/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:info.outputPath('admin-login.png'),fullPage:true});
  for(const path of ['/customer/register','/customer/account','/sanpham/1','/api/admin','/sitemap.xml']) {
    expect((await request.get(origin+path)).status()).toBe(404);
  }
});

test('admin login persists on its origin, calls Supabase directly and logs out only its session', async ({ page }) => {
  const errors: string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await login(page, adminId);
  await expect(page).toHaveURL(origin + '/');
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('scarlet-rose-admin-auth')||'null').user.id)).toBe(adminId);
  expect(await page.evaluate(()=>localStorage.getItem('sb-127-auth-token'))).toBeNull();
  await expect(page.getByRole('link',{name:'Xem cửa hàng',exact:true})).toHaveAttribute('href','http://localhost:3100/');
  await page.reload();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
  const logout=page.waitForRequest(url=>url.url().includes('/auth/v1/logout'));
  await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
  expect(new URL((await logout).url()).searchParams.get('scope')).toBe('local');
  await expect(page).toHaveURL(origin + '/login');
  expect(await page.evaluate(()=>localStorage.getItem('scarlet-rose-admin-auth'))).toBeNull();
  expect(errors).toEqual([]);
});

test('customer accounts cannot enter the admin dashboard',async({page})=>{
  await login(page,customerId);
  await expect(page.locator('.admin-login-card [role=alert]')).toHaveText('Tài khoản không có quyền quản trị.');
  await expect(page.getByRole('button',{name:'Đăng nhập',exact:true})).toBeEnabled();
  await expect(page.locator('.admin-shell')).toHaveCount(0);
  await page.goto(origin + '/');
  await expect(page).toHaveURL(origin + '/login');
});

test('a store session is not copied to the admin origin',async({page})=>{
  const session=sessionFor(adminId);
  await page.goto('http://127.0.0.1:3100/customer/login');
  await page.evaluate(session=>localStorage.setItem('sb-127-auth-token',JSON.stringify(session)),session);
  await page.goto(origin + '/');
  await expect(page).toHaveURL(origin + '/login');
  await expect(page.getByRole('button',{name:'Đăng nhập',exact:true})).toBeEnabled();
  expect(await page.evaluate(()=>localStorage.getItem('scarlet-rose-admin-auth'))).toBeNull();
});

test('Google admin callback returns to the admin origin and checks its role',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/authorize',async route=>{
    const url=new URL(route.request().url());
    expect(url.searchParams.get('redirect_to')).toBe(origin+'/login');
    const callback=new URL(url.searchParams.get('redirect_to')!);
    const session=sessionFor(adminId);
    callback.hash=new URLSearchParams({access_token:session.access_token,refresh_token:session.refresh_token,expires_in:'3600',token_type:'bearer'}).toString();
    await route.fulfill({status:302,headers:{location:callback.href}});
  });
  await page.goto(origin+'/login');
  await page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true}).click();
  await expect(page).toHaveURL(origin+'/');
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
});


test('store logout does not request global signout of other admin sessions',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/token',route=>route.fulfill({json:sessionFor(adminId)}));
  await page.goto('http://127.0.0.1:3100/customer/login');
  await page.getByLabel('Email',{exact:true}).fill('fixture@example.test');
  await page.getByLabel('Mật khẩu',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await expect(page).toHaveURL('http://127.0.0.1:3100/');
  await page.goto('http://127.0.0.1:3100/customer/account');
  await expect(page.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toBeVisible();
  const logout=page.waitForRequest(request=>request.url().includes('/auth/v1/logout'));
  await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
  expect(new URL((await logout).url()).searchParams.get('scope')).toBe('local');
  await expect(page.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toHaveCount(0);
});

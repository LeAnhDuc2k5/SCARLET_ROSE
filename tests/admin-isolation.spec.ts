import {test,expect,type Page} from '@playwright/test';
import {adminId,customerId,sessionFor,setSessionCookies,readSessionCookies,sessionChunks} from './support/auth-fixture';
import {ADMIN_COOKIE_NAME,AUTH_COOKIE_NAME} from '../app/lib/auth-cookies';
test.skip(!process.env.REFACTOR_FIXTURE,'Local synthetic Auth only.');
const admin='http://admin.localhost:3100',store='http://localhost:3100';
test.beforeEach(async({request})=>{await request.get('http://127.0.0.1:3101/__reset');});
async function login(page:Page,id=adminId){
 await page.route(url=>url.pathname==='/auth/v1/token',route=>route.fulfill({json:sessionFor(id)}));
 await page.goto(admin+'/login');await page.getByLabel('Email quản trị',{exact:true}).fill('fixture@example.test');await page.getByLabel('Mật khẩu',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Đăng nhập quản trị',exact:true}).click();
}
test('Admin entry is a dedicated password form without Google, customer links or verification UI',async({page,request},info)=>{
 const redirect=await request.get('http://127.0.0.1:3100/',{headers:{host:'admin.localhost:3100'},maxRedirects:0});expect(redirect.status()).toBe(307);expect(redirect.headers().location).toContain('/login');
 await page.goto(admin+'/');await expect(page.getByRole('heading',{name:'Chào mừng trở lại'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Đăng nhập quản trị',exact:true})).toBeEnabled();await expect(page.getByText(/Google|Đang xác minh|Đang kiểm tra phiên/)).toHaveCount(0);
 await expect(page.locator('a[href*="customer"],a[href*="scarletrose.vn"]')).toHaveCount(0);await expect(page.getByLabel('Mật khẩu',{exact:true})).toHaveAttribute('type','password');await page.getByRole('button',{name:'Hiện mật khẩu'}).click();await expect(page.getByLabel('Mật khẩu',{exact:true})).toHaveAttribute('type','text');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('admin-password-login.png'),fullPage:true});
});
test('Admin and customer sessions coexist, reload independently, and Admin logout retains customer login',async({browser,request})=>{
 const context=await browser.newContext();try{
 await setSessionCookies(context,customerId,store,'store');const customer=await context.newPage();await customer.goto(store+'/customer/account');await expect(customer.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toBeVisible();
 const management=await context.newPage();await login(management);await expect(management.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 const cookies=await context.cookies();expect(cookies.some(c=>c.name===ADMIN_COOKIE_NAME&&c.domain==='admin.localhost')).toBe(true);expect(cookies.some(c=>c.name===AUTH_COOKIE_NAME&&c.domain==='localhost')).toBe(true);
 expect((await readSessionCookies(management)).user.id).toBe(adminId);expect((await readSessionCookies(customer)).user.id).toBe(customerId);
 await customer.reload();await expect(customer.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toBeVisible();await management.reload();await expect(management.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 await management.getByRole('button',{name:'Đăng xuất',exact:true}).click();await expect(management).toHaveURL(admin+'/login');await customer.reload();await expect(customer.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toBeVisible();expect((await readSessionCookies(customer)).user.id).toBe(customerId);
 const entries=await(await request.get('http://127.0.0.1:3101/__requests')).json();expect(entries.some((e:any)=>e.path==='/auth/v1/logout'&&e.query==='?scope=local'&&e.uid===adminId)).toBe(true);
 }finally{await context.close();}
});
test('Google or shared storefront cookies cannot open Admin or start private catalog requests',async({page,request})=>{
 for(const name of [AUTH_COOKIE_NAME,ADMIN_COOKIE_NAME]){
  await page.context().clearCookies();await page.context().addCookies(sessionChunks(sessionFor(adminId,'oauth'),name).map(c=>({...c,domain:'admin.localhost',path:'/'})));
  await page.goto(admin+'/');await expect(page).toHaveURL(admin+'/login');await expect(page.getByRole('heading',{name:'Chào mừng trở lại'})).toBeVisible();
 }
 const entries=await(await request.get('http://127.0.0.1:3101/__requests')).json();expect(entries.some((e:any)=>e.path==='/rest/v1/products'&&e.uid===adminId)).toBe(false);
});
test('customer password login is refused in Admin without moving or changing its storefront account',async({page,request})=>{
 await login(page,customerId);await expect(page.locator('.admin-signin-error')).toContainText('không được cấp quyền');await expect(page).toHaveURL(admin+'/login');expect(await readSessionCookies(page)).toBeNull();
 const entries=await(await request.get('http://127.0.0.1:3101/__requests')).json();expect(entries.some((e:any)=>e.path==='/rest/v1/products'&&e.uid===customerId)).toBe(false);
});
test('old Admin OAuth callbacks are ignored and customer Google sign-in remains available',async({page,request})=>{
 await page.goto(admin+'/login?code=obsolete-google-code');await expect(page).toHaveURL(admin+'/login');await expect(page.getByRole('heading',{name:'Chào mừng trở lại'})).toBeVisible();
 const entries=await(await request.get('http://127.0.0.1:3101/__requests')).json();expect(entries.some((e:any)=>e.path==='/auth/v1/token')).toBe(false);
 await page.goto(store+'/customer/login');await expect(page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true})).toBeVisible();
});

test('Admin menu navigation keeps the verified session without extra permission checks',async({page,request})=>{
 await login(page);await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 const calls=async()=>{const entries=await(await request.get('http://127.0.0.1:3101/__requests')).json();return entries.filter((e:any)=>e.path==='/rest/v1/rpc/admin_access').length;};
 const before=await calls();
 for(const label of ['Sản phẩm','Tồn kho','Đơn hàng','Hồ sơ khách hàng','Lịch sử kho','Tổng quan']){
  await page.getByRole('navigation',{name:'Điều hướng quản trị'}).getByRole('button',{name:label,exact:true}).click();
  await expect(page.getByText(/Đang xác minh|Đang kiểm tra phiên/)).toHaveCount(0);
  await expect(page.locator('.admin-shell')).toBeVisible();
 }
 expect(await calls()).toBe(before);
});

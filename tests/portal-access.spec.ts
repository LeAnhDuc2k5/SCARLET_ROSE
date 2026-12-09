import {expect,test} from '@playwright/test';
import {adminId,customerId,sessionFor,sessionChunks,setSessionCookies,routeProductionPortals,readSessionCookies} from './support/auth-fixture';

test.skip(!process.env.REFACTOR_FIXTURE,'Uses isolated portals and synthetic accounts only.');
const store='https://scarletrose.vn',admin='https://admin.scarletrose.vn';
test.beforeEach(async({page,request})=>{
 await request.get('http://127.0.0.1:3101/__reset');
 await page.addInitScript(()=>sessionStorage.setItem('scarlet-community-dismissed-v1','1'));
 await routeProductionPortals(page);
});
// Finish in-flight local proxy responses before the browser context is disposed.
test.afterEach(async({page})=>{ await page.unrouteAll({behavior:'wait'}); });
for(const [role,id] of [['admin',adminId],['customer',customerId]]){
 test(role+' email login from storefront enters only its own portal',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/token',route=>route.fulfill({json:sessionFor(id)}));
  await page.goto(store+'/customer/login');
  await page.getByLabel('Email',{exact:true}).fill('fixture@example.test');
  await page.getByLabel('Mật khẩu',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await expect(page).toHaveURL((role==='admin'?admin:store)+'/');
  await expect(page.getByRole('heading',{name:role==='admin'?'Tổng quan':'NEW ARRIVAL',exact:true})).toBeVisible();
  const cookies=await page.context().cookies(page.url());
  expect(cookies.some(c=>c.name.startsWith('scarlet-rose-auth')&&c.domain==='.scarletrose.vn'&&c.secure&&c.sameSite==='Lax')).toBeTruthy();
  await page.reload();await expect(page).toHaveURL((role==='admin'?admin:store)+'/');
 });
 test(role+' Google callback enters its own portal without a trailing hash',async({page})=>{
  await page.route(url=>url.pathname==='/auth/v1/token',async route=>{
   expect(route.request().postDataJSON().code_verifier).toBeTruthy();
   await route.fulfill({json:sessionFor(id)});
  });
  await page.route(url=>url.pathname==='/auth/v1/authorize',async route=>{
   const url=new URL(route.request().url());expect(url.searchParams.get('code_challenge')).toBeTruthy();
   const callback=new URL(url.searchParams.get('redirect_to')!);expect(callback.origin).toBe(store);callback.searchParams.set('code','fixture-code');
   // HTTP redirects bypass subsequent Playwright routes. Use a fresh navigation so
   // the callback is served by the local portal, never the deployed website.
   await route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(callback.href)+')</script>'});
  });
  await page.goto(store+'/customer/login');
  await page.getByRole('button',{name:'Đăng nhập bằng Google',exact:true}).click();
  await expect(page).toHaveURL((role==='admin'?admin:store)+'/');
  await expect(page.getByRole('heading',{name:role==='admin'?'Tổng quan':'NEW ARRIVAL',exact:true})).toBeVisible();
 });
}

test('server blocks admin commerce access and customer management access, ignoring forwarded-host tricks',async({request})=>{
 const headers={host:'scarletrose.vn',cookie:sessionChunks(sessionFor(adminId)).map(c=>c.name+'='+c.value).join('; ')};
 for(const path of ['/','/sanpham/1','/giohang','/thanhtoan','/customer/account']){
  const response=await request.get('http://127.0.0.1:3100'+path,{headers,maxRedirects:0});
  expect(response.status()).toBe(307);expect(response.headers().location).toBe(admin+'/');expect(response.headers()['cache-control']).toContain('no-store');
 }
 const response=await request.get('http://127.0.0.1:3100/',{headers:{host:'admin.scarletrose.vn','x-forwarded-host':'scarletrose.vn',cookie:sessionChunks(sessionFor(customerId)).map(c=>c.name+'='+c.value).join('; ')},maxRedirects:0});
 expect(response.status()).toBe(307);expect(response.headers().location).toBe(store+'/');
 const oldPath=await request.get('http://127.0.0.1:3100/admin',{headers,maxRedirects:0});expect(oldPath.status()).toBe(404);
});

test('customer is sent back to the store when visiting the admin login or dashboard',async({page,context})=>{
 await setSessionCookies(context,customerId,store);
 for(const path of ['/','/login']){
  await page.goto(admin+path);await expect(page).toHaveURL(store+'/');await expect(page.locator('.admin-shell')).toHaveCount(0);
 }
 await page.goto(store+'/customer/account');await expect(page.getByRole('heading',{name:'TÀI KHOẢN CỦA TÔI'})).toBeVisible();
});

test('legacy admin session migrates once, reaches admin and never exposes the store account',async({page})=>{
 await page.addInitScript(session=>{if(location.hostname==='scarletrose.vn')localStorage.setItem('sb-127-auth-token',JSON.stringify(session));},sessionFor(adminId));
 await page.goto(store+'/#');
 await expect(page).toHaveURL(admin+'/');await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 expect((await readSessionCookies(page)).user.id).toBe(adminId);
 await page.goto(store+'/customer/account');await expect(page).toHaveURL(admin+'/');
});

test('forged cookie user fields do not grant admin access',async({request})=>{
 const forged=sessionFor(customerId);forged.user.id=adminId;forged.user.user_metadata={role:'admin'};
 const response=await request.get('http://127.0.0.1:3100/',{headers:{host:'admin.scarletrose.vn',cookie:sessionChunks(forged).map(c=>c.name+'='+c.value).join('; ')},maxRedirects:0});
 expect(response.status()).toBe(307);expect(response.headers().location).toBe(store+'/');
});

test('role lookup failure cannot fall back to a different portal',async({request})=>{
 await request.get('http://127.0.0.1:3101/__role_failure');
 const response=await request.get('http://127.0.0.1:3100/',{headers:{host:'scarletrose.vn',cookie:sessionChunks(sessionFor(adminId)).map(c=>c.name+'='+c.value).join('; ')},maxRedirects:0});
 expect(response.status()).toBe(503);expect(await response.text()).toContain('Không thể kiểm tra quyền');expect(await response.text()).not.toContain('NEW ARRIVAL');
});


test('server refreshes an expired session and carries its cookies onto the role redirect',async({request})=>{
 const expired=sessionFor(adminId);
 expired.expires_at=Math.floor(Date.now()/1000)-3600;
 expired.refresh_token='fixture-refresh-admin';
 expired.access_token=Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:adminId,exp:expired.expires_at,aud:'authenticated',role:'authenticated'})).toString('base64url')+'.fixture';
 const response=await request.get('http://127.0.0.1:3100/sanpham/1',{headers:{host:'scarletrose.vn',cookie:sessionChunks(expired).map(c=>c.name+'='+c.value).join('; ')},maxRedirects:0});
 expect(response.status()).toBe(307);expect(response.headers().location).toBe(admin+'/');
 const cookies=response.headersArray().filter(header=>header.name.toLowerCase()==='set-cookie').map(header=>header.value);
 expect(cookies.some(cookie=>cookie.startsWith('scarlet-rose-auth=')&&cookie.includes('Domain=.scarletrose.vn')&&cookie.includes('Secure'))).toBeTruthy();
 const calls=await(await request.get('http://127.0.0.1:3101/__requests')).json();
 expect(calls.some((call:{path:string;query:string})=>call.path==='/auth/v1/token'&&call.query.includes('refresh_token'))).toBeTruthy();
});

test('admin logout removes the shared identity and the store is then available as a guest',async({page,context})=>{
 await setSessionCookies(context,adminId,store);
 await page.goto(admin+'/');await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
 await expect(page).toHaveURL(admin+'/login');
 expect(await readSessionCookies(page)).toBeNull();
 await page.goto(store+'/');await expect(page).toHaveURL(store+'/');
 await expect(page.getByRole('heading',{name:'NEW ARRIVAL',exact:true})).toBeVisible();
});

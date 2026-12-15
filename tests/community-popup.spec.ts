import { setSessionCookies } from './support/auth-fixture';
import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Only uses isolated email and coupon fixtures.');
const popupName = 'Hãy tham gia cộng đồng của chúng tôi để được giảm giá 5%';
async function homePopup(page: Page) {
  await page.clock.install();
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.clock.fastForward(3000);
  await page.clock.runFor(300);
  const popup = page.getByRole('dialog', { name: popupName });
  await expect(popup).toBeVisible();
  return popup;
}
test.beforeEach(async ({ page, request }) => {
  await request.get('http://127.0.0.1:3101/__reset');
  await page.route('https://**/*', route => route.request().resourceType() === 'image'
    ? route.fulfill({ contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>' }) : route.abort());
});

test('homepage shows a responsive newsletter dialog with explicit consent and a close button',async({page},info)=>{
  const popup=await homePopup(page);
  await expect(popup.getByLabel('Email nhận tin')).toBeVisible();
  await expect(popup.getByRole('checkbox')).not.toBeChecked();
  await expect(popup.getByRole('button',{name:'Đóng lời mời cộng đồng'})).toBeFocused();
  expect(await popup.evaluate(el=>el.matches(':modal'))).toBeTruthy();
  expect(await page.evaluate(()=>document.body.style.overflow)).toBe('hidden');
  expect(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBeTruthy();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:info.outputPath('community-popup.png')});
});

test('closing persists for the session, footer reopens and Escape restores focus and scroll',async({page})=>{
  const popup=await homePopup(page);
  await popup.getByRole('button',{name:'Đóng lời mời cộng đồng'}).click();
  await expect(popup).not.toBeVisible();
  expect(await page.evaluate(()=>document.body.style.overflow)).not.toBe('hidden');
  await page.reload({waitUntil:'networkidle'});
  await page.clock.fastForward(5000);
  await expect(page.locator('.community-dialog')).not.toBeVisible();
  const reopen=page.getByRole('button',{name:'Cộng đồng · Ưu đãi 5%',exact:true});
  await reopen.click();
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup).not.toBeVisible();
  await expect(reopen).toBeFocused();
});

test('backdrop click closes the invitation',async({page})=>{
  const popup=await homePopup(page);
  await page.mouse.click(2,2);
  await expect(popup).not.toBeVisible();
});

test('registration requires valid email and consent, recovers from errors and returns a real offer',async({page,context},info)=>{
  await setSessionCookies(page.context(),'00000000-0000-4000-8000-000000000001');
  const popup=await homePopup(page);
  let calls=0;
  page.on('request',r=>{if(r.url().includes('/rpc/subscribe_community'))calls++;});
  await popup.getByLabel('Email nhận tin').fill('fixture@example.test');
  await popup.getByRole('button',{name:'Đăng ký nhận ưu đãi',exact:true}).click();
  expect(calls).toBe(0);
  await popup.getByRole('checkbox').check();
  await page.route(url=>url.pathname==='/rest/v1/rpc/subscribe_community',route=>route.fulfill({status:400,json:{message:'Đang có nhiều đăng ký. Vui lòng thử lại sau ít phút.'}}),{times:1});
  await popup.getByRole('button',{name:'Đăng ký nhận ưu đãi',exact:true}).click();
  await expect(popup.getByRole('alert')).toHaveText('Không thể đăng ký lúc này. Vui lòng thử lại.');
  expect(await page.evaluate(()=>localStorage.getItem('scarlet-community-joined-v1'))).toBeNull();
  await popup.getByRole('button',{name:'Đăng ký nhận ưu đãi',exact:true}).click();
  const success=page.getByRole('dialog',{name:'Chào mừng bạn đến với cộng đồng',exact:true});
  await expect(success).toBeVisible();
  const code=await success.locator('.community-offer strong').innerText();
  expect(code).toMatch(/^SR5-[A-F0-9]{20}$/);
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await success.getByRole('button',{name:'Sao chép mã',exact:true}).click();
  await expect(success.getByRole('button',{name:'Đã sao chép',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(code);
  await page.screenshot({path:info.outputPath('community-offer.png')});
  await success.getByRole('button',{name:'Tiếp tục khám phá',exact:true}).click();
  await page.reload({waitUntil:'networkidle'});
  await page.clock.fastForward(5000);
  await expect(page.locator('.community-dialog')).not.toBeVisible();
});

test('popup does not interrupt product, checkout, account or admin pages',async({page})=>{
  await page.clock.install();
  for(const path of ['/sanpham/1','/thanhtoan','/customer/login','/admin']){
    await page.goto(path,{waitUntil:'networkidle'});
    await page.clock.fastForward(5000);
    await expect(page.locator('.community-dialog')).not.toBeVisible();
  }
});

test('admin can see opted-in email, export it and stop newsletters',async({page,request})=>{
  await request.post('http://127.0.0.1:3101/rest/v1/rpc/subscribe_community',{headers:{Authorization:'Bearer '+Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001'})).toString('base64url')+'.fixture'},data:{p_email:'fixture@example.test',p_consent:true}});
  await page.addInitScript(()=>{
    const id='00000000-0000-4000-8000-000000000099',expires=Math.floor(Date.now()/1000)+3600;
    const token=btoa('{"alg":"HS256","typ":"JWT"}')+'.'+btoa(JSON.stringify({sub:id,exp:expires,aud:'authenticated',role:'authenticated'}))+'.fixture';
    localStorage.setItem('sb-127-auth-token',JSON.stringify({access_token:token,refresh_token:'fixture-refresh-token',token_type:'bearer',expires_at:expires,expires_in:3600,user:{id,email:'fixture@example.test',user_metadata:{}}}));
  });
  await setSessionCookies(page.context(),'00000000-0000-4000-8000-000000000099');
  await page.goto('/admin');
  await page.getByRole('button',{name:'Cộng đồng & email',exact:true}).click();
  await expect(page.getByRole('cell',{name:'fixture@example.test',exact:true})).toBeVisible();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Xuất CSV',exact:true}).click();
  expect((await download).suggestedFilename()).toBe('scarlet-rose-community.csv');
  await page.getByRole('button',{name:'Ngừng nhận tin',exact:true}).click();
  await expect(page.getByRole('cell',{name:'fixture@example.test',exact:true})).toHaveCount(0);
  await page.getByRole('checkbox',{name:'Chỉ email đang nhận tin'}).uncheck();
  await expect(page.getByRole('cell',{name:'Đã ngừng',exact:true})).toBeVisible();
});

test('anonymous requests show the same verification notice and never mark membership locally',async({page})=>{
 const popup=await homePopup(page);
 for(const email of ['fixture@example.test','unknown@example.test']){
  await popup.getByLabel('Email nhận tin').fill(email);
  await popup.getByRole('checkbox').check();
  await popup.getByRole('button',{name:'Đăng ký nhận ưu đãi',exact:true}).click();
  await expect(popup.getByRole('alert')).toHaveText('Vui lòng đăng nhập bằng tài khoản đã xác thực và dùng email của tài khoản để nhận ưu đãi.');
  await expect(popup.getByRole('link',{name:'Đăng nhập tài khoản'})).toBeVisible();
  await expect(popup.locator('.community-offer')).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem('scarlet-community-joined-v1'))).toBeNull();
 }
});
test('signed-in customer cannot request an offer for another email',async({page})=>{
 await setSessionCookies(page.context(),'00000000-0000-4000-8000-000000000001');
 const popup=await homePopup(page);
 await popup.getByLabel('Email nhận tin').fill('other@example.test');
 await popup.getByRole('checkbox').check();
 await popup.getByRole('button',{name:'Đăng ký nhận ưu đãi',exact:true}).click();
 await expect(popup.getByRole('alert')).toContainText('Vui lòng đăng nhập');
 await expect(popup.locator('.community-offer')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('scarlet-community-joined-v1'))).toBeNull();
});

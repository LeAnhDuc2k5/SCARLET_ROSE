import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses only the isolated local stock fixture.');
test.beforeEach(async ({ page, request }) => {
  await request.get('http://127.0.0.1:3101/__reset');
  await page.route('https://**/*', route => route.request().resourceType() === 'image'
    ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#eee"/></svg>' })
    : route.abort());
});
const firstColor = '#332e2c';
const customerId = '00000000-0000-4000-8000-000000000001';
const adminId = '00000000-0000-4000-8000-000000000099';
function sessionFor(id: string) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:id,exp:expires,aud:'authenticated',role:'authenticated'})).toString('base64url')}.fixture`;
  return {access_token:token,refresh_token:'fixture-refresh-token',token_type:'bearer',expires_at:expires,expires_in:3600,user:{id,email:'fixture@example.test',user_metadata:{}}};
}
async function signIn(page: Page, id: string) {
  await page.addInitScript(session => localStorage.setItem('sb-127-auth-token',JSON.stringify(session)), sessionFor(id));
}
async function setStock(request: APIRequestContext, size: string, stock: number, color=firstColor) {
  const variants = await (await request.get('http://127.0.0.1:3101/rest/v1/product_variants')).json();
  const variant = variants.find((v: {product_id:number;size:string;color:string})=>v.product_id===1&&v.size===size&&v.color===color);
  const response = await request.patch('http://127.0.0.1:3101/rest/v1/product_variants?id=eq.'+variant.id,{data:{stock}});
  expect(response.ok()).toBeTruthy();
}

test('stock saved by admin disables zero sizes for shoppers and caps cart quantity',async({page,browser},info)=>{
  await signIn(page,adminId);
  await page.goto('/admin');
  await page.locator('.admin-sidebar').getByRole('button',{name:'Tồn kho',exact:true}).click();
  await page.getByRole('combobox',{name:'Chọn sản phẩm'}).selectOption('1');
  for(const [size,stock] of [['S',2],['M',0],['L',0],['XL',0],['XXL',0]] as const){
    const input=page.getByRole('spinbutton',{name:`Tồn kho ${size} Nâu đen`,exact:true});
    await input.fill(String(stock));
    const save=input.locator('..').getByRole('button',{name:'Lưu',exact:true});
    await Promise.all([page.waitForResponse(response=>response.request().method()==='PATCH'&&response.url().includes('/product_variants')),save.click()]);
    await expect(save).toBeEnabled();
  }
  const guest=await browser.newContext({viewport:page.viewportSize()!,isMobile:info.project.name==='mobile',hasTouch:info.project.name!=='desktop'});
  try{
    await guest.route('https://**/*', route => route.request().resourceType() === 'image'
      ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="#eee"/></svg>' })
      : route.abort());
    const shopper=await guest.newPage();
    await shopper.goto('http://127.0.0.1:3100/sanpham/1');
    for(const size of ['M','L','XL','XXL'])await expect(shopper.getByRole('button',{name:size,exact:true})).toBeDisabled();
    await expect(shopper.getByRole('button',{name:'S',exact:true})).toBeEnabled();
    await shopper.getByRole('button',{name:'S',exact:true}).click();
    await expect(shopper.getByText('Còn 2 sản phẩm',{exact:true})).toBeVisible();
    await shopper.getByRole('button',{name:'Tăng số lượng',exact:true}).click();
    await expect(shopper.getByRole('button',{name:'Tăng số lượng',exact:true})).toBeDisabled();
    await shopper.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true}).click();
    await expect(shopper.getByRole('complementary',{name:'Giỏ hàng'})).toBeVisible();
    await shopper.getByRole('link',{name:'XEM GIỎ HÀNG',exact:true}).click();
    await expect(shopper.getByRole('button',{name:'Tăng số lượng',exact:true})).toBeDisabled();
    await shopper.goto('http://127.0.0.1:3100/sanpham/1');
    await shopper.getByRole('button',{name:'S',exact:true}).click();
    await shopper.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true}).click();
    await expect(shopper.getByText(/chỉ còn 2 sản phẩm/)).toBeVisible();
    await shopper.screenshot({path:info.outputPath('stock-by-size.png'),fullPage:true});
  }finally{await guest.close();}
});

test('quick add uses the stock of the selected color and clears a stale size',async({page,request})=>{
  await setStock(request,'M',0);
  await page.goto('/');
  await page.getByRole('button',{name:'Chọn size',exact:true}).first().click();
  const modal=page.getByRole('dialog',{name:'Áo Tweed Scarlet Aura',exact:true});
  await expect(modal.getByRole('button',{name:'M',exact:true})).toBeDisabled();
  await modal.getByRole('button',{name:'S',exact:true}).click();
  await modal.getByRole('button',{name:'Màu Be',exact:true}).click();
  await expect(modal.getByRole('button',{name:'S',exact:true})).not.toHaveClass('selected');
  await expect(modal.getByRole('button',{name:'M',exact:true})).toBeEnabled();
  await modal.getByRole('button',{name:'M',exact:true}).click();
  await modal.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true}).click();
  await expect(page.getByRole('complementary',{name:'Giỏ hàng'})).toBeVisible();
  await expect(page.getByText('Size: M',{exact:true})).toBeVisible();
});

test('a saved cart containing a sold-out size cannot obtain a checkout quote',async({page,request})=>{
  await setStock(request,'M',0);
  await signIn(page,customerId);
  await page.goto('/giohang');
  await expect(page.getByText('Size này đã hết hàng. Vui lòng xóa hoặc chọn size khác.')).toBeVisible();
  await expect(page.getByRole('button',{name:'Tăng số lượng',exact:true})).toBeDisabled();
  await page.goto('/thanhtoan');
  await page.getByRole('button',{name:'Tính tổng thanh toán',exact:true}).click();
  await expect(page.locator('.checkout-form').getByRole('alert')).toContainText('đã hết hàng');
  await expect(page.getByRole('button',{name:'Xác nhận đơn hàng',exact:true})).toBeDisabled();
  const entries=(await(await request.get('http://127.0.0.1:3101/__requests')).json()) as {path:string}[];
  expect(entries.filter(entry=>entry.path.endsWith('/rpc/quote_checkout')||entry.path.endsWith('/rpc/place_order_v09'))).toEqual([]);
});

test('stock disappearing after a quote blocks the order and retains the cart',async({page,request})=>{
  await signIn(page,customerId);
  await page.goto('/thanhtoan');
  await page.getByPlaceholder('Họ và tên').fill('Fixture Buyer');
  await page.getByPlaceholder('Số điện thoại').fill('0900000000');
  await page.getByPlaceholder('Số nhà, đường, phường/xã, tỉnh/thành').fill('Fixture buyer address');
  await page.getByRole('button',{name:'Tính tổng thanh toán',exact:true}).click();
  await expect(page.getByRole('button',{name:'Xác nhận đơn hàng',exact:true})).toBeEnabled();
  await setStock(request,'M',0);
  await page.getByRole('button',{name:'Xác nhận đơn hàng',exact:true}).click();
  await expect(page.locator('.checkout-form').getByRole('alert')).toContainText('Không đủ tồn kho');
  await expect(page.getByRole('button',{name:'Xác nhận đơn hàng',exact:true})).toBeDisabled();
  await expect(page).toHaveURL(/\/thanhtoan$/);
  await page.goto('/giohang');
  await expect(page.getByText('Size: M',{exact:true})).toBeVisible();
});

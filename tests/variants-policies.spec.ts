import { setSessionCookies } from './support/auth-fixture';
import { test, expect } from '@playwright/test';
import { adminId, sessionFor } from './support/auth-fixture';
test.skip(!process.env.REFACTOR_FIXTURE, 'Synthetic data only.');
const api='http://127.0.0.1:3101/rest/v1/';
const headers={Authorization:'Bearer '+sessionFor(adminId).access_token};
async function seed(request: any) {
 await request.get('http://127.0.0.1:3101/__reset');
 const variants=await (await request.get(api+'product_variants')).json();
 const rows=variants.filter((v:any)=>v.product_id===1);
 for(const v of rows) await request.patch(api+'product_variants?id=eq.'+v.id,{headers,data:{sku:'SKU-'+v.id,price:v.size==='M'?400000:null,sale_price:v.size==='M'?350000:null,images:v.size==='M'?['https://example.test/variant-m.jpg','https://example.test/variant-m-2.jpg']:null}});
 return rows;
}
function graph(html:string) { return JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)![1])['@graph']; }
test('direct SKU URL renders selected image, price, stock and ProductGroup on server',async({browser,request,baseURL})=>{
 const rows=await seed(request), v=rows.find((v:any)=>v.size==='M');
 const context=await browser.newContext({javaScriptEnabled:false});
 try { const page=await context.newPage(), response=await page.goto(baseURL+'/sanpham/1?variant=SKU-'+v.id);
 expect(response?.status()).toBe(200);const html=await response!.text(); const group=graph(html).find((n:any)=>n['@type']==='ProductGroup');
 expect(group.hasVariant).toHaveLength(rows.length);const variant=group.hasVariant.find((n:any)=>n.sku==='SKU-'+v.id);
 expect(variant).toMatchObject({size:'M',offers:{price:350000,priceCurrency:'VND',availability:'https://schema.org/InStock'}});
 await expect(page.locator('h2.detail-price')).toContainText('350.000');await expect(page.locator('.sizes .selected')).toHaveText('M');
 await expect(page.locator('.main-photo')).toHaveAttribute('src','https://example.test/variant-m.jpg');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://fixture.example.test/sanpham/1');
 } finally { await context.close(); }
});
test('select variant, cart, reload, back navigation and sold-out direct links stay consistent',async({page,request})=>{
 const rows=await seed(request), m=rows.find((v:any)=>v.size==='M'), s=rows.find((v:any)=>v.size==='S'&&v.color===m.color);
 await page.route('https://**/*',route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>'}):route.abort());
 await page.goto('/sanpham/1?variant=SKU-'+m.id);
 await expect(page.locator('.sizes .selected')).toHaveText('M');await expect(page.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true})).toBeEnabled();
 await expect(page).toHaveURL(/variant=SKU-/);await page.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true}).click();
 await expect(page.locator('.cartline strong')).toContainText('350.000');await expect(page.locator('.cartline img')).toHaveAttribute('src','https://example.test/variant-m.jpg');
 await page.locator('.drawer').getByRole('button',{name:'Đóng',exact:true}).click();
 await page.locator('.sizes').getByRole('button',{name:'S',exact:true}).click();await expect(page).toHaveURL(new RegExp('variant=SKU-'+s.id+'$'));
 await page.reload();await expect(page.locator('.sizes .selected')).toHaveText('S');
 await page.getByRole('button',{name:'Giỏ hàng',exact:true}).click();await page.locator('.cartline-info a').click();await expect(page.locator('.sizes .selected')).toHaveText('M');
 await page.locator('.sizes').getByRole('button',{name:'S',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await request.patch(api+'product_variants?id=eq.'+s.id,{headers,data:{stock:0}});
 await page.reload();await expect(page.locator('.stock-status')).toContainText('hết hàng');await expect(page.getByRole('button',{name:'THÊM VÀO GIỎ',exact:true})).toBeDisabled();
});
const shipping={confirmed:true,countries:['VN'],handling_min:1,handling_max:2,transit_min:2,transit_max:5,handling_days:['Monday','Tuesday','Wednesday','Thursday','Friday'],transit_days:['Monday','Tuesday','Wednesday','Thursday','Friday'],description:'Điều kiện giao hàng kiểm thử'};
const returns={confirmed:true,countries:['VN'],category:'finite',days:7,method:'mail',fees:'customer',description:'Điều kiện hoàn tiền kiểm thử'};
test('confirmed policies render publicly, match schema and never leak into bespoke products',async({page,request})=>{
 await seed(request);await request.patch(api+'store_settings?id=eq.1',{headers,data:{shipping_fee:30000,free_shipping_min:1000000,commerce_policies:{standard:{shipping,returns}}}});
 for(const [path,text] of [['chinh-sach-giao-nhan','Điều kiện giao hàng kiểm thử'],['chinh-sach-doi-tra','Điều kiện hoàn tiền kiểm thử']]) {
  const response=await page.goto('/about/'+path);expect(response?.status()).toBe(200);await expect(page.getByText(text,{exact:true})).toBeVisible();
  await expect(page.locator('.site-footer a[href="/about/'+path+'"]')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 const response=await request.get('/sanpham/1'), nodes=graph(await response.text()),group=nodes.find((n:any)=>n['@type']==='ProductGroup');
 expect(nodes.find((n:any)=>n['@type']==='Organization').hasShippingService['@type']).toBe('ShippingService');
 expect(group.hasVariant[0].offers.shippingDetails[0].shippingRate.value).toBe(30000);expect(group.hasVariant[0].offers.hasMerchantReturnPolicy.merchantReturnDays).toBe(7);
 await request.patch(api+'products?id=eq.1',{headers,data:{made_to_order:true}});
 const bespoke=graph(await (await request.get('/sanpham/1')).text());expect(bespoke.find((n:any)=>n['@type']==='Organization').hasShippingService).toBeUndefined();
 expect(bespoke.find((n:any)=>n['@type']==='ProductGroup').hasVariant[0].offers.shippingDetails).toBeUndefined();
});

test('Admin saves SKU/price/images without resetting stock and publishes confirmed policies',async({page,request},info)=>{
 const rows=await seed(request), v=rows[0];
 await page.addInitScript(session=>localStorage.setItem('sb-127-auth-token',JSON.stringify(session)),sessionFor(adminId));
 await page.route('https://**/*',route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>'}):route.abort());
 await setSessionCookies(page.context(),'00000000-0000-4000-8000-000000000099');
  await page.goto('/admin');await expect(page.getByRole('heading',{name:'Tổng quan',exact:true})).toBeVisible();
 await page.locator('.admin-sidebar').getByRole('button',{name:'Tồn kho',exact:true}).click();await page.getByRole('combobox',{name:'Chọn sản phẩm'}).selectOption('1');
 const editor=page.locator('.variant-editor').first();await editor.locator('summary').click();
 await editor.getByLabel('SKU duy nhất').fill('ADMIN-UNIQUE');await editor.getByLabel('Giá gốc riêng (VNĐ)',{exact:true}).fill('450000');await editor.getByLabel('Giá khuyến mãi riêng (VNĐ)',{exact:true}).fill('390000');
 await editor.getByLabel('Ảnh riêng',{exact:false}).fill('https://example.test/admin-variant.jpg\nhttps://example.test/admin-variant-back.jpg');await editor.getByRole('button',{name:'Lưu chi tiết biến thể'}).click();
 await expect(page.getByText('Đã lưu thay đổi.',{exact:true})).toBeVisible();
 const saved=(await (await request.get(api+'product_variants')).json()).find((row:any)=>row.id===v.id);expect(saved).toMatchObject({sku:'ADMIN-UNIQUE',price:450000,sale_price:390000,stock:v.stock,images:['https://example.test/admin-variant.jpg','https://example.test/admin-variant-back.jpg']});
 await page.locator('.admin-sidebar').getByRole('button',{name:'Vận chuyển & ưu đãi',exact:true}).click();
 const profile=page.locator('fieldset').filter({has:page.locator('legend').getByText('Sản phẩm thông thường',{exact:true})}).first();
 const returnForm=profile.locator('details').nth(1);await returnForm.getByLabel('Mã quốc gia ISO').fill('VN');await returnForm.getByLabel('Thời hạn').selectOption('not_permitted');
 await returnForm.getByLabel('Điều kiện hàng').fill('Chính sách đổi trả kiểm thử Admin');await returnForm.getByLabel('Xác nhận chính sách thực tế và công bố').check();
 await page.getByRole('button',{name:'Lưu chính sách',exact:true}).click();await expect(page.getByText('Đã lưu chính sách.',{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('admin-policies.png'),fullPage:true});
 const response=await request.get('/about/chinh-sach-doi-tra');expect(await response.text()).toContain('Chính sách đổi trả kiểm thử Admin');
});

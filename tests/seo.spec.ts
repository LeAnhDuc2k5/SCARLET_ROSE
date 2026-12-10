import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminId, sessionFor } from './support/auth-fixture';

test.skip(!process.env.REFACTOR_FIXTURE, 'Local synthetic catalog only; never writes production data.');
const api='http://127.0.0.1:3101/rest/v1/';
const headers={Authorization:'Bearer '+sessionFor(adminId).access_token};
const official='https://fixture.example.test';

test.beforeEach(async({request})=>{await request.get('http://127.0.0.1:3101/__reset');});
function graph(html:string){
 const match=html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
 expect(match,'server HTML must contain JSON-LD').not.toBeNull();
 return JSON.parse(match![1])['@graph'] as Record<string,any>[];
}
async function product(request:APIRequestContext,id=1){
 const response=await request.get('/sanpham/'+id+'?utm_source=test');expect(response.status()).toBe(200);
 const html=await response.text();return {html,node:graph(html).find(node=>node['@type']==='Product')!};
}
async function patch(request:APIRequestContext,value:Record<string,unknown>,id=1){
 expect((await request.patch(api+'products?id=eq.'+id,{headers,data:value})).ok()).toBe(true);
}

test('product schema, metadata and visible details are present without JavaScript',async({browser,baseURL,request})=>{
 await patch(request,{name:'Áo lụa SEO',description:'Mô tả lấy từ catalog',sku:'SR-SEO-01'});
 const context=await browser.newContext({javaScriptEnabled:false});
 try{
  const page=await context.newPage();const response=await page.goto(baseURL+'/sanpham/1?utm_source=test');
  expect(response?.status()).toBe(200);const html=await response!.text();const nodes=graph(html);
  const item=nodes.find(node=>node['@type']==='Product')!;
  expect(item).toMatchObject({name:'Áo lụa SEO',description:'Mô tả lấy từ catalog',sku:'SR-SEO-01',url:official+'/sanpham/1',brand:{name:'SCARLET ROSE'}});
  expect(item.offers.priceCurrency).toBe('VND');expect(item.offers.availability).toBe('https://schema.org/InStock');
  expect(nodes.filter(node=>node['@type']==='Product')).toHaveLength(1);
  expect(nodes.some(node=>node['@type']==='BreadcrumbList')).toBe(true);
  expect(nodes.some(node=>node['@type']==='Organization')).toBe(true);
  expect(nodes.some(node=>node['@type']==='WebSite')).toBe(true);
  expect(nodes.some(node=>node['@type']==='ProductGroup')).toBe(false);
  await expect(page.getByRole('heading',{name:'Áo lụa SEO',exact:true})).toBeVisible();
  await expect(page).toHaveTitle('Áo lụa SEO | SCARLET ROSE');
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href',official+'/sanpham/1');
  await expect(page.locator('head meta[property="og:url"]')).toHaveAttribute('content',official+'/sanpham/1');
  await expect(page.locator('head meta[name="twitter:card"]')).toHaveAttribute('content','summary_large_image');
  await expect(page.locator('head meta[property="og:image"]').first()).toHaveAttribute('content',item.image[0]);
  expect(JSON.stringify(item)).not.toMatch(/aggregateRating|reviewCount|gtin|shippingDetails|hasMerchantReturnPolicy/);
 }finally{await context.close();}
});

test('metadata and page rendering share one catalog and CMS read per request',async({request})=>{
 await product(request);
 const calls=await(await request.get('http://127.0.0.1:3101/__requests')).json();
 expect(calls.filter((call:{path:string})=>call.path==='/rest/v1/products')).toHaveLength(1);
 expect(calls.filter((call:{path:string})=>call.path==='/rest/v1/store_settings')).toHaveLength(1);
});

test('effective sale windows and admin edits update schema on the next request',async({request})=>{
 const now=Date.now(),past=new Date(now-86400000).toISOString(),future=new Date(now+86400000).toISOString();
 await patch(request,{price:500000,sale_price:350000,sale_starts_at:future,sale_ends_at:null});
 expect((await product(request)).node.offers.price).toBe(500000);
 await patch(request,{sale_starts_at:past,sale_ends_at:future,description:'Nội dung vừa cập nhật',images:['https://images.example.test/new.jpg']});
 let item=(await product(request)).node;
 expect(item.offers.price).toBe(350000);expect(item.offers.priceSpecification.price).toBe(500000);
 expect(item.description).toBe('Nội dung vừa cập nhật');expect(item.image).toEqual(['https://images.example.test/new.jpg']);
 await patch(request,{sale_ends_at:past});item=(await product(request)).node;
 expect(item.offers.price).toBe(500000);expect(item.offers.priceSpecification).toBeUndefined();
});

test('stock zero and restored stock change availability without inventing quantity',async({request})=>{
 const variants=await(await request.get(api+'product_variants')).json();
 for(const variant of variants.filter((row:{product_id:number})=>row.product_id===1))
  expect((await request.patch(api+'product_variants?id=eq.'+variant.id,{headers,data:{stock:0}})).ok()).toBe(true);
 expect((await product(request)).node.offers.availability).toBe('https://schema.org/OutOfStock');
 const variant=variants.find((row:{product_id:number})=>row.product_id===1);
 await request.patch(api+'product_variants?id=eq.'+variant.id,{headers,data:{stock:2}});
 expect((await product(request)).node.offers.availability).toBe('https://schema.org/InStock');
});

test('malicious catalog text cannot close the JSON-LD script or execute JavaScript',async({page,request})=>{
 const payload='</script><script>globalThis.__seo_attack=1</script><!--';
 await patch(request,{name:payload,description:payload});
 const {html,node}=await product(request);expect(node.name).toBe(payload);
 expect(html).not.toContain('<script>globalThis.__seo_attack=1</script>');
 await page.route('https://**/*',route=>route.abort());
 await page.goto('/sanpham/1');
 await expect(page.getByRole('heading',{name:payload,exact:true})).toBeVisible();
 expect(await page.evaluate(()=>('__seo_attack' in globalThis))).toBe(false);
 expect(await page.locator('script[type="application/ld+json"]').count()).toBe(1);
});

test('sitemap follows additions, hidden products and deletion; removed products return 404',async({request})=>{
 const create=await request.post(api+'rpc/save_admin_product',{headers,data:{p_id:null,p_sizes:['M'],p_product:{name:'New SEO item',description:'New real fixture data',sku:'NEW-SEO-01',price:500000,sale_price:null,category:'Nữ',active:true,images:['https://images.example.test/new.jpg'],colors:['#332e2c']}}});
 expect(create.ok()).toBe(true);const id=await create.json();
 let sitemap=await(await request.get('/sitemap.xml')).text();expect(sitemap).toContain(official+'/sanpham/'+id);
 expect((await product(request,id)).node.offers.availability).toBe('https://schema.org/OutOfStock');
 await patch(request,{active:false},id);sitemap=await(await request.get('/sitemap.xml')).text();
 expect(sitemap).not.toContain(official+'/sanpham/'+id+'</loc>');expect((await request.get('/sanpham/'+id)).status()).toBe(404);
 await patch(request,{active:true},id);expect((await(await request.get('/sitemap.xml')).text())).toContain(official+'/sanpham/'+id);
 expect((await request.delete(api+'products?id=eq.'+id,{headers})).ok()).toBe(true);
 expect((await(await request.get('/sitemap.xml')).text())).not.toContain(official+'/sanpham/'+id+'</loc>');
 const missing=await request.get('/sanpham/'+id);expect(missing.status()).toBe(404);expect(await missing.text()).not.toContain('id="scarlet-rose-structured-data"');
});

test('private pages remain noindex and have no public product or organization graph',async({request})=>{
 for(const path of ['/giohang','/thanhtoan','/customer/login','/customer/account','/timkiem']){
  const response=await request.get(path);expect(response.status()).toBe(200);
  const html=await response.text();expect(html).toContain('noindex');expect(html).not.toContain('id="scarlet-rose-structured-data"');
 }
 const sitemap=await(await request.get('/sitemap.xml')).text();
 expect(sitemap).not.toMatch(/<loc>[^<]*(?:customer|admin|giohang|thanhtoan|timkiem)/);
 expect((await request.get('/admin',{headers:{host:'scarletrose.vn'},maxRedirects:0})).status()).toBe(404);
});

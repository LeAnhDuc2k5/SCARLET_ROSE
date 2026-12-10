const test=require('node:test');
const assert=require('node:assert/strict');
const {productSchema,pageSchema,publicMetadata,serializeJsonLd,sitemapPaths,productAvailability}=require('../../app/features/seo/seo.ts');
const cms={categories:[{slug:'ao',name:'Áo',active:true}],content:[],settings:{id:1,brand:'SCARLET ROSE',logo_url:'',hotline:'',about:''}};
const origin='https://scarletrose.vn';
const product={id:41,name:'Áo lụa',description:'Mô tả thật',sku:'SR41',price:350000,original_price:500000,category:'Nữ',subcategory_slug:'ao',images:['/images/ao.jpg'],colors:['#ff0000'],color_names:{'#ff0000':'Đỏ ruby'},variants:[{size:'M',color:'#ff0000',stock:2},{size:'S',color:'#ff0000',stock:0}]};

test('product markup uses the public price, real SKU, images, options and stock',()=>{
 const schema=productSchema(product,cms,origin);
 assert.equal(schema.name,product.name);assert.equal(schema.sku,product.sku);assert.equal(schema.description,product.description);
 assert.deepEqual(schema.image,[origin+'/images/ao.jpg']);assert.equal(schema.brand.name,'SCARLET ROSE');assert.equal(schema.color,'Đỏ ruby');assert.deepEqual(schema.size,['M','S']);
 assert.equal(schema.offers.price,350000);assert.equal(schema.offers.priceCurrency,'VND');assert.equal(schema.offers.availability,'https://schema.org/InStock');
 assert.equal(schema.offers.priceSpecification.price,500000);assert.equal(schema.offers.priceSpecification.priceType,'https://schema.org/StrikethroughPrice');
 for(const missing of ['review','aggregateRating','gtin','mpn','shippingDetails','hasMerchantReturnPolicy','priceValidUntil'])assert.equal(JSON.stringify(schema).includes('"'+missing+'"'),false);
 const regular=productSchema({...product,price:500000},cms,origin);assert.equal(regular.offers.priceSpecification,undefined);
});

test('availability never invents stock and excludes combinations not offered by the UI',()=>{
 assert.equal(productAvailability({...product,variants:undefined}),undefined);
 assert.equal(productAvailability({...product,variants:[]}), 'https://schema.org/OutOfStock');
 assert.equal(productAvailability({...product,variants:[{size:'M',color:'#ff0000',stock:0}]}),'https://schema.org/OutOfStock');
 assert.equal(productAvailability({...product,variants:[{size:'M',color:'#ff0000',stock:'5'}]}),undefined);
 assert.equal(productAvailability({...product,variants:[{size:'M',color:'#ffffff',stock:50}]}),'https://schema.org/OutOfStock');
 assert.equal(productAvailability({...product,variants:[{size:'NOT-A-SIZE',color:'#ff0000',stock:50}]}),'https://schema.org/OutOfStock');
});

test('invalid required merchant data is omitted instead of fabricated',()=>{
 for(const changes of [{name:''},{price:0},{price:-1},{price:NaN},{price:1.5},{images:[]},{images:['javascript:alert(1)']},{images:['https://user:password@example.test/a.jpg']}])assert.equal(productSchema({...product,...changes},cms,origin),undefined);
 const schema=productSchema({...product,description:'',sku:'BAD SKU',colors:['#123456'],variants:[]},cms,origin);
 assert.equal(schema.description,undefined);assert.equal(schema.sku,undefined);assert.equal(schema.color,'#123456');assert.equal(schema.size,undefined);
});

test('JSON-LD script injection is escaped while the original text survives JSON parsing',()=>{
 const payload='</script><script>alert("xss")</script><!--&>\u2028\u2029';
 const graph=pageSchema('/sanpham/41',[{...product,name:payload,description:payload}],cms,origin);
 const json=serializeJsonLd(graph);
 assert.equal(json.includes('<'),false);assert.equal(json.includes('>'),false);assert.equal(json.includes('&'),false);
 assert.equal(json.includes('\u2028'),false);assert.equal(json.includes('\u2029'),false);
 assert.equal(JSON.parse(json)['@graph'].find(node=>node['@type']==='Product').name,payload);
});

test('canonical, social metadata and breadcrumb identifiers share the same official URLs',()=>{
 const metadata=publicMetadata('/sanpham/41',[product],cms,origin);
 assert.equal(metadata.alternates.canonical,origin+'/sanpham/41');assert.equal(metadata.openGraph.url,metadata.alternates.canonical);assert.equal(metadata.twitter.card,'summary_large_image');
 assert.equal(metadata.openGraph.images[0].url,origin+'/images/ao.jpg');assert.equal(metadata.twitter.images[0].url,origin+'/images/ao.jpg');
 const graph=pageSchema('/sanpham/41',[product],cms,origin)['@graph'];
 assert.deepEqual(graph.find(node=>node['@type']==='BreadcrumbList').itemListElement.map(item=>item.position),[1,2,3,4]);
 assert.ok(graph.some(node=>node['@type']==='Organization'));assert.ok(graph.some(node=>node['@type']==='WebSite'));
 assert.equal(graph.some(node=>node['@type']==='ProductGroup'),false);
 assert.equal(publicMetadata('/sanpham/41',[product],cms).robots.index,false);
});

test('private and nonexistent routes have no ecommerce markup and stay out of the sitemap',()=>{
 for(const path of ['/customer/login','/giohang','/thanhtoan','/admin','/sanpham/404','/missing']){
  assert.equal(pageSchema(path,[product],cms,origin),undefined);
  assert.equal(publicMetadata(path,[product],cms,origin).robots.index,false);
 }
 const paths=sitemapPaths([product],cms);assert.ok(paths.includes('/sanpham/41'));assert.ok(paths.includes('/privacy-policy'));
 assert.ok(paths.includes('/lookbook/beyond-effortless'));assert.equal(paths.some(path=>path.includes('customer')||path.includes('admin')),false);
 assert.equal(sitemapPaths([],cms).includes('/sanpham/41'),false);
 assert.equal(new Set(paths).size,paths.length);
});

const {HOME_TITLE,HOME_DESCRIPTION,SOCIAL_IMAGE}=require('../../app/features/seo/branding.ts');
test('official homepage copy overrides CMS banners/about and stays synchronized across cards',()=>{
 const changed={...cms,settings:{...cms.settings,about:'Outdated description'},content:[{kind:'banner',image_url:'https://example.test/unrelated-banner.webp'}]};
 const data=publicMetadata('/',[product],changed,origin);
 assert.equal(data.title.absolute,HOME_TITLE);assert.equal(data.description,HOME_DESCRIPTION);
 for(const card of [data.openGraph,data.twitter]){assert.equal(card.title,HOME_TITLE);assert.equal(card.description,HOME_DESCRIPTION);assert.equal(card.images.length,1);assert.equal(card.images[0].url,origin+SOCIAL_IMAGE.path);}
 assert.equal(new URL(data.openGraph.url).href,origin+'/');assert.equal(data.alternates.canonical,origin+'/');assert.equal(data.openGraph.locale,'vi_VN');assert.equal(data.openGraph.siteName,'SCARLET ROSE');
 assert.deepEqual([data.openGraph.images[0].width,data.openGraph.images[0].height],[1200,630]);assert.equal(data.openGraph.images[0].type,'image/png');
});
test('categories have distinct copy and products use only their real primary image for social cards',()=>{
 const names=['/danh-muc/nu','/danh-muc/nu/new','/danh-muc/nu/sale','/danh-muc/nu/ao'];
 const entries=names.map(path=>publicMetadata(path,[product],cms,origin));
 assert.equal(new Set(entries.map(x=>x.description)).size,names.length);
 entries.forEach((x,i)=>{assert.equal(x.alternates.canonical,origin+names[i]);assert.equal(x.openGraph.url,origin+names[i]);assert.equal(x.openGraph.title,x.title+' | SCARLET ROSE');assert.equal(x.twitter.title,x.openGraph.title);});
 const data=publicMetadata('/sanpham/41',[{...product,images:['/images/a.jpg','/images/b.jpg']}],cms,origin);
 assert.equal(data.description,product.description);assert.equal(data.openGraph.title,'Áo lụa | SCARLET ROSE');assert.equal(data.openGraph.images.length,1);assert.equal(data.openGraph.images[0].url,origin+'/images/a.jpg');assert.equal(data.twitter.images.length,1);assert.equal(data.openGraph.images[0].width,undefined);
 const fallback=publicMetadata('/sanpham/41',[{...product,images:[]}],cms,origin);assert.equal(fallback.openGraph.images[0].url,origin+SOCIAL_IMAGE.path);
});

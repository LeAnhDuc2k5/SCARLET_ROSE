import { expect, test, type Page } from '@playwright/test';

test.skip(!process.env.REFACTOR_FIXTURE, 'Uses the isolated local shop fixture.');
const christmas='/banners/scarlet-christmas.webp';
test.beforeEach(async({page,request})=>{
  await request.get('http://127.0.0.1:3101/__reset');
  await page.addInitScript(()=>sessionStorage.setItem('scarlet-community-dismissed-v1','1'));
  await page.route('https://**/*',route=>route.request().resourceType()==='image'
    ?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>'}):route.abort());
});
async function expectSlide(page:Page,index:number){
  await expect(page.locator('.hero-link.is-active img')).toHaveAttribute('src',[
    '/banners/scarlet-luxury-fashion.webp','/banners/scarlet-bespoke-exclusive.webp',christmas,
  ][index]);
  await expect.poll(()=>page.locator('.hero-track').evaluate((el,i)=>Math.abs(el.scrollLeft-el.clientWidth*i),index)).toBeLessThan(2);
}
async function swipe(page:Page,direction:number,vertical=0){
  const track=page.locator('.hero-track');await track.scrollIntoViewIfNeeded();
  const box=(await track.boundingBox())!;
  const x=box.x+box.width*(direction<0?.85:direction>0?.15:.5),y=box.y+box.height*.5;
  const before=await track.evaluate(el=>el.scrollLeft);
  const cdp=await page.context().newCDPSession(page);
  try{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let step=1;step<=8;step++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+direction*box.width*.68*step/8,y:y+vertical*step/8}]});
      await page.waitForTimeout(30);
    }
    const distance=await track.evaluate(el=>el.scrollLeft)-before;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    return distance;
  }finally{await cdp.detach();}
}

test('three main banners include Christmas and preserve the lower Christmas promo without navigation buttons',async({page},info)=>{
  await page.goto('/',{waitUntil:'networkidle'});
  await expect(page.locator('.hero-link')).toHaveCount(3);
  await expect(page.locator('.hero button')).toHaveCount(0);
  await expect(page.locator('.hero .dots')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/Sản phẩm trước|Sản phẩm sau/})).toHaveCount(0);
  await expect(page.locator('.hero img[src="'+christmas+'"]')).toHaveCount(1);
  await expect(page.locator('.promo-wrap img')).toHaveAttribute('src',christmas);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('.hero').screenshot({path:info.outputPath('hero-three-banners.png')});
});

test('auto advances every six seconds, wraps through Christmas and pauses only while hovered',async({page})=>{
  await page.clock.install();
  await page.goto('/',{waitUntil:'networkidle'});
  await page.locator('.hero').hover();
  await page.clock.pauseAt(new Date(Date.now()+60000));
  await page.mouse.move(0,0);
  await page.clock.fastForward(5999);await expectSlide(page,0);
  await page.clock.fastForward(1);await page.clock.runFor(650);await expectSlide(page,1);
  await page.clock.fastForward(5350);await page.clock.runFor(650);await expectSlide(page,2);
  await page.clock.fastForward(5350);await page.clock.runFor(650);await expectSlide(page,0);
  await page.locator('.hero').hover();
  await page.clock.fastForward(18000);await page.clock.runFor(100);await expectSlide(page,0);
  await page.mouse.move(0,0);
  await page.clock.fastForward(5999);await expectSlide(page,0);
  await page.clock.fastForward(1);await page.clock.runFor(650);await expectSlide(page,1);
});

test('touch swipes follow the finger, reach Christmas and do not open links or browser history',async({page})=>{
  test.skip((page.viewportSize()?.width||1440)>900,'Touch surfaces only.');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/',{waitUntil:'networkidle'});
  expect(await swipe(page,-1)).toBeGreaterThan(30);await expectSlide(page,1);
  await swipe(page,-1);await expectSlide(page,2);
  await swipe(page,-1);await expectSlide(page,2);
  await swipe(page,1);await expectSlide(page,1);
  await swipe(page,1);await expectSlide(page,0);
  await swipe(page,1);await expectSlide(page,0);
  await expect(page).toHaveURL('http://127.0.0.1:3100/');
  await expect(page.locator('.promo-wrap img')).toHaveAttribute('src',christmas);
});

test('vertical swipes scroll the page without switching banners',async({page})=>{
  test.skip((page.viewportSize()?.width||1440)>900,'Touch surfaces only.');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/',{waitUntil:'networkidle'});
  await swipe(page,0,-140);await expectSlide(page,0);
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(30);
});

test('desktop mouse drag moves banners and suppresses navigation; a normal click still opens the catalog',async({page})=>{
  test.skip((page.viewportSize()?.width||1440)<=900,'Desktop mouse interaction.');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/',{waitUntil:'networkidle'});
  const track=page.locator('.hero-track'),box=(await track.boundingBox())!;
  await page.mouse.move(box.x+box.width*.8,box.y+box.height*.5);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.2,box.y+box.height*.5,{steps:10});
  expect(await track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(30);
  await page.mouse.up();await expectSlide(page,1);
  await expect(page).toHaveURL('http://127.0.0.1:3100/');
  await page.locator('.hero-link.is-active').click();
  await expect(page).toHaveURL(/\/danh-muc\/nu$/);
});

test('keyboard navigation remains available without on-screen arrow buttons',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/',{waitUntil:'networkidle'});
  const track=page.locator('.hero-track');await track.focus();
  await page.keyboard.press('ArrowRight');await expectSlide(page,1);
  await expect(track).toBeFocused();
  await page.keyboard.press('ArrowLeft');await expectSlide(page,0);
  await page.keyboard.press('Tab');
  await expect(page.locator('.hero-link.is-active')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/danh-muc\/nu$/);
});


test('touch autoplay resumes six seconds after a swipe without a sticky hover or focus pause',async({page})=>{
  test.skip((page.viewportSize()?.width||1440)>900,'Touch surfaces only.');
  await page.clock.install();
  await page.goto('/',{waitUntil:'networkidle'});
  await page.locator('.hero').hover();
  await page.clock.pauseAt(new Date(Date.now()+60000));
  await page.mouse.move(0,0);
  await swipe(page,-1);await expectSlide(page,1);
  await page.clock.fastForward(5999);await expectSlide(page,1);
  await page.clock.fastForward(1);await page.clock.runFor(650);await expectSlide(page,2);
});

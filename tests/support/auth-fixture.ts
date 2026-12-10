import type { BrowserContext, Page } from '@playwright/test';
import { createChunks, stringToBase64URL } from '@supabase/ssr';
import { AUTH_COOKIE_NAME, authCookieOptions } from '../../app/lib/auth-cookies';
export const adminId='00000000-0000-4000-8000-000000000099';
export const customerId='00000000-0000-4000-8000-000000000001';
export function sessionFor(id:string,method='password'){
 const exp=Math.floor(Date.now()/1000)+3600;
 return {access_token:Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,exp,aud:'authenticated',role:'authenticated',session_id:'10000000-0000-4000-8000-'+id.slice(-12),amr:[{method}]} )).toString('base64url')+'.fixture',refresh_token:'fixture-refresh-token',token_type:'bearer',expires_at:exp,expires_in:3600,user:{id,email:'fixture@example.test',user_metadata:{}}};
}
export function sessionChunks(session:ReturnType<typeof sessionFor>,name=AUTH_COOKIE_NAME){return createChunks(name,'base64-'+stringToBase64URL(JSON.stringify(session)));}
export async function setSessionCookies(context:BrowserContext,id:string,origin='http://127.0.0.1:3100',portal?:'admin'|'store'){
 const url=new URL(origin), options=authCookieOptions(url.hostname,portal==='store'?'':portal==='admin'||id===adminId?'/admin':url.pathname);
 await context.clearCookies();
 await context.addCookies(sessionChunks(sessionFor(id),options.name).map(cookie=>({...cookie,domain:options.domain||url.hostname,path:'/',secure:Boolean(options.secure),sameSite:'Lax' as const,expires:Math.floor(Date.now()/1000)+3600})));
}
export async function readSessionCookies(page:Page){
 const location=new URL(page.url()),name=authCookieOptions(location.hostname,location.pathname).name!;
 const cookies=(await page.context().cookies(page.url())).filter(c=>c.name===name||c.name.startsWith(name+'.')).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 const text=cookies.map(c=>c.value).join('');
 return text?JSON.parse(text.startsWith('base64-')?Buffer.from(text.slice(7),'base64url').toString('utf8'):text):null;
}
// Serve production origins through the local fixture app. No request reaches the real website.
export async function routeProductionPortals(page:Page){
 await page.route('http://127.0.0.1:3101/**',async route=>{
  const request=route.request();
  const response=await page.request.fetch(request.url(),{method:request.method(),headers:await request.allHeaders(),data:request.postDataBuffer()||undefined,maxRedirects:0});
  const headers={...response.headers(),'access-control-allow-private-network':'true'};delete (headers as Record<string,string>)['content-encoding'];delete (headers as Record<string,string>)['content-length'];
  await route.fulfill({status:response.status(),headers,body:await response.body()});
 });
 await page.route(/^https:\/\/(?:admin\.|www\.)?scarletrose\.vn\//,async route=>{
  const request=route.request(),url=new URL(request.url());
  const headers=await request.allHeaders();headers.host=url.host;headers['x-forwarded-proto']='https';
  const response=await page.request.fetch('http://127.0.0.1:3100'+url.pathname+url.search,{method:request.method(),headers,data:request.postDataBuffer()||undefined,maxRedirects:0});
  // Playwright does not re-route the next URL in an HTTP redirect chain. Start
  // a new browser navigation so redirects remain inside this local fixture.
  if(response.status()>=300&&response.status()<400&&response.headers().location){
   const target=new URL(response.headers().location,url);
   if(!/^https:\/\/(?:admin\.|www\.)?scarletrose\.vn\//.test(target.href))throw Error('Unexpected portal redirect '+target.origin);
   await route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(target.href)+')</script>'});
   return;
  }
  const responseHeaders={...response.headers()};delete responseHeaders['content-encoding'];delete responseHeaders['content-length'];
  await route.fulfill({status:response.status(),headers:responseHeaders,body:await response.body()});
 });
}

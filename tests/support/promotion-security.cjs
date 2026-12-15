// Synthetic identities only. Client-side JWT settings model the trusted PostgREST boundary.
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto');
module.exports=async function security(db,pg){
const owner='00000000-0000-4000-8000-000000000101',other='00000000-0000-4000-8000-000000000102',unverified='00000000-0000-4000-8000-000000000103',admin='00000000-0000-4000-8000-000000000099',session='10000000-0000-4000-8000-000000000099';
const run=async(sql,params=[])=>db.query(sql,params);
const role=async(name,id='',amr='oauth')=>{await run('reset role');await run("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id,JSON.stringify({sub:id,session_id:session,amr:[{method:amr}]})]);await run('set role '+name)};
const signup=async(email,consent=true)=>(await run('select public.subscribe_community($1,$2) offer',[email,consent])).rows[0].offer;
const generic={status:'verification_required'};
await run("insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values($1,'member@example.test',now(),'{}'),($2,'other@example.test',now(),'{}'),($3,'unverified@example.test',null,'{}'),($4,'admin@example.test',now(),'{\"admin_auth_mode\":\"password_only\"}')",[owner,other,unverified,admin]);
await run("insert into auth.sessions(id,user_id) values($1,$2)",[session,admin]);
await run("insert into public.user_roles values($1,'customer'),($2,'customer'),($3,'customer'),($4,'admin')",[owner,other,unverified,admin]);
await role('anon');const legacy=await signup('member@example.test');
assert.match(legacy.code,/^SR5-[A-F0-9]{20}$/);
await role('postgres');
await run("update public.community_subscribers set subscribed=false,consented_at='2020-01-01' where email='member@example.test'");
const before=(await run('select row_to_json(s) row from public.community_subscribers s')).rows[0].row;
await run(require('./promotion-migrations.cjs').read('security'));
assert.deepEqual((await run('select row_to_json(s) row from public.community_subscribers s')).rows[0].row,before);
console.log('PASS migration preserves pre-upgrade subscriber and coupon records');
await role('anon');
for(const email of ['member@example.test','unknown@example.test','invalid',null]){assert.deepEqual(await signup(email),generic);assert.deepEqual(await signup(email,false),generic)}
await assert.rejects(run("select community_private.subscribe('member@example.test',true)"),/permission denied/);
console.log('PASS SEC-01 anonymous disclosure denied; SEC-04 identical public responses');
await role('authenticated',other);
assert.deepEqual(await signup('member@example.test'),generic);assert.deepEqual(await signup('unknown@example.test'),generic);
assert.deepEqual((await run("select community_private.subscribe('member@example.test',true) offer")).rows[0].offer,generic);
await role('authenticated',unverified);assert.deepEqual(await signup('unverified@example.test'),generic);
await role('postgres');
assert.equal((await run('select count(*)::int n from public.community_subscribers')).rows[0].n,1);
assert.deepEqual((await run('select row_to_json(s) row from public.community_subscribers s')).rows[0].row,before);
console.log('PASS SEC-02/03/08 cross-user, client email tampering, direct helper and unverified identity denied without writes');
await role('authenticated',owner);
assert.deepEqual(await signup('  Member@Example.test ',false),legacy);
await role('postgres');
assert.deepEqual((await run('select row_to_json(s) row from public.community_subscribers s')).rows[0].row,before);
await role('authenticated',other);assert.deepEqual(await signup('other@example.test',false),{status:'consent_required'});
await role('postgres');assert.equal((await run('select count(*)::int n from public.community_subscribers')).rows[0].n,1);
await role('authenticated',other);const owned=await signup('other@example.test');assert.match(owned.code,/^SR5-/);
await role('authenticated',owner);assert.equal((await signup('member@example.test',true)).code,legacy.code);
await role('postgres');assert.equal((await run("select subscribed from public.community_subscribers where email='member@example.test'")).rows[0].subscribed,true);
console.log('PASS ownership separated from consent; explicit opt-in only, legacy opt-out retrieval does not re-subscribe');
await role('anon');await assert.rejects(run('select * from public.coupons'),/permission denied/);await assert.rejects(run('select * from public.community_subscribers'),/permission denied/);
await role('authenticated',other);assert.equal((await run('select * from public.coupons')).rows.length,0);assert.equal((await run('select * from public.community_subscribers')).rows.length,0);
assert.equal((await run('select public.admin_access() allowed')).rows[0].allowed,false);
for(const sql of ["select public.save_store_policies('{}')","select public.save_variant_details(1,'[]')","select public.save_admin_product('{}')","select public.set_order_status(gen_random_uuid(),'confirmed')","select public.update_cod_order(gen_random_uuid(),'x',false)"]){await assert.rejects(run(sql),/quản trị|quyền|password/)}
await role('authenticated',admin,'oauth');assert.equal((await run('select * from public.community_subscribers')).rows.length,0);
await role('authenticated',admin,'password');assert.equal((await run('select * from public.community_subscribers')).rows.length,2);
await assert.rejects(run("update public.community_subscribers set email='forged@example.test'"),/permission denied/);
console.log('PASS SEC-06/07 Admin RPC/RLS remain protected; private lists denied; password Admin access preserved');
await role('postgres');
await run("insert into public.products(id,name,price,category,images,colors,sale_price) values(1,'Synthetic dress',200000,'Nữ',array['https://example.test/a.jpg','https://example.test/b.jpg'],array['#000000'],180000)");
await run("insert into public.product_variants(product_id,size,color,stock) values(1,'M','#000000',50),(1,'S','#000000',0)");
await run("update public.store_settings set shipping_fee=30000,free_shipping_min=1000000 where id=1");
await run("insert into public.coupons(code,kind,amount,active) values('REGULAR10','percent',10,true),('FIXED50000','fixed',50000,true)");
const lines=JSON.stringify([{id:1,size:'M',color:'#000000',qty:2}]);
const quote=async(code='',l=lines)=>(await run('select public.quote_checkout($1::jsonb,$2) quote',[l,code])).rows[0].quote;
const place=async(code,total,request=randomUUID(),l=lines)=>(await run('select public.place_order_v09($1::uuid,$2,$3,$4,$5,$6::jsonb,$7,$8::bigint) id',[request,'Synthetic Recipient','0900000000','Synthetic address only','',l,code,total])).rows[0].id;
await role('authenticated',other);await assert.rejects(quote(legacy.code),/đúng email/);
await role('authenticated',owner);
assert.deepEqual(await quote(),{subtotal:360000,discount:0,shipping_fee:30000,total:390000});
assert.deepEqual(await quote('REGULAR10'),{subtotal:360000,discount:36000,shipping_fee:30000,total:354000});
assert.equal((await quote('FIXED50000')).total,340000);
assert.deepEqual(await quote(legacy.code),{subtotal:360000,discount:18000,shipping_fee:30000,total:372000});
await assert.rejects(place(legacy.code,1),/Tổng tiền/);
await assert.rejects(quote('',JSON.stringify([{id:1,size:'S',color:'#000000',qty:1}])),/tồn|hàng|size|kho/i);
const request=randomUUID(),id=await place(legacy.code,372000,request);
assert.equal(await place(legacy.code,372000,request),id);
await assert.rejects(place(legacy.code,372000),/đã được sử dụng/);
assert.equal((await signup('member@example.test',false)).used,true);
await role('postgres');
const order=(await run('select * from public.orders where id=$1',[id])).rows[0];
assert.equal(Number(order.discount),18000);assert.equal(Number(order.total),372000);assert.equal(order.payment_method,'cod');assert.equal(order.payment_status,'unpaid');
assert.equal((await run('select stock from public.product_variants where size=$1',['M'])).rows[0].stock,48);
assert.equal((await run('select count(*)::int n from public.orders')).rows[0].n,1);
assert.equal(Number((await run('select unit_price from public.order_items where order_id=$1',[id])).rows[0].unit_price),180000);
console.log('PASS SEC-05/10/11 legacy coupon 5%, sale/regular/fixed coupons, shipping, stock, amount tampering, COD snapshot and request idempotency');
const f=(await run("select pg_get_functiondef('community_private.subscribe(text,boolean)'::regprocedure) body")).rows[0].body;
assert.doesNotMatch(f,/raise (notice|log|info)|p_email.*raise/i);
assert.equal((await run("select has_function_privilege('anon','community_private.subscribe(text,boolean)','execute') ok")).rows[0].ok,false);
assert.equal((await run("select has_function_privilege('anon','community_private.validate_coupon(text)','execute') ok")).rows[0].ok,false);
console.log('PASS SEC-12 schema/test data synthetic; sensitive values not emitted in errors/log statements');
// Existing issuance cap remains fixed, not Promotion V2 quotas. Anonymous calls cannot consume it.
await run("update public.community_subscribers set created_at=now()-interval '2 minutes'");
for(let i=0;i<30;i++){const id=randomUUID(),email='rate-'+i+'@example.test';await run('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,email]);await role('authenticated',id);await signup(email);await role('postgres')}
const capped=randomUUID();await run("insert into auth.users(id,email,email_confirmed_at) values($1,'rate-over@example.test',now())",[capped]);await role('authenticated',capped);
await assert.rejects(signup('rate-over@example.test'),/nhiều đăng ký/);
await role('anon');assert.deepEqual(await signup('rate-over@example.test'),generic);
await role('postgres');
console.log('PASS existing 30/min issuance throttle and generic anonymous result preserved');

// Match all 13 Phase 0 audit scenarios against the complete rebuilt app schema.
const audit=[];
await role('authenticated',other);
let q=await quote('REGULAR10',JSON.stringify([{id:1,size:'M',color:'#000000',qty:2,price:1,discount:999999}]));
assert.equal(q.total,354000);audit.push('01 client price/discount ignored; sale plus regular coupon unchanged');
await role('postgres');await run("update public.coupons set amount=999999,max_discount=null where code='FIXED50000'");
await role('authenticated',other);q=await quote('FIXED50000');assert.equal(q.discount,360000);assert.equal(q.total,30000);
await role('postgres');await run("update public.coupons set max_discount=10000 where code='FIXED50000'");
await role('authenticated',other);assert.equal((await quote('FIXED50000')).discount,10000);audit.push('02 fixed clamp and max discount; shipping payable');
for(const condition of ["min_subtotal=9999999","min_subtotal=0,active=false","active=true,ends_at=now()-interval '1 day'","ends_at=null,starts_at=now()+interval '1 day'"]){
 await role('postgres');await run("update public.coupons set "+condition+" where code='REGULAR10'");await role('authenticated',other);await assert.rejects(quote('REGULAR10'));
}await role('postgres');await run("update public.coupons set starts_at=null where code='REGULAR10'");audit.push('03 minimum, inactive, expired and future coupon denied');
await role('authenticated',other);await assert.rejects(quote('',JSON.stringify([{id:1,size:'M',color:'#000000',qty:2},{id:1,size:'M',color:'#000000',qty:-1}])));audit.push('04 negative duplicate quantity rejected');
await assert.rejects(place('',1),/Tổng tiền/);audit.push('05 forged expected total rejected');
const request2=randomUUID(),regularOrder=await place('REGULAR10',354000,request2);assert.equal(await place('REGULAR10',354000,request2),regularOrder);await place('REGULAR10',354000);audit.push('06 retry idempotency; ordinary coupon reusable (unchanged)');
await role('postgres');await run("update public.store_settings set free_shipping_min=360000 where id=1");
await role('authenticated',other);assert.equal((await quote('REGULAR10')).shipping_fee,0);
await role('postgres');await run("update public.store_settings set free_shipping_min=1000000 where id=1");audit.push('07 free shipping threshold remains before coupon');
await role('anon');assert.deepEqual(await signup('member@example.test'),generic);audit.push('08 FIXED anonymous repeat subscription code disclosure');
await role('authenticated',other);await assert.rejects(quote(legacy.code),/đúng email/);await assert.rejects(place(legacy.code,372000),/đúng email/);audit.push('09 other account rejected by quote and order trigger');
await role('authenticated',owner);await assert.rejects(place(legacy.code,372000),/đã được sử dụng/);audit.push('10 personal coupon cannot redeem twice');
await role('authenticated',admin,'password');await run("select public.set_order_status($1,'cancelled')",[id]);
await role('authenticated',owner);await assert.rejects(quote(legacy.code),/đã được sử dụng/);audit.push('11 KNOWN GAP cancellation does not restore personal coupon; unchanged pending business decision');
await role('postgres');await run("update public.community_subscribers set subscribed=false where email='member@example.test'");
await role('anon');assert.deepEqual(await signup('member@example.test'),generic);
await role('postgres');assert.equal((await run("select subscribed from public.community_subscribers where email='member@example.test'")).rows[0].subscribed,false);audit.push('12 FIXED anonymous resubscribe/used-state disclosure and marketing mutation');
await run("update public.product_variants set price=0,sale_price=null where size='M'");
await role('authenticated',other);assert.equal((await quote()).subtotal,0);
await role('postgres');await run("update public.product_variants set price=null where size='M'");audit.push('13 KNOWN GAP zero variant price remains accepted; unchanged pending business decision');
fs.writeFileSync('.verification/promotion-v2/phase1a-local-audit.json',JSON.stringify({engine:'PostgreSQL 17.12, complete app migrations + local SQL candidates',cases:audit},null,2));
console.log('PASS 13 local audit scenarios; 08/12 fixed; 11/13 retain documented Phase 0 business gaps');
// Actual independent connections, not Promise calls on a single PGlite connection.
const clients=[pg.getPgClient('postgres','127.0.0.1'),pg.getPgClient('postgres','127.0.0.1')];
try{
 for(const c of clients){await c.connect();await c.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);await c.query('set role authenticated')}
 const args=[randomUUID(),'Synthetic Recipient','0900000000','Synthetic address only','',lines,owned.code,372000];
 const calls=clients.map((c,i)=>c.query('select public.place_order_v09($1::uuid,$2,$3,$4,$5,$6::jsonb,$7,$8::bigint)',[i?randomUUID():args[0],...args.slice(1)]));
 const results=await Promise.allSettled(calls);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.filter(r=>r.status==='rejected'&&/đã được sử dụng/.test(r.reason.message)).length,1);
 await role('postgres');assert.equal((await run('select count(*)::int n from public.orders where coupon_code=$1',[owned.code])).rows[0].n,1);
 console.log('PASS multi-session PostgreSQL personal voucher race: exactly one redemption');
}finally{await Promise.all(clients.map(c=>c.end()))}

};

// Native PostgreSQL only; no .env, external database URL, real identities or production calls.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),assert=require('node:assert/strict'),{randomUUID,randomBytes,createHash}=require('node:crypto');
(async()=>{
 const {default:Postgres}=await import('embedded-postgres');
 const out='.verification/promotion-v2/phase1c';fs.mkdirSync(out,{recursive:true});
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))})});
 const pg=new Postgres({databaseDir:path.resolve(out+'/pg-'+Date.now()),port,password:randomBytes(32).toString('hex'),persistent:true,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}});
 const connections=[];let db;const cases=[];const admin='00000000-0000-4000-8000-000000000099',adminSession='10000000-0000-4000-8000-000000000099';
 const uid=n=>'00000000-0000-4000-8000-'+String(100+n).padStart(12,'0');
 try{
  await pg.initialise();await pg.start();
  async function connect(database='postgres'){const c=pg.getPgClient(database,'127.0.0.1');await c.connect();await c.query("set statement_timeout='12s';set lock_timeout='10s';set timezone='UTC'");connections.push(c);return c}
  db=await connect();const a=await connect(),b=await connect();
  const run=(sql,p=[])=>db.query(sql,p);
  async function as(c,user,role='postgres',method='password'){
   await c.query('reset role');
   await c.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false),set_config('request.method','POST',false)",[user||'',JSON.stringify({sub:user,session_id:adminSession,amr:[{method}]})]);
   if(role!=='postgres')await c.query('set role '+role);
  }
  const allFiles=fs.readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')).sort(),migration=allFiles.find(n=>n.endsWith('_promotion_v2_phase1c_ledger.sql'));
  // Preserve all 30 historical Phase 1C assertions; real current-schema pricing has its own native suite.
  const files=allFiles.filter(n=>n<=migration);
  assert.ok(migration);assert.equal(files.length,19);
  await run(fs.readFileSync('tests/support/promotion-platform.sql','utf8'));
  for(const f of files.filter(f=>f<migration))await run(fs.readFileSync('supabase/migrations/'+f,'utf8'));
  for(let n=1;n<=40;n++)await run("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now());",[uid(n),'u'+n+'@example.test']);
  await run("insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values($1,'admin@example.test',now(),'{\"admin_auth_mode\":\"password_only\"}');",[admin]);
  await run("insert into auth.sessions(id,user_id) values($1,$2)",[adminSession,admin]);
  await run("insert into public.user_roles values($1,'admin')",[admin]);
  await run("insert into public.products(id,name,price,category,images,colors,active) overriding system value values(9001,'Synthetic ledger fixture',100000,'Nữ',array['https://example.test/a.jpg','https://example.test/b.jpg'],array['#000000'],true)");
  await run("insert into public.product_variants(id,product_id,size,color,stock) overriding system value values(9001,9001,'M','#000000',10000),(9002,9001,'S','#000000',0)");
  await run("update public.store_settings set shipping_fee=30000,free_shipping_min=1000000 where id=1");
  await run("insert into public.coupons(code,kind,amount,active,rules_version,lifecycle,allow_sale_items) values('LEGACY10','percent',10,true,1,'published',true),('LEGACYFIX','fixed',50000,true,1,'published',true)");
  const lines=[{id:9001,size:'M',color:'#000000',qty:1}];
  const realPlace=async(c,request=randomUUID(),coupon='',total=130000,recipient='Synthetic Recipient')=>(await c.query('select public.place_order_v09($1,$2,$3,$4,$5,$6::jsonb,$7,$8::bigint)',[request,recipient,'0900000000','Synthetic local address','',JSON.stringify(lines),coupon,total])).rows[0].place_order_v09;
  const quote=async(c,code='')=>(await c.query('select public.quote_checkout($1::jsonb,$2) q',[JSON.stringify(lines),code])).rows[0].q;
  await as(db,uid(38));const historicKey=randomUUID(),historic=await realPlace(db,historicKey);
  const before=(await run("select jsonb_agg(to_jsonb(o) order by id) rows from public.orders o")).rows[0].rows;
  await run(fs.readFileSync('supabase/migrations/'+migration,'utf8'));
  const check=async(name,fn)=>{await fn();cases.push({case:name,status:'PASS'});console.log('PASS '+name)};
  // Production-equivalent schema: both gates must hold before any fixture modification.
  await check('LEDGER-29',async()=>{
   await assert.rejects(run("insert into public.coupons(code,kind,amount,active,lifecycle) values('GATE','fixed',10000,true,'published')"),/coupon_v2_activation_pending/);
   await run("insert into public.coupons(code,kind,amount,active) values('GATEDRAFT','fixed',10000,true)");
   await as(db,uid(1),'authenticated');await assert.rejects(quote(db,'GATEDRAFT'),/Mã giảm giá không hợp lệ/);
   await assert.rejects(realPlace(db,randomUUID(),'GATEDRAFT',0),/Mã giảm giá không hợp lệ/);
   await as(db,uid(1));
  });
  await check('LEDGER-28',async()=>{
   assert.deepEqual((await run("select jsonb_agg(to_jsonb(o) order by id) rows from public.orders o")).rows[0].rows,before);
   assert.equal((await run('select count(*)::int n from store_private.coupon_redemptions')).rows[0].n,0);
   await as(db,uid(38));assert.equal(await realPlace(db,historicKey),historic);
   assert.equal((await run("select provenance from store_private.order_request_claims where order_id=$1",[historic])).rows[0].provenance,'verified_historical_retry');
   await pg.createDatabase('clean_ledger');const fresh=await connect('clean_ledger');
   await fresh.query(fs.readFileSync('tests/support/promotion-platform.sql','utf8'));for(const f of files)await fresh.query(fs.readFileSync('supabase/migrations/'+f,'utf8'));
   assert.equal((await fresh.query('select count(*)::int n from store_private.coupon_redemptions')).rows[0].n,0);
   await assert.rejects(fresh.query("insert into public.coupons(code,kind,amount,lifecycle) values('BLOCKED','fixed',10000,'published')"),/coupon_v2_activation_pending/);
  });
  // This separate local fixture database alone permits published fixture rows. No production bypass.
  await run(fs.readFileSync('tests/support/redemption-fixture.sql','utf8'));
  async function coupon(code,extra={}){
   await as(db,admin,'authenticated');const row={code,kind:'fixed',amount:10000,active:true,lifecycle:'published',allow_sale_items:true,...extra},keys=Object.keys(row);
   await run('insert into public.coupons('+keys.join(',')+') values('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',Object.values(row));await as(db,uid(1));
  }
  const make=async(c,code,key=randomUUID(),fixture='ten',failure='')=>(await c.query('select test_support.create_order($1,$2,$3,$4) id',[code,key,fixture,failure])).rows[0].id;
  const row=async(order)=>(await run('select * from store_private.coupon_redemptions where order_id=$1',[order])).rows[0];
  const amount=async(code)=>(await run("select count(*)::int n,coalesce(sum(discount_amount),0)::text spent from store_private.coupon_redemptions where coupon_code=$1 and state in ('RESERVED','CONFIRMED')",[code])).rows[0];
  async function status(order,next){await as(db,admin,'authenticated');await run('select public.set_order_status($1,$2)',[order,next]);await as(db,uid(1))}
  async function waitForLock(c){const pid=c.processID;const deadline=Date.now()+2500;while(Date.now()<deadline){const r=await run("select wait_event_type from pg_stat_activity where pid=$1",[pid]);if(r.rows[0]?.wait_event_type==='Lock')return;await new Promise(resolve=>setTimeout(resolve,20))}throw Error('Expected real overlapping PostgreSQL lock wait')}
  async function race(userA,userB,workA,workB){
   await as(a,userA);await as(b,userB);await a.query('begin');
   let pending;try{const first=await workA(a);pending=workB(b).then(value=>({ok:true,value}),error=>({ok:false,error}));await waitForLock(b);await a.query('commit');return {first,second:await pending}}
   catch(e){await a.query('rollback');if(pending)await pending;throw e}
  }
  let reserved,confirmed,released,firstOrder;
  await check('LEDGER-01',async()=>{await coupon('RESERVE',{total_usage_limit:5});await as(db,uid(1));reserved=await make(db,'RESERVE');assert.equal((await row(reserved)).state,'RESERVED');assert.equal((await amount('RESERVE')).n,1)});
  await check('LEDGER-02',async()=>{await coupon('LAST',{total_usage_limit:1});await as(db,uid(2));await make(db,'LAST');await as(db,uid(3));await assert.rejects(make(db,'LAST'),/QUOTA_NOT_AVAILABLE/);assert.equal((await amount('LAST')).n,1)});
  await check('LEDGER-03',async()=>{await coupon('PERUSER',{per_customer_usage_limit:1});await as(db,uid(4));await make(db,'PERUSER');await assert.rejects(make(db,'PERUSER'),/QUOTA_NOT_AVAILABLE/)});
  await check('LEDGER-04',async()=>{await coupon('BUDGET',{budget_limit:15000});await as(db,uid(5));await make(db,'BUDGET');await as(db,uid(6));await assert.rejects(make(db,'BUDGET'),/BUDGET_NOT_AVAILABLE/);assert.equal((await amount('BUDGET')).spent,'10000')});
  await check('LEDGER-05',async()=>{await coupon('RACEQUOTA',{total_usage_limit:1});const r=await race(uid(7),uid(8),c=>make(c,'RACEQUOTA'),c=>make(c,'RACEQUOTA'));assert.equal(r.second.ok,false);assert.match(r.second.error.message,/QUOTA_NOT_AVAILABLE/);assert.equal((await amount('RACEQUOTA')).n,1)});
  await check('LEDGER-06',async()=>{await coupon('RACEBUDGET',{budget_limit:15000});const r=await race(uid(9),uid(10),c=>make(c,'RACEBUDGET'),c=>make(c,'RACEBUDGET'));assert.equal(r.second.ok,false);assert.match(r.second.error.message,/BUDGET_NOT_AVAILABLE/);assert.equal((await amount('RACEBUDGET')).spent,'10000')});
  await check('LEDGER-07',async()=>{await coupon('RACEUSER',{per_customer_usage_limit:1});const r=await race(uid(11),uid(11),c=>make(c,'RACEUSER'),c=>make(c,'RACEUSER'));assert.equal(r.second.ok,false);assert.match(r.second.error.message,/QUOTA_NOT_AVAILABLE/)});
  await check('LEDGER-08',async()=>{await coupon('FIRSTA',{first_order_only:true});await coupon('FIRSTB',{first_order_only:true});const r=await race(uid(12),uid(12),c=>make(c,'FIRSTA'),c=>make(c,'FIRSTB'));assert.equal(r.second.ok,false);assert.match(r.second.error.message,/FIRST_ORDER_ONLY/);firstOrder=r.first});
  await check('LEDGER-09',async()=>{
   await coupon('FIRSTPLAIN',{first_order_only:true});
   const r=await race(uid(13),uid(13),c=>realPlace(c),c=>make(c,'FIRSTPLAIN'));assert.equal(r.second.ok,false);assert.match(r.second.error.message,/FIRST_ORDER_ONLY/);
   const reverse=await race(uid(14),uid(14),c=>make(c,'FIRSTPLAIN'),c=>realPlace(c));assert.equal(reverse.second.ok,true);assert.equal((await amount('FIRSTPLAIN')).n,1);
  });
  await check('LEDGER-10',async()=>{
   await coupon('RETRY');await as(db,uid(15));const key=randomUUID(),id=await make(db,'RETRY',key);assert.equal(await make(db,'RETRY',key),id);
   const same=await race(uid(16),uid(16),c=>make(c,'RETRY',key),c=>make(c,'RETRY',key));assert.equal(same.second.ok,true);assert.equal(same.first,same.second.value);
  });
  await check('LEDGER-11',async()=>{
   await as(db,uid(17));const key=randomUUID();const oid=await realPlace(db,key);assert.equal(await realPlace(db,key),oid);
   await assert.rejects(realPlace(db,key,'',130000,'Different recipient'),/IDEMPOTENCY_PAYLOAD_MISMATCH/);
   await as(db,uid(18));const token=randomUUID();await make(db,'RETRY',token);await assert.rejects(make(db,'RETRY',token,'twenty'),/IDEMPOTENCY_PAYLOAD_MISMATCH/);
  });
  await check('LEDGER-12',async()=>{await status(reserved,'confirmed');confirmed=await row(reserved);assert.equal(confirmed.state,'CONFIRMED');assert.ok(confirmed.confirmed_at);assert.equal((await amount('RESERVE')).n,1)});
  await check('LEDGER-13',async()=>{await run("select store_private.ledger_transition($1,'CONFIRM')",[reserved]);assert.deepEqual(await row(reserved),confirmed);await run("select store_private.ledger_transition($1,'CONFIRM')",[reserved]);assert.deepEqual(await row(reserved),confirmed)});
  await check('LEDGER-14',async()=>{await coupon('RELEASE',{total_usage_limit:1,budget_limit:10000});await as(db,uid(19));released=await make(db,'RELEASE');const stock=(await run('select stock from public.product_variants where id=9001')).rows[0].stock;await status(released,'cancelled');assert.equal((await row(released)).state,'RELEASED');assert.equal((await amount('RELEASE')).n,0);assert.equal((await run('select stock from public.product_variants where id=9001')).rows[0].stock,stock+1)});
  await check('LEDGER-15',async()=>{const before=await row(released);await run("select store_private.ledger_transition($1,'RELEASE')",[released]);await run("select store_private.ledger_transition($1,'RELEASE')",[released]);assert.deepEqual(await row(released),before)});
  await check('LEDGER-16',async()=>{await status(reserved,'cancelled');const r=await row(reserved);assert.equal(r.state,'RELEASED');assert.ok(r.confirmed_at);assert.ok(r.released_at);assert.equal((await amount('RESERVE')).spent,'0')});
  await check('LEDGER-17',async()=>{await coupon('DELIVERED');await as(db,uid(20));const oid=await make(db,'DELIVERED');for(const s of ['confirmed','packing','shipping','completed'])await status(oid,s);const ledgerBeforeCOD=await row(oid);await as(db,admin,'authenticated');await run('select public.update_cod_order($1,$2,$3)',[oid,'SYNTHETIC-COD',true]);await as(db,uid(1));assert.equal((await run('select payment_status from public.orders where id=$1',[oid])).rows[0].payment_status,'paid');assert.deepEqual(await row(oid),ledgerBeforeCOD);await assert.rejects(run("select store_private.ledger_transition($1,'RELEASE')",[oid]),/RELEASE_NOT_ALLOWED/);await assert.rejects(status(oid,'cancelled'),/Trạng thái không hợp lệ/);await as(db,uid(20));await assert.rejects(make(db,'FIRSTA'),/FIRST_ORDER_ONLY/);await as(db,uid(1));assert.equal((await row(oid)).state,'CONFIRMED')});
  await check('LEDGER-18',async()=>{await coupon('ROLLBACK');await as(a,uid(21));await a.query('begin');const oid=await make(a,'ROLLBACK');await a.query('rollback');assert.equal((await amount('ROLLBACK')).n,0);assert.equal((await run('select count(*)::int n from public.orders where id=$1',[oid])).rows[0].n,0)});
  await check('LEDGER-19',async()=>{await coupon('FAILURE');await as(db,uid(22));const stock=(await run('select stock from public.product_variants where id=9001')).rows[0].stock;for(const failure of ['stock','order_item'])await assert.rejects(make(db,'FAILURE',randomUUID(),'ten',failure),failure==='stock'?/product_variants_stock_check/:/foreign key/);assert.equal((await amount('FAILURE')).n,0);assert.equal((await run('select stock from public.product_variants where id=9001')).rows[0].stock,stock)});
  await check('LEDGER-20',async()=>{
   await coupon('DISABLE');await as(db,uid(23));assert.equal((await run("select public.validate_voucher_rules('DISABLE',$1::jsonb) r",[JSON.stringify(lines)])).rows[0].r.code,'ELIGIBLE');
   await as(db,admin,'authenticated');await run("update public.coupons set active=false where code='DISABLE'");await as(db,uid(23));await assert.rejects(make(db,'DISABLE'),/PROMOTION_NOT_AVAILABLE/);
   await as(db,admin,'authenticated');await run("update public.coupons set active=true,ends_at=now()-interval '1 minute' where code='DISABLE'");await as(db,uid(23));await assert.rejects(make(db,'DISABLE'),/PROMOTION_NOT_AVAILABLE/);
   await as(db,admin,'authenticated');await run("update public.coupons set ends_at=null where code='DISABLE'");await as(db,uid(23));const oid=await make(db,'DISABLE');await as(db,admin,'authenticated');await run("update public.coupons set active=false where code='DISABLE'");await status(oid,'confirmed');await status(oid,'cancelled');assert.equal((await row(oid)).state,'RELEASED');
  });
  await check('LEDGER-21',async()=>{await coupon('SNAPSHOT');await as(db,uid(24));const oid=await make(db,'SNAPSHOT'),snapshot=(await row(oid)).rule_snapshot;assert.equal(snapshot.max_discount,null);assert.equal(snapshot.allow_shipping_voucher,false);await as(db,admin,'authenticated');await run("update public.coupons set amount=20000,scope='PRODUCT' where code='SNAPSHOT'");await run("insert into public.coupon_products values('SNAPSHOT',9001)");await as(db,uid(1));assert.deepEqual((await row(oid)).rule_snapshot,snapshot);assert.ok(!/"(email|password|owner_user_id)"\s*:/.test(JSON.stringify(snapshot)));await assert.rejects(run("update store_private.coupon_redemptions set rule_snapshot='{}' where order_id=$1",[oid]),/IMMUTABLE/);await assert.rejects(run('delete from store_private.coupon_redemptions where order_id=$1',[oid]),/APPEND_ONLY/)});
  await check('LEDGER-22',async()=>{
   await coupon('EDITBUDGET',{budget_limit:20000});
   const r=await race(uid(25),admin,c=>make(c,'EDITBUDGET'),async c=>{await c.query('set role authenticated');return c.query("update public.coupons set budget_limit=5000 where code='EDITBUDGET'")});
   assert.equal(r.second.ok,false);assert.match(r.second.error.message,/LIMIT_BELOW_COMMITTED_USAGE/);
   await coupon('DOUBLEUSE');await as(db,uid(33));await make(db,'DOUBLEUSE');await make(db,'DOUBLEUSE');
   await as(db,admin,'authenticated');for(const field of ['total_usage_limit','per_customer_usage_limit'])await assert.rejects(run('update public.coupons set '+field+"=1 where code='DOUBLEUSE'"),/LIMIT_BELOW_COMMITTED_USAGE/);await as(db,uid(1));
   await as(a,admin,'authenticated');await a.query('begin');await a.query("update public.coupons set budget_limit=10000 where code='EDITBUDGET'");
   await as(b,uid(26));const pending=make(b,'EDITBUDGET').then(value=>({ok:true,value}),error=>({ok:false,error}));await waitForLock(b);await a.query('commit');const second=await pending;assert.equal(second.ok,false);assert.match(second.error.message,/BUDGET_NOT_AVAILABLE/);
  });
  await check('LEDGER-23',async()=>{
   for(const role of ['authenticated','anon','service_role']){await as(db,uid(1));for(const table of ['coupon_redemptions','order_request_claims']){for(const permission of ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE'])assert.equal((await run('select has_table_privilege($1,$2,$3) ok',[role,'store_private.'+table,permission])).rows[0].ok,false);await as(db,uid(1),role);await assert.rejects(run('select * from store_private.'+table),/permission denied/);await assert.rejects(run('delete from store_private.'+table),/permission denied/);await as(db,uid(1))}await as(db,uid(1),role);await assert.rejects(run("select store_private.ledger_reserve(gen_random_uuid(),'LAST',10000,100000)"),/permission denied/)}
   await as(db,uid(1));for(const f of (await run("select p.oid::regprocedure::text signature,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='store_private' and p.proname like 'ledger_%'")).rows){assert.ok(f.proconfig.includes('search_path=""'));for(const role of ['authenticated','anon','service_role'])assert.equal((await run('select has_function_privilege($1,$2,$3) ok',[role,f.signature,'execute'])).rows[0].ok,false)}
  });
  await check('LEDGER-24',async()=>{await coupon('PRIVATELEDGER',{visibility:'private',owner_user_id:uid(27)});await as(db,uid(28),'authenticated');const known=(await run("select public.validate_voucher_rules('PRIVATELEDGER',$1::jsonb) r",[JSON.stringify(lines)])).rows[0].r;const unknown=(await run("select public.validate_voucher_rules('UNKNOWN',$1::jsonb) r",[JSON.stringify(lines)])).rows[0].r;assert.deepEqual(known,unknown);await as(db,uid(28));await assert.rejects(make(db,'PRIVATELEDGER'),/INVALID_CODE/);await assert.rejects(make(db,'UNKNOWN'),/INVALID_CODE/);});
  await check('LEDGER-25',async()=>{await as(db,uid(1));const r=await row(firstOrder);await assert.rejects(run("insert into store_private.coupon_redemptions select gen_random_uuid(),coupon_code,user_id,order_id,request_id,request_fingerprint,rules_version,rules_revision,'RESERVED',discount_amount,eligible_subtotal,currency,rule_snapshot,now(),now(),null,null,null from store_private.coupon_redemptions where id=$1",[r.id]),/unique/);assert.equal((await run('select count(*)::int n from store_private.coupon_redemptions where order_id=$1',[firstOrder])).rows[0].n,1)});
  await check('LEDGER-26',async()=>{
   await coupon('LOCKFIRST',{first_order_only:true});await as(db,uid(29));const old=await make(db,'LOCKFIRST');
   await as(a,admin,'authenticated');await a.query('begin');await a.query("select public.set_order_status($1,'cancelled')",[old]);
   await as(b,uid(29));const pending=make(b,'LOCKFIRST').then(value=>({ok:true,value}),error=>({ok:false,error}));await waitForLock(b);await a.query('commit');const next=await pending;assert.equal(next.ok,true);assert.equal((await row(old)).state,'RELEASED');
   await as(a,uid(30));await a.query('begin isolation level repeatable read');await assert.rejects(make(a,'RETRY'),/LEDGER_REQUIRES_READ_COMMITTED/);await a.query('rollback');
  });
  await check('LEDGER-27',async()=>{await as(db,uid(31),'authenticated');const p=await quote(db,'LEGACY10'),f=await quote(db,'LEGACYFIX');assert.equal(p.discount,10000);assert.equal(f.discount,50000);const offer=(await run("select public.subscribe_community('u31@example.test',true) r")).rows[0].r;assert.equal((await quote(db,offer.code)).discount,5000);const key=randomUUID(),oid=await realPlace(db,key,offer.code,125000);assert.equal(await realPlace(db,key,offer.code,125000),oid);await assert.rejects(realPlace(db,randomUUID(),offer.code,125000),/đã được sử dụng/);await status(oid,'cancelled');await as(db,uid(31),'authenticated');await assert.rejects(quote(db,offer.code),/đã được sử dụng/);await as(db,uid(1));assert.equal((await run('select count(*)::int n from store_private.coupon_redemptions where order_id=$1',[oid])).rows[0].n,0)});
  await check('LEDGER-30',async()=>{await as(db,uid(1));const counts=async()=>(await run('select (select count(*) from public.orders)::int orders,(select count(*) from store_private.coupon_redemptions)::int redemptions,(select count(*) from store_private.order_request_claims)::int claims')).rows[0];const before=await counts();await as(db,uid(32),'authenticated');await quote(db,'LEGACY10');await run("select public.validate_voucher_rules('RETRY',$1::jsonb)",[JSON.stringify(lines)]);await as(db,uid(1));assert.deepEqual(await counts(),before);assert.equal((await amount('RETRY')).n,3)});

  const legacyAudit=[];
  await as(db,uid(34),'authenticated');
  await as(db,admin,'authenticated');await run("update public.products set sale_price=90000 where id=9001");await as(db,uid(34),'authenticated');
  let q=await quote(db,'LEGACY10');assert.equal(q.subtotal,90000);assert.equal(q.discount,9000);
  assert.deepEqual((await run('select public.quote_checkout($1::jsonb,$2) q',[JSON.stringify(lines.map(l=>({...l,price:1,discount:999999}))),'LEGACY10'])).rows[0].q,q);legacyAudit.push('01 server price; sale and percent unchanged');
  await as(db,admin,'authenticated');await run("update public.coupons set amount=999999 where code='LEGACYFIX'");await as(db,uid(34),'authenticated');assert.equal((await quote(db,'LEGACYFIX')).total,30000);
  await as(db,admin,'authenticated');await run("update public.coupons set max_discount=10000 where code='LEGACYFIX'");await as(db,uid(34),'authenticated');assert.equal((await quote(db,'LEGACYFIX')).discount,10000);
  await as(db,admin,'authenticated');await run("update public.coupons set amount=50000,max_discount=null where code='LEGACYFIX'");legacyAudit.push('02 fixed and max clamps preserve shipping');
  for(const change of ["min_subtotal=999999","min_subtotal=0,active=false","active=true,ends_at=now()-interval '1 day'","ends_at=null,starts_at=now()+interval '1 day'"]){await as(db,admin,'authenticated');await run("update public.coupons set "+change+" where code='LEGACY10'");await as(db,uid(34),'authenticated');await assert.rejects(quote(db,'LEGACY10'))}
  await as(db,admin,'authenticated');await run("update public.coupons set starts_at=null where code='LEGACY10'");await as(db,uid(34),'authenticated');legacyAudit.push('03 state, minimum and scheduling');
  await assert.rejects(run('select public.quote_checkout($1::jsonb,$2)',[JSON.stringify([...lines,{...lines[0],qty:-1}]),'']));legacyAudit.push('04 negative duplicate quantity denied');
  await assert.rejects(realPlace(db,randomUUID(),'LEGACY10',1),/Tổng tiền/);legacyAudit.push('05 expected total tampering denied');
  const key=randomUUID(),legacyOrder=await realPlace(db,key,'LEGACY10',111000);assert.equal(await realPlace(db,key,'LEGACY10',111000),legacyOrder);assert.notEqual(await realPlace(db,randomUUID(),'LEGACY10',111000),legacyOrder);legacyAudit.push('06 same-key idempotency; ordinary coupon remains reusable');
  await as(db,admin,'authenticated');await run("update public.store_settings set free_shipping_min=90000 where id=1");await as(db,uid(34),'authenticated');assert.equal((await quote(db,'LEGACY10')).shipping_fee,0);await as(db,admin,'authenticated');await run("update public.store_settings set free_shipping_min=1000000 where id=1");legacyAudit.push('07 pre-coupon shipping threshold');
  await as(db,null,'anon');assert.deepEqual((await run("select public.subscribe_community('u31@example.test',true) r")).rows[0].r,{status:'verification_required'});legacyAudit.push('08 anonymous code disclosure remains blocked');
  await as(db,uid(31));const welcome=(await run("select coupon_code,redeemed_order_id from public.community_subscribers where email='u31@example.test'")).rows[0];
  await as(db,uid(35),'authenticated');await assert.rejects(quote(db,welcome.coupon_code),/Mã giảm giá không hợp lệ/);await assert.rejects(realPlace(db,randomUUID(),welcome.coupon_code,1),/Mã giảm giá không hợp lệ/);legacyAudit.push('09 another owner denied in quote and place');
  await as(db,uid(31),'authenticated');await assert.rejects(realPlace(db,randomUUID(),welcome.coupon_code,115500),/đã được sử dụng/);legacyAudit.push('10 personal coupon single-use unchanged');
  await as(db,uid(1));assert.equal((await run('select status from public.orders where id=$1',[welcome.redeemed_order_id])).rows[0].status,'cancelled');await as(db,uid(31),'authenticated');await assert.rejects(quote(db,welcome.coupon_code),/đã được sử dụng/);legacyAudit.push('11 known legacy cancellation gap retained');
  await as(db,admin,'authenticated');await run('update public.community_subscribers set subscribed=false where coupon_code=$1',[welcome.coupon_code]);await as(db,null,'anon');assert.deepEqual((await run("select public.subscribe_community('u31@example.test',true) r")).rows[0].r,{status:'verification_required'});await as(db,uid(1));assert.equal((await run('select subscribed from public.community_subscribers where coupon_code=$1',[welcome.coupon_code])).rows[0].subscribed,false);legacyAudit.push('12 no anonymous opt-in/used-state disclosure');
  await run("update public.product_variants set price=0 where id=9001");await as(db,uid(34),'authenticated');assert.equal((await quote(db)).subtotal,0);await as(db,uid(1));await run("update public.product_variants set price=null where id=9001");await run("update public.products set sale_price=null where id=9001");legacyAudit.push('13 zero price behavior retained');
  assert.equal(legacyAudit.length,13);fs.writeFileSync(out+'/local-audit.json',JSON.stringify({engine:'PostgreSQL 17.12 after Phase 1C',cases:legacyAudit},null,2));console.log('PASS 13 legacy audit scenarios after Phase 1C');
  // Confirm/release timestamps must reflect the actual operation, not an old transaction start.
  await coupon('CLOCKORDER');await as(db,uid(36));const clockOrder=await make(db,'CLOCKORDER');
  await as(b,admin,'authenticated');await b.query('begin');await as(a,admin,'authenticated');await a.query("select public.set_order_status($1,'confirmed')",[clockOrder]);await b.query("select public.set_order_status($1,'cancelled')",[clockOrder]);await b.query('commit');
  const clockRow=await row(clockOrder);assert.ok(clockRow.released_at>=clockRow.confirmed_at);
  await coupon('EXPIREWAIT');await as(a,admin,'authenticated');await a.query('begin');await a.query("update public.coupons set ends_at=clock_timestamp()+interval '700 milliseconds' where code='EXPIREWAIT'");
  await as(b,uid(37));const expiry=make(b,'EXPIREWAIT').then(value=>({ok:true,value}),error=>({ok:false,error}));await waitForLock(b);await new Promise(resolve=>setTimeout(resolve,800));await a.query('commit');const expired=await expiry;assert.equal(expired.ok,false);assert.match(expired.error.message,/PROMOTION_NOT_AVAILABLE/);
  await coupon('OWNERWAIT',{visibility:'private',owner_user_id:uid(39)});await as(a,admin,'authenticated');await a.query('begin');await a.query("update public.coupons set owner_user_id=$1 where code='OWNERWAIT'",[uid(40)]);
  await as(b,uid(39));const ownership=make(b,'OWNERWAIT').then(value=>({ok:true,value}),error=>({ok:false,error}));await waitForLock(b);await a.query('commit');const deniedOwner=await ownership;assert.equal(deniedOwner.ok,false);assert.match(deniedOwner.error.message,/INVALID_CODE/);
  await as(db,uid(1));await assert.rejects(run('truncate store_private.coupon_redemptions'),/APPEND_ONLY/);
  console.log('PASS delayed-transaction timestamps, expiry/ownership after lock wait and append-only truncate protection');

  await as(db,uid(1));
  const catalog={
   tables:(await run("select c.relname,c.relrowsecurity,c.relacl::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='store_private' and c.relname in ('coupon_redemptions','order_request_claims') order by 1")).rows,
   constraints:(await run("select conrelid::regclass::text as table_name,conname,pg_get_constraintdef(oid) definition from pg_constraint where conrelid in ('store_private.coupon_redemptions'::regclass,'store_private.order_request_claims'::regclass) order by 1,2")).rows,
   indexes:(await run("select tablename,indexname,indexdef from pg_indexes where schemaname='store_private' and tablename in ('coupon_redemptions','order_request_claims') order by 1,2")).rows,
   functions:(await run("select p.oid::regprocedure::text signature,p.prosecdef,p.proconfig,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='store_private' and p.proname like 'ledger_%' order by 1")).rows,
   triggers:(await run("select c.relname,t.tgname,pg_get_triggerdef(t.oid) definition from pg_trigger t join pg_class c on c.oid=t.tgrelid where not t.tgisinternal and t.tgfoid in(select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='store_private' and p.proname like 'ledger_%') order by 1,2")).rows
  };
  fs.writeFileSync(out+'/catalog.json',JSON.stringify(catalog,null,2));
  assert.equal(cases.length,30);
  fs.writeFileSync(out+'/ledger-results.json',JSON.stringify({engine:'PostgreSQL 17.12',cases,migrations:files.length,fixtureBoundary:'Published rows only in separate local fixture DB; unmodified production gates verified on fresh DB',pricingIntegration:'DEFERRED_PHASE_1D'},null,2));
  console.log('PASS 30 LEDGER cases, real multi-session locks, independent fixture pricing; V2 public activation remains blocked.');
 }finally{for(const c of connections)await c.end().catch(()=>{});await pg.stop()}
})().catch(e=>{console.error(e.message,e.where||'',e.stack?.split('\n').slice(0,3).join('\n'));process.exitCode=1});

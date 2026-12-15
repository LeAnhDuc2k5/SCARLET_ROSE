const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),net=require('node:net'),{randomBytes,createHash}=require('node:crypto');
(async()=>{
 fs.mkdirSync(path.resolve('.verification/promotion-v2'),{recursive:true});
 const {default:PG}=await import('embedded-postgres');
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})});
 const directory=path.resolve('.verification/promotion-v2/pg-'+Date.now());
 const pg=new PG({databaseDir:directory,password:randomBytes(32).toString('hex'),port,persistent:true,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}});
 let db;
 try{
 await pg.initialise();await pg.start();db=pg.getPgClient('postgres','127.0.0.1');await db.connect();
 await db.query(fs.readFileSync('tests/support/promotion-platform.sql','utf8'));
 for(const name of fs.readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')&&!n.includes('_promotion_v2_phase1')).sort()){
  try{await db.query(fs.readFileSync('supabase/migrations/'+name,'utf8'));}catch(e){throw Error('Migration '+name+': '+e.message)}
 }
 console.log('PASS clean application migration replay on PostgreSQL '+(await db.query('show server_version')).rows[0].server_version);
 const query=async(sql)=>(await db.query(sql)).rows;
 const schema={
 tables:await query("select n.nspname schema,c.relname name,c.relrowsecurity rls,c.relforcerowsecurity force_rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'"),
 columns:await query("select table_name as table,column_name as column,data_type as type,udt_name udt,is_nullable nullable,column_default as default,is_identity identity from information_schema.columns where table_schema='public'"),
 constraints:await query("select c.conname name,t.relname as table,c.contype kind,pg_get_constraintdef(c.oid) definition from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public'"),
 indexes:await query("select tablename as table,indexname name,indexdef definition from pg_indexes where schemaname='public'"),
 policies:await query("select schemaname schema,tablename as table,policyname name,cmd,roles::text[] roles,qual as using,with_check as check from pg_policies where schemaname in ('public','storage')"),
 functions:await query("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) identity,p.prosecdef security_definer,p.proconfig config,p.proacl::text[] acl,p.provolatile volatility,pg_get_function_result(p.oid) result from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','store_private','community_private')"),
 triggers:await query("select c.relname as table,t.tgname name,pg_get_triggerdef(t.oid) definition from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not t.tgisinternal"),
 grants:await query("select table_name as table,grantee,privilege_type privilege from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated')")
 };
 fs.writeFileSync('.verification/promotion-v2/local-baseline-schema.json',JSON.stringify(schema,null,2));

 const expected=JSON.parse(fs.readFileSync('tests/support/promotion-schema-baseline.json','utf8'));
 const key=x=>[x.schema,x.table,x.name||x.column,x.grantee,x.privilege].filter(Boolean).join('|');
 const hash=x=>createHash('sha256').update(x).digest('hex');
 const canon=x=>JSON.stringify(Object.fromEntries(Object.entries(x).sort()));
 for(const [kind,rows]of Object.entries(schema)){
  assert.deepEqual(rows.map(x=>({key:key(x),hash:hash(canon(x))})).sort((a,b)=>a.key.localeCompare(b.key)),expected.catalog[kind],kind+' differs from audited catalog');
 }
 const defs=await query("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) arguments,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','store_private','community_private')");
 fs.writeFileSync('.verification/promotion-v2/local-functions.json',JSON.stringify(defs));
 const bodyDifferences=expected.functions.filter(f=>{const g=defs.find(x=>x.schema===f.schema&&x.name===f.name&&x.arguments===f.arguments);return !g||hash(g.definition.replace(/\r/g,'').replace(/\n[ \t]*\n/g,'\n').trim())!==f.hash}).map(f=>f.schema+'.'+f.name);
 fs.writeFileSync('.verification/promotion-v2/function-body-differences.json',JSON.stringify(bodyDifferences));
 assert.deepEqual(bodyDifferences,[],'Function body drift');
 console.log('PASS SEC-09 all application catalog definitions and 26 function bodies match Phase 0');
 await db.query(require('./support/promotion-migrations.cjs').read('reference'));
 await db.query(require('./support/promotion-migrations.cjs').read('reference'));
 assert.equal((await db.query('select count(*)::int n from public.products')).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from public.orders')).rows[0].n,0);
 console.log('PASS reference configuration replay is idempotent; no catalog/customer/order seed data');
 await require('./support/promotion-security.cjs')(db,pg);

 await pg.createDatabase('full_replay');
 const fresh=pg.getPgClient('full_replay','127.0.0.1');
 try{
  await fresh.connect();
  await fresh.query(fs.readFileSync('tests/support/promotion-platform.sql','utf8'));
  for(const name of fs.readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')).sort())await fresh.query(fs.readFileSync('supabase/migrations/'+name,'utf8'));
  await fresh.query('set role anon');
  assert.deepEqual((await fresh.query("select public.subscribe_community('unknown@example.test',true) offer")).rows[0].offer,{status:'verification_required'});
  await fresh.query('reset role');
  assert.equal((await fresh.query('select count(*)::int n from public.community_subscribers')).rows[0].n,0);
  assert.equal((await fresh.query('select count(*)::int n from public.orders')).rows[0].n,0);
  const bucket=(await fresh.query("select public,file_size_limit from storage.buckets where id='store-media'")).rows[0];
  assert.equal(bucket.public,true);assert.equal(Number(bucket.file_size_limit),52428800);
  console.log('PASS full ordered migration chain including Phase 1A on second empty PostgreSQL database');
 }finally{await fresh.end()}

 console.log('Local catalog counts',Object.fromEntries(Object.entries(schema).map(([k,v])=>[k,v.length])));
 }finally{if(db)await db.end();await pg.stop()}
})().catch(e=>{console.error(e.message);process.exitCode=1});

// Isolated PostgreSQL runtime: no network, no project credentials, no real customer data.
const { PGlite } = require('@electric-sql/pglite');
const { readFileSync } = require('node:fs');
const { strict: assert } = require('node:assert');

async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema public, auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create table public.user_roles(user_id uuid primary key, role text);
      create table public.products(id bigint generated always as identity primary key, name text not null, price integer not null, category text not null, images text[], colors text[], sku text unique, description text, subcategory_slug text, sale_price integer, sale_starts_at timestamptz, sale_ends_at timestamptz, active boolean not null default false);
      create table public.product_variants(id bigint generated always as identity primary key, product_id bigint references public.products(id), size text, color text, stock integer not null check(stock >= 0), unique(product_id,size,color));
      create table storage.buckets(id text primary key, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      insert into storage.buckets values('store-media', true, 5242880, array['image/jpeg','image/png','image/webp']);
      insert into public.user_roles values('00000000-0000-4000-8000-000000000099','admin'),('00000000-0000-4000-8000-000000000001','customer');
      alter table public.user_roles enable row level security;
      alter table public.products enable row level security;
      alter table public.product_variants enable row level security;
      create policy read_own_role on public.user_roles for select to authenticated using(user_id = auth.uid());
      create policy manage_products on public.products for all to authenticated using(exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')) with check(exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
      create policy manage_variants on public.product_variants for all to authenticated using(exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')) with check(exists(select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'));
      grant select on public.user_roles to authenticated;
      grant select, insert, update on public.products, public.product_variants to authenticated;
      grant usage, select on all sequences in schema public to authenticated;
    `);
    const sql = readFileSync('supabase/migrations/20261207103416_admin_product_media_colors.sql', 'utf8');
    await db.exec(sql);
    await db.exec(sql); // Reapplying the additive migration must preserve existing data.
    const bucket = (await db.query('select * from storage.buckets')).rows[0];
    assert.equal(bucket.public, true);
    assert.equal(Number(bucket.file_size_limit), 52428800);
    assert.ok(bucket.allowed_mime_types.includes('video/mp4'));
    assert.equal((await db.query("select prosecdef from pg_proc where proname = 'save_admin_product'")).rows[0].prosecdef, false);

    const product = { name: 'Áo kiểm thử', price: 500000, category: 'Nữ', images: ['https://example.test/a.jpg','https://example.test/b.jpg'], colors: ['#221f20'], color_names: { '#221f20': 'Đen' }, video_urls: ['https://example.test/walk.mp4'], active: false, sku: 'TEST-ONE', sale_price: null, sale_starts_at: null, sale_ends_at: null };
    const save = (values, id = null, sizes = ['S', 'M']) => db.query('select public.save_admin_product($1::jsonb, $2::bigint, $3::text[]) as id', [JSON.stringify(values), id, sizes]);
    await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false)");
    await assert.rejects(save(product), /quyền quản trị/);
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',false)");
    const id = (await save(product)).rows[0].id;
    assert.equal((await db.query('select * from public.product_variants')).rows.length, 2);
    await db.exec('update public.product_variants set stock = 12');
    await save({ ...product, colors: ['#221f20', '#ffffff'], color_names: { '#221f20': 'Đen tuyền', '#ffffff': 'Trắng' } }, id);
    const variants = (await db.query('select * from public.product_variants order by id')).rows;
    assert.equal(variants.length, 4);
    assert.deepEqual(variants.map(variant => variant.stock), [12, 12, 0, 0]);
    await assert.rejects(save({ ...product, name: 'Must roll back', colors: ['#ffffff'], color_names: { '#ffffff': 'Trắng' } }, id), /Không thể bỏ màu/);
    assert.equal((await db.query('select name from public.products')).rows[0].name, product.name);
    await assert.rejects(save({ ...product, sku: 'INVALID', video_urls: ['javascript:alert(1)'] }), /video/);
    await assert.rejects(save({ ...product, sku: 'INVALID', color_names: { '#221f20': '' } }), /Mỗi màu/);
    await assert.rejects(save({ ...product, sku: 'INVALID', sale_price: 600000 }), /Giá khuyến mãi/);
    // A failed variant insert must roll the product insert back as well.
    await db.exec('reset role; alter table public.product_variants add constraint reject_test_l check(size <> \'L\'); set role authenticated');
    await assert.rejects(save({ ...product, sku: 'ROLLBACK' }, null, ['L']), /reject_test_l/);
    assert.equal((await db.query("select * from public.products where sku = 'ROLLBACK'")).rows.length, 0);
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false)");
    assert.equal((await db.query('update public.products set active = true returning id')).rows.length, 0);
    await db.exec('reset role; set role anon');
    await assert.rejects(save(product), /permission denied/);
    console.log('PASS: migration replay, bucket limits, Admin-only RPC, RLS, media validation, stock preservation and atomic rollback.');
  } finally { await db.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

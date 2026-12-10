// Local-only Supabase stand-in. This process never contacts the configured database.
const fs = require('fs');
const path = require('path');
const http = require('http');
const ts = require('typescript');
const Module = require('module');

const baseline = process.argv.includes('--baseline');
const port = baseline ? 3200 : 3100;
const apiPort = port + 1;
const workspace = path.resolve(__dirname, '../..');
const directory = baseline ? path.join(workspace, '.refactor/original') : workspace;
if (baseline) {
  const snapshot = JSON.parse(fs.readFileSync(path.join(workspace, '.refactor/baseline.json'), 'utf8'));
  for (const [file, source] of Object.entries(snapshot)) {
    if (!file.startsWith('app/') && !['package.json', 'tsconfig.json', 'next.config.ts', 'next-env.d.ts'].includes(file)) continue;
    const destination = path.join(directory, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, source);
  }
  fs.cpSync(path.join(workspace, 'public'), path.join(directory, 'public'), { recursive: true });
}

const fixturePath = path.join(workspace, 'tests/catalog-fixture.ts');
const fixture = new Module(fixturePath, module);
fixture._compile(ts.transpileModule(fs.readFileSync(fixturePath, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, fixturePath);
const categorySlugs = ['ao-khoac', 'ao-so-mi', 'dam', 'ao-so-mi', 'dam', 'quan'];
const initialProducts = fixture.exports.products.map((product, index) => ({
  ...product, active: true, sku: `FIXTURE-${product.id}`, description: '',
  subcategory_slug: categorySlugs[index] || null,
  sale_price: null, sale_starts_at: null, sale_ends_at: null,
  video_urls: [], color_names: { '#332e2c': 'Nâu đen', '#e5d9c6': 'Be', '#9e283a': 'Đỏ đô' },
}));
let products = structuredClone(initialProducts);
const initialVariants = initialProducts.flatMap(product => product.colors.flatMap(color => ['M', 'S', 'L', 'XL', 'XXL'].map(size => ({ product_id: product.id, color, size, stock: product.id === 1 && size === 'M' && color === product.colors[0] ? 5 : 20 })))).map((variant, index) => ({ id: index + 1, ...variant }));
let variants = structuredClone(initialVariants);
const initialSettings = { id: 1, brand: 'SCARLET ROSE', logo_url: '', hotline: '', about: '', shipping_fee: 0, free_shipping_min: 0, commerce_policies: {} };
let settings = structuredClone(initialSettings);
const mediaFiles = new Map();
const subscribers = new Map();
const categories = [
  ['ao', 'Áo'], ['ao-khoac', 'Áo khoác'], ['ao-so-mi', 'Áo sơ mi'],
  ['ao-polo', 'Áo polo'], ['ao-thun', 'Áo thun'], ['ao-len', 'Áo len'],
  ['quan', 'Quần'], ['chan-vay', 'Chân váy'], ['dam', 'Đầm'],
].map(([slug, name]) => ({ slug, name, active: true }));
const requests = [];
let roleFailure = false;
const states = new Map();
const orderId = '10000000-0000-4000-8000-000000000001';

function userId(request) {
  try {
    const token = (request.headers.authorization || '').split(' ')[1];
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub;
  } catch { return undefined; }
}

const api = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${apiPort}`);
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Headers', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
  response.setHeader('Content-Type', 'application/json');
  const send = (data, status = 200) => { response.writeHead(status); response.end(JSON.stringify(data)); };
  if (url.pathname === '/__role_failure') { roleFailure=true; send({}); return; }
  if (url.pathname === '/__requests') { send(requests); return; }
  if (url.pathname === '/__reset') { roleFailure=false; settings = structuredClone(initialSettings); states.clear(); requests.length = 0; products = structuredClone(initialProducts); variants = structuredClone(initialVariants); mediaFiles.clear(); subscribers.clear(); send({}); return; }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const rawBody = Buffer.concat(chunks);
  const body = chunks.length && request.headers['content-type']?.includes('application/json') ? JSON.parse(rawBody.toString()) : null;
  const uid = userId(request);
  requests.push({ method: request.method, path: url.pathname, query: url.search, body, uid });
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token') {
    const identities = { 'fixture-refresh-admin': '00000000-0000-4000-8000-000000000099', 'fixture-refresh-customer': '00000000-0000-4000-8000-000000000001' };
    const id = identities[body?.refresh_token];
    if (!id) { send({ message: 'Invalid fixture refresh token' }, 400); return; }
    const exp = Math.floor(Date.now()/1000)+3600;
    const access_token = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({ sub:id, exp, aud:'authenticated', role:'authenticated', session_id:'10000000-0000-4000-8000-'+id.slice(-12), amr:[{method:'password'}] })).toString('base64url')+'.fixture';
    send({ access_token, refresh_token:body.refresh_token, token_type:'bearer', expires_in:3600, expires_at:exp, user:{ id,email:'fixture@example.test',user_metadata:{} } });
    return;
  }

  if (url.pathname.startsWith('/storage/v1/object/public/store-media/')) {
    const file = mediaFiles.get(url.pathname.replace('/storage/v1/object/public/', ''));
    if (!file) { send({}, 404); return; }
    response.setHeader('Content-Type', file.type); response.end(file.bytes); return;
  }
  if (url.pathname.startsWith('/storage/v1/object/store-media/')) {
    if (!uid?.endsWith('0099')) { send({ message: 'Forbidden' }, 403); return; }
    const form = await new Request(url, { method: 'POST', headers: { 'Content-Type': request.headers['content-type'] }, body: rawBody }).formData();
    const file = [...form.values()].find(value => typeof value !== 'string');
    if (!file) { send({ message: 'No file' }, 400); return; }
    const key = url.pathname.replace('/storage/v1/object/', '');
    mediaFiles.set(key, { bytes: Buffer.from(await file.arrayBuffer()), type: file.type });
    send({ Key: key }); return;
  }
  if (url.pathname === '/auth/v1/settings') { send({ external: { google: true } }); return; }
  if (url.pathname === '/auth/v1/user') {
    send(uid ? { id: uid, email: 'fixture@example.test', user_metadata: {} } : { message: 'Unauthorized' }, uid ? 200 : 401);
    return;
  }
  if (url.pathname === '/auth/v1/logout') { send({}); return; }
  const table = url.pathname.split('/').pop();
  const single = (data) => send(request.headers.accept?.includes('vnd.pgrst.object') ? data[0] : data);
  if (table === 'admin_access') {
    if (roleFailure) { send({message:'Fixture authorization unavailable'},503); return; }
    let claims;try{claims=JSON.parse(Buffer.from((request.headers.authorization||'').split(' ')[1].split('.')[1],'base64url').toString());}catch{}
    send(Boolean(uid?.endsWith('0099') && claims?.amr?.some(method=>method.method==='password'))); return;
  }
  if (table === 'subscribe_community') {
    const email = String(body?.p_email || '').trim().toLowerCase();
    if (body?.p_consent !== true || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { send({ message: 'Email hoặc sự đồng ý nhận tin không hợp lệ.' }, 400); return; }
    if (!subscribers.has(email)) subscribers.set(email, {
      id: '30000000-0000-4000-8000-' + String(subscribers.size + 1).padStart(12, '0'), email,
      coupon_code: 'SR5-' + (subscribers.size + 1).toString(16).padStart(20, '0').toUpperCase(),
      created_at: new Date().toISOString(), consented_at: new Date().toISOString(), subscribed: true, redeemed_order_id: null,
    });
    const row = subscribers.get(email); row.subscribed = true;
    send({ code: row.coupon_code, discount_percent: 5, used: Boolean(row.redeemed_order_id) }); return;
  }
  if (table === 'community_subscribers') {
    if (!uid?.endsWith('0099')) { send({ message: 'Forbidden' }, 403); return; }
    if (request.method === 'PATCH') {
      const row = [...subscribers.values()].find(row => row.id === url.searchParams.get('id')?.replace('eq.', ''));
      if (!row) { send({ message: 'Not found' }, 404); return; }
      row.subscribed = body.subscribed; single([row]); return;
    }
    single([...subscribers.values()]); return;
  }
  if (table === 'products') {
    let rows = products;
    if (request.method === 'DELETE') {
      if (!uid?.endsWith('0099')) { send({message:'Forbidden'},403); return; }
      const id=Number(url.searchParams.get('id')?.replace('eq.',''));
      const deleted=products.filter(product=>product.id===id);
      products=products.filter(product=>product.id!==id);variants=variants.filter(variant=>variant.product_id!==id);
      send(deleted);return;
    }

    if (request.method === 'PATCH') {
      const filter = url.searchParams.get('id') || '';
      const ids = filter.startsWith('in.') ? filter.slice(4, -1).split(',').map(Number) : [Number(filter.replace('eq.', ''))];
      rows = products.filter(product => ids.includes(product.id));
      for (const row of rows) Object.assign(row, body);
    }
    if (url.searchParams.get('active') === 'eq.true') rows = rows.filter(product => product.active);
    if (url.searchParams.get('category') === 'eq.Nữ') rows = rows.filter(product => product.category === 'Nữ');
    if (url.searchParams.get('select')?.includes('product_variants')) rows = rows.map(product => ({ ...product, variants: variants.filter(variant => variant.product_id === product.id).map(variant => ({ ...variant })) }));
    single(rows); return;
  }
  if (table === 'product_variants') {
    if (request.method === 'PATCH') Object.assign(variants.find(variant => variant.id === Number(url.searchParams.get('id').replace('eq.', ''))), body);
    single(variants); return;
  }
  if (table === 'save_variant_details' || table === 'save_store_policies') {
    if (!uid?.endsWith('0099')) { send({message:'Forbidden'},403); return; }
    if (table === 'save_variant_details') Object.assign(variants.find(v => v.id === body.p_variant), body.p_values);
    else settings.commerce_policies = body.p_policies;
    send(null); return;
  }
  if (table === 'save_admin_product') {
    if (!uid?.endsWith('0099')) { send({ message: 'Forbidden' }, 403); return; }
    let product = products.find(product => product.id === body.p_id);
    if (product) Object.assign(product, body.p_product);
    else { product = { ...body.p_product, id: Math.max(...products.map(product => product.id)) + 1 }; products.push(product); }
    for (const size of body.p_sizes) for (const color of product.colors) if (!variants.some(variant => variant.product_id === product.id && variant.size === size && variant.color === color)) variants.push({ id: variants.length + 1, product_id: product.id, size, color, stock: 0 });
    send(product.id); return;
  }
  if (table === 'women_categories') { single(categories); return; }
  if (table === 'store_content') { single([]); return; }
  if (table === 'store_settings') {
    if (request.method === 'PATCH') { if (!uid?.endsWith('0099')) { send({message:'Forbidden'},403); return; } Object.assign(settings, body); }
    single([settings]); return;
  }
  if (table === 'user_roles' && roleFailure) { send({message:'Fixture role service unavailable'},503); return; }
  if (table === 'user_roles') { single([{ role: uid?.endsWith('0099') ? 'admin' : 'customer' }]); return; }
  if (table === 'profiles') { single([{ user_id: uid, full_name: 'Fixture Customer', phone: '0900000000' }]); return; }
  if (table === 'customer_state') {
    if (!uid) { send({ message: 'Unauthorized' }, 401); return; }
    // Mirror production ownership checks. A pending write from the previous
    // account must not overwrite the newly signed-in account's fixture cart.
    if ((request.method === 'POST' && body?.user_id !== uid) ||
      (request.method === 'GET' && url.searchParams.get('user_id') !== `eq.${uid}`)) {
      send({ message: 'Row-level security: account mismatch' }, 403); return;
    }
    if (request.method === 'POST') states.set(uid, body);
    single([states.get(uid) || { user_id: uid, cart: [{ id: uid.endsWith('0002') ? 2 : 1, size: uid.endsWith('0002') ? 'L' : 'M', color: products[0].colors[0], qty: 1 }], wishlist: [2] }]);
    return;
  }
  if (table === 'quote_checkout' || table === 'place_order_v09') {
    const quantities = new Map();
    for (const line of body?.p_lines || []) {
      const key = JSON.stringify([line.id, line.size, line.color]);
      const quantity = (quantities.get(key) || 0) + line.qty;
      quantities.set(key, quantity);
      const variant = variants.find(item => item.product_id === line.id && item.size === line.size && item.color === line.color);
      const product = products.find(item => item.id === line.id && item.active && item.category === 'Nữ');
      if (!product || !variant || !Number.isSafeInteger(line.qty) || line.qty < 1 || variant.stock < quantity) {
        send({ message: 'Không đủ tồn kho' }, 400); return;
      }
    }
  }
  if (table === 'quote_checkout') {
    // A delayed quote exposes stale-response regressions without a real payment/order.
    if (body.p_coupon === 'SLOW') await new Promise(resolve => setTimeout(resolve, 500));
    send({ subtotal: 2790000, discount: 0, shipping_fee: 30000, total: 2820000 }); return;
  }
  if (table === 'place_order_v09') { send(orderId); return; }
  if (table === 'orders') {
    single([{ id: orderId, user_id: '00000000-0000-4000-8000-000000000001', total: 2820000, subtotal: 2790000, discount: 0,
      shipping_fee: 30000, coupon_code: null, payment_status: 'unpaid', tracking_code: '',
      status: 'pending', created_at: '2026-12-04T00:00:00Z', recipient: 'Fixture Customer',
      phone: '0900000000', address: 'Fixture address', note: '', order_items: [] }]); return;
  }
  single([]);
});

// Next loads .env.local after these values; process environment has precedence.
process.env.SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${apiPort}`;
process.env.SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'fixture-publishable-key';
process.env.SITE_URL = 'https://fixture.example.test';
process.env.NEXT_TELEMETRY_DISABLED = '1';

async function main() {
  await new Promise(resolve => api.listen(apiPort, '127.0.0.1', resolve));
  const app = require('next')({ dev: true, dir: directory });
  await app.prepare();
  const handle = app.getRequestHandler();
  http.createServer((request, response) => handle(request, response)).listen(port, '127.0.0.1', () => {
    console.log(`Fixture storefront ready: http://127.0.0.1:${port}`);
  });
}
main().catch(error => { console.error(error); process.exit(1); });

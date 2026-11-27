// API tests. Run with: npm test
// They use a throwaway in-memory database, so they never touch real data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.PGLITE_DIR = 'memory://';
process.env.LOGIN_ATTEMPT_LIMIT = '5'; // small limit so the last test can reach it quickly
delete process.env.DATABASE_URL;

const { initDb, closeDb } = await import('../src/db.js');
const { seedIfEmpty } = await import('../src/seed.js');
const { createApp } = await import('../src/app.js');

let server;
let base;
const tokens = {};

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

before(async () => {
  await initDb();
  await seedIfEmpty();
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}`;
  for (const role of ['admin', 'manager', 'staff']) {
    const res = await call('/auth/login', { method: 'POST', body: { email: `${role}@wms.test`, password: 'Demo@123' } });
    tokens[role] = res.data.token;
  }
});

after(async () => {
  server.close();
  await closeDb();
});

test('login fails with a wrong password', async () => {
  const res = await call('/auth/login', { method: 'POST', body: { email: 'admin@wms.test', password: 'wrong' } });
  assert.equal(res.status, 401);
});

test('routes need a login token', async () => {
  assert.equal((await call('/products')).status, 401);
  assert.equal((await call('/products', { token: 'not-a-real-token' })).status, 401);
});

test('product list supports search and pagination', async () => {
  const page = await call('/products?limit=5', { token: tokens.staff });
  assert.equal(page.status, 200);
  assert.equal(page.data.items.length, 5);
  assert.equal(page.data.total, 14);
  assert.equal(page.data.pages, 3);

  const search = await call('/products?search=rice', { token: tokens.staff });
  assert.equal(search.data.total, 1);
  assert.equal(search.data.items[0].sku, 'FB-2001');
});

test('role-based access: staff cannot create products, manager can, only admin deletes', async () => {
  const body = { sku: 'TST-1', name: 'Test product', price: 10, reorder_level: 5 };
  assert.equal((await call('/products', { method: 'POST', body, token: tokens.staff })).status, 403);

  const created = await call('/products', { method: 'POST', body, token: tokens.manager });
  assert.equal(created.status, 201);

  const duplicate = await call('/products', { method: 'POST', body, token: tokens.manager });
  assert.equal(duplicate.status, 409);

  const id = created.data.id;
  assert.equal((await call(`/products/${id}`, { method: 'DELETE', token: tokens.manager })).status, 403);
  assert.equal((await call(`/products/${id}`, { method: 'DELETE', token: tokens.admin })).status, 200);
  assert.equal((await call('/users', { token: tokens.manager })).status, 403);
});

test('stock out uses the batch that expires first (FEFO)', async () => {
  const created = await call('/products', {
    method: 'POST', token: tokens.manager,
    body: { sku: 'FEFO-1', name: 'FEFO test', price: 1, reorder_level: 0 },
  });
  const product_id = created.data.id;
  // Receive the later-expiring batch first, to prove order of receipt does not matter.
  await call('/stock/in', { method: 'POST', token: tokens.staff, body: { product_id, quantity: 10, batch_no: 'LATE', expiry_date: '2031-12-31' } });
  await call('/stock/in', { method: 'POST', token: tokens.staff, body: { product_id, quantity: 4, batch_no: 'EARLY', expiry_date: '2031-01-31' } });

  const out = await call('/stock/out', { method: 'POST', token: tokens.staff, body: { product_id, quantity: 6 } });
  assert.equal(out.status, 201);
  assert.deepEqual(out.data.picked, [
    { batch_no: 'EARLY', quantity: 4 },
    { batch_no: 'LATE', quantity: 2 },
  ]);

  const product = await call(`/products/${product_id}`, { token: tokens.staff });
  assert.equal(product.data.quantity, 8);
  assert.deepEqual(product.data.batches.map((b) => [b.batch_no, b.quantity]), [['LATE', 8]]);
});

test('stock out is rejected when there is not enough stock, and nothing changes', async () => {
  const product = (await call('/products/sku/PK-4003', { token: tokens.staff })).data;
  const out = await call('/stock/out', {
    method: 'POST', token: tokens.staff, body: { product_id: product.id, quantity: product.quantity + 1 },
  });
  assert.equal(out.status, 400);
  const after = (await call('/products/sku/PK-4003', { token: tokens.staff })).data;
  assert.equal(after.quantity, product.quantity);
});

test('stock in validates its input', async () => {
  const bad = await call('/stock/in', { method: 'POST', token: tokens.staff, body: { product_id: 1, quantity: -3, batch_no: 'X' } });
  assert.equal(bad.status, 400);
  const noBatch = await call('/stock/in', { method: 'POST', token: tokens.staff, body: { product_id: 1, quantity: 3 } });
  assert.equal(noBatch.status, 400);
});

test('dashboard returns totals, low stock and expiry counts', async () => {
  const res = await call('/dashboard', { token: tokens.staff });
  assert.equal(res.status, 200);
  assert.ok(res.data.products >= 14);
  assert.ok(res.data.low_stock >= 1);
  assert.ok(res.data.expiring_soon >= 1);
  assert.ok(res.data.lowStock.every((p) => p.quantity <= p.reorder_level));
  assert.ok(res.data.daily.length > 0);
});

test('expiring batches list and movement history work', async () => {
  const batches = await call('/stock/batches?days=30', { token: tokens.staff });
  assert.equal(batches.status, 200);
  assert.ok(batches.data.every((b) => b.days_left <= 30));

  const moves = await call('/stock/movements?type=OUT&limit=5', { token: tokens.staff });
  assert.equal(moves.status, 200);
  assert.ok(moves.data.items.every((m) => m.type === 'OUT'));
});

test('absurdly large numbers return 400 instead of a server error', async () => {
  const entry = (quantity, batch_no) => call('/stock/in', {
    method: 'POST', token: tokens.staff, body: { product_id: 1, quantity, batch_no },
  });
  // Far beyond the database INTEGER limit, and just above the allowed 1,000,000 per entry.
  assert.equal((await entry(99999999999, 'BIG1')).status, 400);
  const tooMany = await entry(1000001, 'BIG2');
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.data.error, /at most 1000000/);
  // A huge id in the address is refused too, and the product list keeps working.
  assert.equal((await call('/products/99999999999999999999', { token: tokens.staff })).status, 400);
  assert.equal((await call('/products', { token: tokens.staff })).status, 200);
  // A huge price reaches the database; its overflow error must become a 400, not a 500.
  const price = await call('/products', {
    method: 'POST', token: tokens.manager, body: { sku: 'HUGE-1', name: 'Huge price', price: 1e20 },
  });
  assert.equal(price.status, 400);
});

test('assistant works without an API key using the built-in engine', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const ask = (question) => call('/ai/ask', { method: 'POST', token: tokens.staff, body: { question } });

  const status = await call('/ai/status', { token: tokens.staff });
  assert.deepEqual(status.data, { enabled: true, mode: 'builtin' });

  const low = await ask('Which products are low in stock?');
  assert.equal(low.status, 200);
  assert.equal(low.data.source, 'builtin');
  assert.match(low.data.answer, /PK-4003/); // Bubble Wrap is below its reorder level in the demo data

  const expired = await ask('Which batches have expired?');
  assert.match(expired.data.answer, /GB-13/);

  const soon = await ask('What expires in the next 30 days?');
  assert.match(soon.data.answer, /MJ-31/);
  assert.doesNotMatch(soon.data.answer, /GB-13/); // already expired, so not "expiring soon"

  const sku = await ask('How many FB-2001 do we have?');
  assert.match(sku.data.answer, /Basmati Rice/);

  const byName = await ask('how much toothpaste is left?');
  assert.match(byName.data.answer, /FM-3003/);

  assert.match((await ask('What should I reorder?')).data.answer, /order about/);
  assert.match((await ask('What is the total stock value?')).data.answer, /Total stock value: Rs\./);
  assert.match((await ask('stock value of pharma')).data.answer, /Stock value of Pharma/);
  assert.match((await ask('Which products are moving fastest?')).data.answer, /PK-4001/);
  assert.match((await ask('Give me a summary')).data.answer, /products, .* units in stock/);
  assert.match((await ask('What is the weather today?')).data.answer, /did not understand/);

  assert.equal((await ask('')).status, 400);
});

// Keep this test last: once the limit is reached, further logins are blocked.
test('login is blocked after too many failed attempts', async () => {
  const wrong = () => call('/auth/login', { method: 'POST', body: { email: 'admin@wms.test', password: 'wrong' } });
  let last;
  for (let i = 0; i < 6; i++) last = await wrong();
  assert.equal(last.status, 429);
  assert.match(last.data.error, /Too many attempts/);
});

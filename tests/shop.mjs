// The whole purchase path against a stand-in for Stripe and an in-memory database. Run: node tests/shop.mjs
import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs'; import { createServer } from 'node:http'; import assert from 'node:assert';
import worker from '../server/worker.js';
const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
const st = (sql, a = []) => { const run = (m) => { const s = db.prepare(sql); return /\?\d/.test(sql) ? s[m](Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v]))) : s[m](...a); };
  return { bind: (...v) => st(sql, v), first: async () => run('get') ?? null, run: async () => ({ meta: { last_row_id: Number(run('run').lastInsertRowid) } }), all: async () => ({ results: run('all') }), go: () => /^\s*SELECT/i.test(sql) ? { results: run('all') } : (run('run'), { results: [] }) }; };
const DB = { prepare: (s) => st(s), batch: async (l) => l.map(x => x.go()) }, orders = {}; let sent;
const fake = createServer((q, r) => { let b = ''; q.on('data', d => b += d).on('end', () => { r.setHeader('content-type', 'application/json'); assert.equal(q.headers.authorization, 'Bearer rk_test_x');
  if (q.method === 'POST') { sent = Object.fromEntries(new URLSearchParams(b)); const id = 'cs_test_' + String(Object.keys(orders).length + 1).padStart(12, '0'); orders[id] = { id, url: 'https://checkout.stripe.com/x', status: 'open', payment_status: 'unpaid', metadata: { item: 'pass' }, payment_intent: null }; return r.end(JSON.stringify(orders[id])); }
  const o = orders[q.url.match(/sessions\/(\w+)/)[1]]; if (!o) { r.statusCode = 404; return r.end('{"error":{"code":"resource_missing"}}'); } r.end(JSON.stringify(o)); }); }); await new Promise(r => fake.listen(0, r));
const shut = { DB, ASSETS: { fetch: async () => new Response('asset') } }, env = { ...shut, STRIPE_KEY: 'rk_test_x', CONTACT: 'help@example.com', STRIPE_API: `http://127.0.0.1:${fake.address().port}` };
const call = async (e, p, b) => { const r = await worker.fetch(new Request('https://fullflaps.app' + p, b && { method: 'POST', body: JSON.stringify(b) }), e); return { s: r.status, ...(await r.json()) }; }, id = () => crypto.randomUUID(), A = id();
assert.equal((await call(shut, '/api/shop')).open, false); assert.equal((await call(shut, '/api/shop/buy', { pid: A })).s, 503); assert.equal(await (await worker.fetch(new Request('https://fullflaps.app/privacy'), shut)).text(), 'asset');
const o = await call(env, '/api/shop/buy', { pid: A }); assert.equal(o.s, 200); assert.equal(sent['line_items[0][price_data][unit_amount]'], '499'); assert(sent.success_url.includes('{CHECKOUT_SESSION_ID}'));
assert.equal((await call(env, '/api/shop/claim', { pid: A, id: o.id })).s, 402, 'unpaid gives nothing');
Object.assign(orders[o.id], { payment_status: 'paid', payment_intent: { latest_charge: { refunded: false, disputed: false } } });
const c = await call(env, '/api/shop/claim', { pid: A, id: o.id }); assert.match(c.code, /^[A-Z2-9]{12}$/); assert.equal((await call(env, '/api/shop/claim', { pid: A, id: o.id })).code, c.code, 'claiming twice gives the same pass');
orders.cs_test_other0000001 = { payment_status: 'paid', metadata: {} }; assert.equal((await call(env, '/api/shop/claim', { pid: A, id: 'cs_test_other0000001' })).s, 402, 'some other sale is not a pass');
assert.equal((await call(env, '/api/shop/claim', { pid: A, id: '../refunds' })).s, 400); assert.equal((await call(env, '/api/shop/check', { pid: A, code: 'AAAAAAAAAAAA' })).s, 404);
for (let i = 0; i < 5; i++) assert.equal((await call(env, '/api/shop/check', { pid: id(), code: c.code.toLowerCase().replace(/(.{4})/g, '$1-') })).s, 200); assert.equal((await call(env, '/api/shop/check', { pid: id(), code: c.code })).s, 409, 'six devices at most');
db.prepare('INSERT INTO best VALUES (3,?,?,900,?,1,1,1)').run(A, 'cap', 't'); db.prepare('INSERT INTO best VALUES (3,?,?,800,?,1,2,1)').run(id(), 'free', 't'); let top = (await call(env, '/api/day/3')).top; assert.equal(top[0].pass, 1); assert.equal(top[1].pass, undefined);
orders[o.id].payment_intent.latest_charge.refunded = true; db.prepare('UPDATE passes SET seen=0').run(); assert.equal((await call(env, '/api/shop/check', { pid: A, code: c.code })).s, 410, 'refund ends the pass'); assert.equal((await call(env, '/api/day/3')).top[0].pass, undefined);
for (const p of ['/privacy', '/terms']) { const t = await (await worker.fetch(new Request('https://fullflaps.app' + p), env)).text(); assert(t.includes('help@example.com')); }
console.log('shop: all good'); fake.close();

// The Captain's Pass: one payment through Stripe's own checkout page, cosmetics only. Card details never touch this server.
// Closed until STRIPE_KEY (a restricted key) and CONTACT (a support email) are both set.
export const PASS = { name: "Captain's Pass", cents: 499, currency: 'usd' };
export const isOpen = (env) => !!(env.STRIPE_KEY && /^\S+@\S+\.\S+$/.test(env.CONTACT || ''));
const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', make = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => A[b % 31]).join(''), PID = /^[0-9a-f-]{36}$/, CODE = /^[A-Z2-9]{12}$/, SESSION = /^cs_[A-Za-z0-9_]{10,200}$/;
const stripe = async (env, path, form) => { const r = await fetch((env.STRIPE_API || 'https://api.stripe.com') + '/v1/' + path, { method: form ? 'POST' : 'GET', headers: { authorization: `Bearer ${env.STRIPE_KEY}`, ...(form && { 'content-type': 'application/x-www-form-urlencoded' }) }, body: form && new URLSearchParams(form) }); const j = await r.json(); if (!r.ok) throw new Error('stripe: ' + (j.error?.code || r.status)); return j; };
const paid = (s) => s.payment_status === 'paid' && s.metadata?.item === 'pass' && !(s.payment_intent?.latest_charge?.refunded || s.payment_intent?.latest_charge?.disputed), session = (env, id) => stripe(env, `checkout/sessions/${id}?expand[]=payment_intent.latest_charge`);
// one pass works on up to six devices
const attach = async (env, code, pid) => { const n = await env.DB.prepare('SELECT COUNT(*) n, SUM(pid=?2) has FROM pass_on WHERE code=?1').bind(code, pid).first(); if (n.has) return true; if (n.n >= 6) return false; await env.DB.prepare('INSERT OR IGNORE INTO pass_on (code,pid,at) VALUES (?,?,?)').bind(code, pid, Date.now()).run(); return true; };

export async function shop(q, env, p, J) {
  const no = { 'cache-control': 'no-store' };
  if (p === '/api/shop') return J({ open: isOpen(env), ...PASS, contact: isOpen(env) ? env.CONTACT : undefined }, 200, no);
  if (q.method !== 'POST') return J({ error: 'not found' }, 404); let b; try { b = JSON.parse((await q.text()).slice(0, 2000)); } catch { return J({ error: 'bad json' }, 400); } if (!PID.test(b.pid || '')) return J({ error: 'bad player' }, 400);
  if (p === '/api/shop/buy') { if (!isOpen(env)) return J({ error: 'closed' }, 503); const home = new URL(q.url).origin; const s = await stripe(env, 'checkout/sessions', { mode: 'payment', 'line_items[0][quantity]': 1, 'line_items[0][price_data][currency]': PASS.currency, 'line_items[0][price_data][unit_amount]': PASS.cents, 'line_items[0][price_data][product_data][name]': `Full Flaps ${PASS.name}`, 'line_items[0][price_data][product_data][description]': 'Exclusive paint, smoke and gates, and a gold name on the leaderboard. One payment, no subscription.', 'metadata[item]': 'pass', client_reference_id: b.pid, allow_promotion_codes: 'true', success_url: `${home}/?pass={CHECKOUT_SESSION_ID}`, cancel_url: `${home}/` }); return J({ id: s.id, url: s.url }, 200, no); }
  if (p === '/api/shop/claim') { if (!env.STRIPE_KEY || !SESSION.test(b.id || '')) return J({ error: 'bad order' }, 400); const had = await env.DB.prepare('SELECT code FROM passes WHERE session=?').bind(b.id).first(); let code = had?.code;
    if (!code) { const s = await session(env, b.id); if (!paid(s)) return J({ error: 'not paid', status: s.status }, 402, no); await env.DB.prepare('INSERT OR IGNORE INTO passes (code,session,ok,at,seen) VALUES (?1,?2,1,?3,?3)').bind(make(), b.id, Date.now()).run(); code = (await env.DB.prepare('SELECT code FROM passes WHERE session=?').bind(b.id).first()).code; }
    return await attach(env, code, b.pid) ? J({ code }, 200, no) : J({ error: 'too many devices' }, 409, no); }
  if (p === '/api/shop/check') { const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!CODE.test(code)) return J({ error: 'bad code' }, 400); const r = await env.DB.prepare('SELECT * FROM passes WHERE code=?').bind(code).first(); if (!r) return J({ error: 'none' }, 404, no); let ok = r.ok;
    if (env.STRIPE_KEY && Date.now() - r.seen > 864e5) try { ok = paid(await session(env, r.session)) ? 1 : 0; await env.DB.prepare('UPDATE passes SET ok=?,seen=? WHERE code=?').bind(ok, Date.now(), code).run(); } catch { }   // refunded passes switch off within a day; if Stripe can't be reached, nothing changes
    if (!ok) return J({ error: 'refunded' }, 410, no); return await attach(env, code, b.pid) ? J({ code }, 200, no) : J({ error: 'too many devices' }, 409, no); }
  return J({ error: 'not found' }, 404);
}

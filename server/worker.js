// Leaderboard API. Runs on a Cloudflare Worker with a D1 database, and serves the game itself from ./www.
import { dayNumber } from '../src/data.js'; import { shop, isOpen } from './shop.js'; import { legal } from './legal.js';
const HOWS = ['stopped', 'trap', 'crash', 'overrun', 'waveoff', 'bolter'];
const H = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const J = (o, s = 200, x = {}) => new Response(JSON.stringify(o), { status: s, headers: { ...H, ...x } });
const BAD = /(n[i1]gg|f[a@]gg?[o0]t|r[e3]tard|c[u\*]nt|f[u\*]ck|sh[i1]t|b[i1]tch|h[i1]tler|n[a@]z[i1]|r[a@]p[e3]|p[e3]n[i1]s|v[a@]g[i1]n|p[o0]rn|k[i1]ke|sp[i1]c\b|wh[o0]re|slut|cum\b|d[i1]ck\b|p[u]ssy|kkk)/i;
export const cleanName = (s) => { s = String(s || '').normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); return s.length < 2 || BAD.test(s.replace(/[ ._-]/g, '')) ? '' : s; };
const auth = (q, env) => env.STUDIO_KEY && q.headers.get('authorization') === `Bearer ${env.STUDIO_KEY}`;

async function flight(q, env) {
  const raw = await q.text(); if (raw.length > 24000) return J({ error: 'too big' }, 413); let b; try { b = JSON.parse(raw); } catch { return J({ error: 'bad json' }, 400); }
  const today = dayNumber(), day = b.day | 0; if (day !== today && !(day === today - 1 && Date.now() % 864e5 >= 0 && dayNumber(Date.now() - 9e5) === day)) return J({ error: 'that day has closed' }, 409);
  if (day > 1 && !(b.v >= 7)) return J({ error: 'old version' }, 409);   // an older copy of the game starts from a different place
  const pid = String(b.pid || ''), score = b.score | 0, name = cleanName(b.name); if (!/^[0-9a-f-]{36}$/.test(pid) || score < 0 || score > 1000 || !HOWS.includes(b.how) || !/^[drDR][A-Za-z0-9+/=]{8,20000}$/.test(b.log || '')) return J({ error: 'bad flight' }, 400); if (!name) return J({ error: 'name' }, 422);
  const now = Date.now(), R = await env.DB.prepare('SELECT COUNT(*) n, MAX(at) last FROM flights WHERE pid=? AND day=?').bind(pid, day).first(); if (R.n >= 300 || (R.last && now - R.last < 4000)) return J({ error: 'slow down' }, 429);
  const title = String(b.title || '').slice(0, 40), had = await env.DB.prepare('SELECT score FROM best WHERE day=? AND pid=?').bind(day, pid).first(), up = !had || score > had.score;
  const ins = await env.DB.prepare('INSERT INTO flights (day,pid,name,score,how,title,log,at) VALUES (?,?,?,?,?,?,?,?)').bind(day, pid, name, score, b.how, title, b.log, now).run(), id = ins.meta.last_row_id;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO best (day,pid,name,score,title,tries,flight,at) VALUES (?1,?2,?3,?4,?5,1,?6,?7) ON CONFLICT(day,pid) DO UPDATE SET name=?3, tries=tries+1, at=CASE WHEN ?4>score THEN ?7 ELSE at END, flight=CASE WHEN ?4>score THEN ?6 ELSE flight END, title=CASE WHEN ?4>score THEN ?5 ELSE title END, score=MAX(score,?4)`).bind(day, pid, name, score, title, id, now),
    env.DB.prepare('INSERT INTO days (day,pilots,flights,crashes) VALUES (?1,?2,1,?3) ON CONFLICT(day) DO UPDATE SET pilots=pilots+?2, flights=flights+1, crashes=crashes+?3').bind(day, had ? 0 : 1, b.how === 'crash' ? 1 : 0)]);
  return J({ ...(await board(env, day, pid)), improved: up, flight: id });
}
// Works a pilot's line on the board out again from the flights on record.
async function tally(env, day, pid) {
  const [b, c] = await env.DB.batch([env.DB.prepare('SELECT id,name,score,title,at FROM flights WHERE day=? AND pid=? ORDER BY score DESC, at LIMIT 1').bind(day, pid), env.DB.prepare('SELECT COUNT(*) n FROM flights WHERE day=? AND pid=?').bind(day, pid)]), f = b.results[0];
  await (f ? env.DB.prepare('INSERT OR REPLACE INTO best (day,pid,name,score,title,tries,flight,at) VALUES (?,?,?,?,?,?,?,?)').bind(day, pid, f.name, f.score, f.title, c.results[0].n, f.id, f.at) : env.DB.prepare('DELETE FROM best WHERE day=? AND pid=?').bind(day, pid)).run();
}
// Friends share a device: a landing can be handed to the pilot who really flew it, and a name can be corrected. Only the device that holds the player number can do either.
async function pilot(q, env, p) {
  let b; try { b = JSON.parse((await q.text()).slice(0, 2000)); } catch { return J({ error: 'bad json' }, 400); } const ID = /^[0-9a-f-]{36}$/, pid = String(b.pid || ''), name = cleanName(b.name); if (!ID.test(pid)) return J({ error: 'bad player' }, 400); if (!name) return J({ error: 'name' }, 422);
  if (p === '/api/rename') { await env.DB.batch(['best', 'flights'].map(t => env.DB.prepare(`UPDATE ${t} SET name=? WHERE pid=?`).bind(name, pid))); return J({ ok: 1, name }); }
  const to = String(b.to || ''); if (!ID.test(to) || to === pid) return J({ error: 'bad player' }, 400); const f = await env.DB.prepare('SELECT day FROM flights WHERE id=? AND pid=?').bind(b.flight | 0, pid).first(); if (!f) return J({ error: 'none' }, 404); if (f.day !== dayNumber()) return J({ error: 'that day has closed' }, 409);
  await env.DB.prepare('UPDATE flights SET pid=?, name=? WHERE id=?').bind(to, name, b.flight | 0).run(); await tally(env, f.day, pid); await tally(env, f.day, to); await env.DB.prepare('UPDATE days SET pilots=(SELECT COUNT(*) FROM best WHERE day=?1) WHERE day=?1').bind(f.day).run(); return J(await board(env, f.day, to));
}
async function board(env, day, pid, n = 50) {
  const [d, t, me] = await env.DB.batch([env.DB.prepare('SELECT pilots,flights,crashes FROM days WHERE day=?').bind(day), env.DB.prepare('SELECT name,score,title,tries,pid,EXISTS(SELECT 1 FROM pass_on o JOIN passes s ON s.code=o.code AND s.ok=1 WHERE o.pid=best.pid) pass FROM best WHERE day=? AND score>0 ORDER BY score DESC, at LIMIT ?').bind(day, n), env.DB.prepare('SELECT name,score,at FROM best WHERE day=? AND pid=?').bind(day, pid || '')]);
  const o = { day, pilots: 0, flights: 0, crashes: 0, ...(d.results[0] || {}), top: t.results.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, title: r.title, tries: r.tries, ...(r.pass && { pass: 1 }), you: !!pid && r.pid === pid })) }, m = me.results[0];
  if (m) { const k = await env.DB.prepare('SELECT COUNT(*) n FROM best WHERE day=?1 AND (score>?2 OR (score=?2 AND at<?3))').bind(day, m.score, m.at).first(); o.you = { rank: k.n + 1, name: m.name, score: m.score }; } return o;
}
export default {
  async fetch(q, env) {
    const u = new URL(q.url), p = u.pathname; if ((p === '/privacy' || p === '/terms') && isOpen(env)) return new Response(legal(p, env.CONTACT), { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'public, max-age=300' } }); if (!p.startsWith('/api/')) return env.ASSETS.fetch(q); if (q.method === 'OPTIONS') return new Response(null, { headers: H });
    try {
      if (p === '/api/flight' && q.method === 'POST') return await flight(q, env); if ((p === '/api/move' || p === '/api/rename') && q.method === 'POST') return await pilot(q, env, p); let m; if (p === '/api/shop' || p.startsWith('/api/shop/')) return await shop(q, env, p, J);
      if ((p === '/api/save' || p === '/api/load') && q.method === 'POST') { const raw = await q.text(); if (raw.length > 60000) return J({ error: 'too big' }, 413); let b; try { b = JSON.parse(raw); } catch { return J({ error: 'bad json' }, 400); } if (!/^[A-HJ-NP-Z2-9]{12}$/.test(b?.code || '')) return J({ error: 'bad code' }, 400);   // the code is the only key to a save
        if (p === '/api/load') { const r = await env.DB.prepare('SELECT data,at FROM saves WHERE code=?').bind(b.code).first(); return r ? J(r, 200, { 'cache-control': 'no-store' }) : J({ error: 'none' }, 404); }
        if (typeof b.data !== 'string' || b.data[0] !== '{') return J({ error: 'bad save' }, 400); await env.DB.prepare('INSERT INTO saves (code,data,at) VALUES (?1,?2,?3) ON CONFLICT(code) DO UPDATE SET data=?2, at=?3').bind(b.code, b.data, Date.now()).run(); return J({ ok: 1 }); }
      if (m = p.match(/^\/api\/day\/(\d+)$/)) { const d = +m[1]; if (d > dayNumber()) return J({ error: 'not yet' }, 404); const pid = u.searchParams.get('pid'); return J(await board(env, d, pid), 200, { 'cache-control': pid ? 'no-store' : 'public, max-age=20' }); }
      // ---- the video studio's private door ----
      if (m = p.match(/^\/api\/studio\/(\d+)$/)) { if (!auth(q, env)) return J({ error: 'no' }, 401); const d = +m[1];
        if (q.method === 'GET') { const lim = Math.min(400, +u.searchParams.get('n') || 250); const [day, top, rest] = await env.DB.batch([env.DB.prepare('SELECT * FROM days WHERE day=?').bind(d), env.DB.prepare('SELECT f.id,b.name,f.score,f.how,f.title,f.log FROM best b JOIN flights f ON f.id=b.flight WHERE b.day=? AND f.log IS NOT NULL ORDER BY b.score DESC, b.at LIMIT 60').bind(d), env.DB.prepare('SELECT id,name,score,how,title,log FROM flights WHERE day=? AND log IS NOT NULL ORDER BY (id*7919)%10007 LIMIT ?').bind(d, lim)]); const s = new Set(top.results.map(f => f.id)); return J({ day: d, ...(day.results[0] || {}), flights: [...top.results, ...rest.results.filter(f => !s.has(f.id))].slice(0, lim), total: day.results[0]?.flights || 0 }); }
        if (q.method === 'POST') { const { bad = [] } = await q.json(); for (const id of bad.slice(0, 50)) { const f = await env.DB.prepare('SELECT day,pid FROM flights WHERE id=?').bind(id | 0).first(); if (f) await env.DB.batch([env.DB.prepare('DELETE FROM best WHERE day=? AND pid=?').bind(f.day, f.pid), env.DB.prepare('DELETE FROM flights WHERE id=?').bind(id | 0)]); } return J({ removed: bad.length }); } }
      return J({ error: 'not found' }, 404);
    } catch (e) { console.error(e); return J({ error: 'server' }, 500); }
  },
  async scheduled(_, env) { const d = dayNumber(); await env.DB.prepare('UPDATE flights SET log=NULL WHERE day<? AND log IS NOT NULL').bind(d - 14).run(); await env.DB.prepare('DELETE FROM saves WHERE at<?').bind(Date.now() - 400 * 864e5).run(); },  // keep two weeks of recordings
};

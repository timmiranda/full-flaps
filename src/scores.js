// The pilot's record: logbook, career and settings. Saved on this device after every landing, and online if the server is there.
const K = 'fullflaps.v1', OLD = 'shortfinal.v1', AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let mem = null, timer = 0; const API = globalThis.SF_API ?? '';
const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(K) || localStorage.getItem(OLD)); } catch { } return mem = { days: {}, tries: 0, crashes: 0, set: {}, ...(mem || {}) }; };
const local = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch { } };
const save = () => { load().at = Date.now(); local(); if (mem.code) { clearTimeout(timer); timer = setTimeout(push, 2500); } };
const call = async (path, body) => { const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }); if (!(r.headers.get('content-type') || '').includes('json')) throw new Error('offline'); return [r.status, await r.json()]; };
async function push() { clearTimeout(timer); timer = 0; const m = load(); try { const [s] = await call('/api/save', { code: m.code, data: JSON.stringify(m) }); book.cloud = s === 200 ? 'saved' : 'error'; } catch { book.cloud = 'offline'; } book.onsave?.(); }
const mint = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), v => AB[v & 31]).join('');
export const book = {
  cloud: '', get: () => load(), day: (n) => load().days[n], save,
  record(day, r) { const b = load(); b.tries++; if (r.how === 'crash') b.crashes++; if (day) { const d = b.days[day] = b.days[day] || { best: -1, tries: 0, first: r.total }; d.tries++; if (r.total > d.best) { d.best = r.total; d.title = r.title; r.isBest = d.tries > 1; } } if (!b.code) b.code = mint(); save(); },
  async sync() { const b = load(); b.code ||= mint(); b.at = Date.now(); local(); await push(); return book.cloud === 'saved' ? b.code : ''; },
  streak(today) { const d = load().days; let n = 0, k = d[today]?.best > 0 ? today : today - 1; while (d[k]?.best > 0) { n++; k--; } return n; },
  setting(k, v) { const b = load(); if (v === undefined) return b.set[k]; b.set[k] = v; save(); },
  flush() { if (timer) push(); },
  // Picks up a newer save made on another device. Returns true if this one changed.
  async pull(code) { const m = load(), c = (code || m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 12) return code ? 'bad' : false; let s, b; try { [s, b] = await call('/api/load', { code: c }); } catch { return code ? 'offline' : false; } if (s !== 200) return code ? 'none' : false; let d; try { d = JSON.parse(b.data); } catch { return 'none'; } if (!d?.days || !d.set) return 'none'; book.cloud = 'saved'; if (!code && !(d.at > (m.at || 0))) return false; mem = { ...d, code: c }; local(); return true; },
};
globalThis.addEventListener?.('pagehide', () => book.flush());

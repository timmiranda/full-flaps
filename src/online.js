// Talks to the leaderboard server. If there isn't one, the game quietly plays offline.
import { book } from './scores.js';
import { VERSION } from './flightlog.js';
const API = window.SF_API ?? ''; let up = null;
export const pid = () => { let p = book.setting('pid'); if (!p) { p = newId(); book.setting('pid', p); } return p; };
// Everyone who has flown on this device. Each has a player number of their own, so each has their own line on the leaderboard.
const crew = () => { const l = book.setting('crew') || [], n = book.setting('name'), p = book.setting('pid'); if (n && p && !l.some(c => c.pid === p)) { l.push({ name: n, pid: p }); book.setting('crew', l); } return l; };
const newId = () => crypto.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
const get = async (u, o) => { const r = await fetch(API + u, { ...o, signal: AbortSignal.timeout?.(9000) }); if (!(r.headers.get('content-type') || '').includes('json')) throw new Error('offline'); return [r.status, await r.json()]; };
export const online = { get up() { return up; }, name: () => book.setting('name') || '',
  async day(n) { try { const [s, b] = await get(`/api/day/${n}?pid=${pid()}`); up = s < 500; return s === 200 ? b : null; } catch { up = false; return null; } },
  async send(day, r, log) { try { const [s, b] = await get('/api/flight', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: VERSION, day, pid: pid(), name: online.name(), score: r.total, how: r.how, title: r.title, log }) }); return { s, ...b }; } catch { return { s: 0 }; } },
  crew,
  // hand the controls to someone: a name already on this device picks that pilot, a new one adds them
  fly(name) { name = name.trim(); const l = crew(); let c = l.find(c => c.name.toLowerCase() === name.toLowerCase()); if (!c) { c = { name, pid: l.length ? newId() : pid() }; l.push(c); if (l.length > 12) l.splice(l.findIndex(x => x !== c), 1); book.setting('crew', l); } book.setting('pid', c.pid); book.setting('name', c.name); },
  drop(p) { book.setting('crew', crew().filter(c => c.pid !== p)); },
  async move(flight, from) { return tell('/api/move', { flight, pid: from, to: pid(), name: online.name() }); },
  async rename(name) { const a = await tell('/api/rename', { pid: pid(), name }); if (a.s === 200) { const l = crew(); for (const c of l) if (c.pid === pid()) c.name = a.name; book.setting('crew', l); book.setting('name', a.name); } return a; } };
const tell = async (u, o) => { try { const [s, b] = await get(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }); return { s, ...b }; } catch { return { s: 0 }; } };

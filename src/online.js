// Talks to the leaderboard server. If there isn't one, the game quietly plays offline.
import { book } from './scores.js';
import { VERSION } from './flightlog.js';
const API = window.SF_API ?? ''; let up = null;
export const pid = () => { let p = book.setting('pid'); if (!p) { p = crypto.randomUUID?.() || 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); book.setting('pid', p); } return p; };
const get = async (u, o) => { const r = await fetch(API + u, { ...o, signal: AbortSignal.timeout?.(9000) }); if (!(r.headers.get('content-type') || '').includes('json')) throw new Error('offline'); return [r.status, await r.json()]; };
export const online = { get up() { return up; }, name: () => book.setting('name') || '',
  async day(n) { try { const [s, b] = await get(`/api/day/${n}?pid=${pid()}`); up = s < 500; return s === 200 ? b : null; } catch { up = false; return null; } },
  async send(day, r, log) { try { const [s, b] = await get('/api/flight', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: VERSION, day, pid: pid(), name: online.name(), score: r.total, how: r.how, title: r.title, log }) }); return { s, ...b }; } catch { return { s: 0 }; } } };

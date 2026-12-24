// The Captain's Pass on the player's side: buying it, bringing it to another device, and remembering it.
import { book } from './scores.js';
import { pid } from './online.js';
const API = window.SF_API ?? '', native = !!window.Capacitor; let info = null;
const owner = () => { let p = book.setting('passPid'); if (!p) { p = pid(); if (book.setting('order') || book.setting('pass')) book.setting('passPid', p); } return p; };   // the pass stays with the pilot who bought it, not with everyone who borrows the device
const post = async (p, b) => { try { const r = await fetch(API + '/api/shop/' + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid: owner(), ...b }), signal: AbortSignal.timeout?.(15000) }); return { s: r.status, ...(await r.json()) }; } catch { return { s: 0 }; } };
const keep = (r) => { if (r.code) { book.setting('pass', r.code); book.setting('order', ''); return true; } if (r.s === 410 || r.s === 404) book.setting('pass', ''); return false; };
export const pass = {
  get on() { return !!book.setting('pass'); }, get code() { return book.setting('pass') || ''; }, get info() { return info; }, get show() { return this.on || !!info?.open && !native; },   // app stores have their own rules for selling, so the apps don't offer it
  async start() { try { const r = await fetch(API + '/api/shop'); if (r.ok && (r.headers.get('content-type') || '').includes('json')) info = await r.json(); } catch { }
    const u = new URL(location.href), id = u.searchParams.get('pass') || book.setting('order'); let got = ''; if (u.searchParams.has('pass')) { u.searchParams.delete('pass'); history.replaceState(null, '', u); if (id) book.setting('order', id); }
    if (id && !this.on) got = keep(await post('claim', { id })) ? 'new' : ''; else if (this.on) keep(await post('check', { code: this.code })); return got; },
  async buy() { const r = await post('buy'); if (!r.url) return false; book.setting('order', r.id); book.setting('passPid', pid()); location.href = r.url; return true; },
  async restore(code) { const r = await post('check', { code }); return keep(r) ? 'ok' : r.s === 409 ? 'That pass is already on six devices.' : r.s === 410 ? 'That pass was refunded.' : r.s ? 'No pass found for that code.' : "Can't reach the server right now."; } };

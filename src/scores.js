// Logbook kept on this device. The worldwide board is in online.js.
const K = 'fullflaps.v1', OLD = 'shortfinal.v1'; let mem = null;
const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(K) || localStorage.getItem(OLD)); } catch { } return mem = { days: {}, tries: 0, crashes: 0, set: {}, ...(mem || {}) }; };
const save = () => { try { localStorage.setItem(K, JSON.stringify(mem)); } catch { } };
export const book = {
  get: () => load(), day: (n) => load().days[n],
  record(day, r) { const b = load(); b.tries++; if (r.how === 'crash') b.crashes++; if (day) { const d = b.days[day] = b.days[day] || { best: -1, tries: 0, first: r.total }; d.tries++; if (r.total > d.best) { d.best = r.total; d.title = r.title; r.isBest = d.tries > 1; } } save(); },
  streak(today) { const d = load().days; let n = 0, k = d[today]?.best > 0 ? today : today - 1; while (d[k]?.best > 0) { n++; k--; } return n; },
  setting(k, v) { const b = load(); if (v === undefined) return b.set[k]; b.set[k] = v; save(); },
};

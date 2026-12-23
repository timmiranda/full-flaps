// The throttle on screen, marked like the one in each cockpit, with the engine gauge that pilot would read.
// marks: [lever position, label]. A mark with a third value 1 is a detent: the lever clicks into it.
const pct = (v) => Math.round(v), n1 = (u) => `N1 ${pct(24 + 72 * u ** .8)}%`, rpm = (u) => `RPM ${pct(62 + 38 * u ** .7)}%`;
const AIRBUS = [[1, 'TOGA', 1], [.85, 'FLX MCT', 1], [.7, 'CL', 1], [0, 'IDLE', 1]], BOEING = [[1, 'MAX'], [0, 'IDLE', 1]];
// Reverse sits below idle: the bottom of the slot on planes that have it. The lever runs from 1 (full) to 0 (idle) to -1 (full reverse).
export const zone = (f) => f.rev ? .25 : 0, posOf = (l, z) => l >= 0 ? z + (1 - z) * l : z * (1 + l), leverOf = (p, z) => p >= z ? (p - z) / (1 - z) : p / z - 1;
const RV = { commuter: [[-1, 'MAX REV'], [-.45, 'REV']], airlifter: [[-1, 'MAX REV'], [-.45, 'REV IDLE', 1]], sst: [[-1, 'REVERSE']], narrow: [[-1, 'MAX REV', 1], [-.45, 'REV IDLE', 1]], super: [[-1, 'MAX REV', 1], [-.45, 'REV 2+3', 1]] }, RVD = [[-1, 'MAX REV'], [-.45, 'REV IDLE', 1]];
export const AB = { fighter: .8, carrierjet: .8, sst: .88 };   // where the afterburner lights
export const QUAD = {
  trainer: { cls: 'knob', n: 1, marks: [[1, 'OPEN'], [0, 'IDLE', 1]], read: (u) => `${Math.round((750 + 1900 * u) / 10) * 10} RPM` },
  classic: { cls: 'knob', n: 1, marks: [[1, 'OPEN'], [0, 'IDLE', 1]], read: (u) => `${Math.round((700 + 1850 * u) / 10) * 10} RPM` },
  commuter: { cls: 'black', n: 2, marks: [[1, 'MAX'], [.85, 'RATING', 1], [0, 'FLT IDLE', 1]], read: (u) => `TRQ ${pct(4 + 96 * u ** 1.4)}%` },
  bizjet: { cls: 'white', n: 2, marks: [[1, 'T/O', 1], [.72, 'CLB', 1], [0, 'IDLE', 1]], read: n1 },
  narrow: { cls: 'grey', n: 2, marks: AIRBUS, read: n1 }, super: { cls: 'grey', n: 4, marks: AIRBUS, read: (u) => `THR ${pct(100 * u ** 1.6)}%` },
  wide: { cls: 'white', n: 2, marks: BOEING, read: n1 }, jumbo: { cls: 'white', n: 4, marks: BOEING, read: n1 },
  airlifter: { cls: 'black', n: 4, marks: [[1, 'MAX'], [.82, 'TRT', 1], [0, 'IDLE', 1]], read: (u) => `EPR ${(1 + .58 * u ** 1.5).toFixed(2)}` },
  wing: { cls: 'mil', n: 4, marks: [[1, 'MIL', 1], [0, 'IDLE', 1]], read: rpm }, attack: { cls: 'mil', n: 2, marks: [[1, 'MAX', 1], [0, 'IDLE', 1]], read: rpm },
  fighter: { cls: 'mil', n: 1, ab: .8, marks: [[1, 'MAX AB'], [.8, 'MIL', 1], [0, 'IDLE', 1]], read: rpm }, carrierjet: { cls: 'mil', n: 2, ab: .8, marks: [[1, 'MAX'], [.8, 'MIL', 1], [0, 'IDLE', 1]], read: rpm },
  sst: { cls: 'white', n: 4, ab: .88, marks: [[1, 'MAX'], [.88, 'REHEAT', 1], [0, 'IDLE', 1]], read: (u) => `N2 ${pct(58 + 44 * u ** .8)}%` },
  orbiter: { cls: 'mil', n: 1, sb: 1, marks: [[1, 'CLOSE', 1], [.5, '50'], [0, 'OPEN', 1]], read: (u, l) => `SPDBRK ${pct(100 - l * 100)}%` } };
export function quadrant(f, box) {
  const z = zone(f), q = { ...QUAD[f.id], z }; if (z) q.marks = [...q.marks, ...(RV[f.id] || RVD)]; const sc = box.querySelector('#thrS'), k = box.querySelector('#thrK'); box.className = 'q-' + q.cls; sc.replaceChildren();
  const el = (c, t) => { const e = document.createElement('div'); e.className = c; if (t) e.textContent = t; return e; };
  if (q.ab) { const a = el('ab'); a.style.bottom = posOf(q.ab, q.z) * 100 + '%'; sc.append(a); }
  if (z) { const r = el('rz'); r.style.height = z * 100 + '%'; sc.append(r); } for (let i = 0; i <= 20; i++) { const t = el(i % 5 ? 'tk' : 'tk big'); t.style.bottom = posOf(i / 20, z) * 100 + '%'; sc.append(t); } if (q.sb) { const c = el('cmd'); c.id = 'sbC'; sc.append(c); }
  for (const [p, t] of q.marks) { const e = el('mk', t); e.style.bottom = posOf(p, z) * 100 + '%'; if (p < 0) e.classList.add('rev'); sc.append(e); }
  k.replaceChildren(...Array.from({ length: q.n }, () => el('hd'))); return q; }
// The lever settles into a detent when it comes close. Returns the new position, and says when it clicked.
export function detent(q, from, to, click) { for (const [p, , d] of q.marks) if (d) { if (Math.abs(to - p) < .022) { if (Math.abs(from - p) > .001) click(); return p; } if ((from - p) * (to - p) < 0) click(); } return to; }

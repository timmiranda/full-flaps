// The sea, as numbers. The water you see, the ship that rides on it and the deck the jet lands on all come from this one list of waves.
const D = Math.PI / 180, TAU = Math.PI * 2;
export const seaState = (wx) => wx.storm ? 2.1 : wx.id === 'windy' ? 1.7 : wx.rain ? 1.35 : wx.fog ? .45 : 1;
// length m, height m (half, crest to trough), direction off the wind
const SEA = [[128, .95, .1], [79, .6, -.35], [47, .38, .5], [29, .25, -.7], [18, .155, .28], [11, .098, -1.05], [6.7, .06, .85], [4.1, .036, -.2]], SWELL = [[330, 1.15, .22], [205, .75, -.42]];
export const SPEED = 12;   // the ship steams ahead at 23 knots
export function waves(deep, st, windOff) { const sw = (deep ? 1 : .3) * st, wa = windOff * D * .6; return [...SEA, ...(deep ? SWELL : [])].map(([l, a, d], i) => { const k = TAU / l, q = wa + d; return { x: Math.sin(q) * k, z: Math.cos(q) * k, a: a * (i > 7 ? .55 + .45 * st : sw), w: Math.sqrt(9.81 * k), l, ph: i * 1.7 }; }); }
// How a 320 m hull answers those waves. Short ones average out along its length; the long swell lifts it, pitches it and rolls it.
export const SHIP = { L: 320, x: -4, z: -165, B: 41 };
export function shipMotion(wv, t, o = {}) {
  let y = 0, p = 0, r = 0; const L = SHIP.L; for (const w of wv) { if (w.l < 60) continue; const f = w.x * SHIP.x + w.z * (SHIP.z - SPEED * t) - w.w * t + w.ph, u = w.z * L / 2, s = Math.sin(f), c = Math.cos(f), b = w.x * SHIP.B / 2, bs = Math.abs(b) < 1e-4 ? 1 : Math.sin(b) / b, lim = Math.abs(u) < .02;
    y += w.a * s * (lim ? 1 : Math.sin(u) / u) * bs; p += w.a * c * (lim ? w.z : 24 * (Math.sin(u) - u * Math.cos(u)) / (w.z * w.z * L * L * L)) * bs; r += w.a * c * w.x * .55; }
  o.y = y; o.p = p; o.r = r; return o; }   // y: lift m, p: slope toward the stern, r: slope to starboard
export const deckRise = (m, x, z) => m.y + m.p * (z - SHIP.z) + m.r * (x - SHIP.x);
// The four wires, stern to bow, in metres past the ramp. The hook tip trails the main wheels, so wheels in the zone put it down between 2 and 3.
export const WIRES = [-48, -60, -72, -84], ZONE = [-65.5, -78.5], HOOK = [0, -1.9, 7.4];
// How hard the arresting engine pulls along its run-out: up fast, then easing. The area under it is 1.
export const pull = (u) => u >= 1 ? 1.1 : 1.36 * Math.min(1, u / .09) * (1 - .46 * u);

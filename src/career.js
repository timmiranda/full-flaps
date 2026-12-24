// The pilot career: pay, bank, ranks, missions, paint shop. Game money only, and it never buys points.
import { book } from './scores.js'; import { FLEET } from './data.js';
export const RATE = { trainer: 300, classic: 300, commuter: 550, bizjet: 700, narrow: 800, wide: 1100, jumbo: 1300, super: 1500, airlifter: 1000, wing: 1400, fighter: 1200, attack: 1000, carrierjet: 1800, orbiter: 2500, sst: 1800 };   // full pay for a perfect daily landing
export const RANKS = [['Student Pilot', 0], ['Private Pilot', 1000], ['Commercial Pilot', 4000], ['First Officer', 12000], ['Captain', 30000], ['Senior Captain', 70000], ['Chief Pilot', 160000]];
export const MODES = { rookie: { name: 'Rookie', note: 'Forgiving landings, all the helpers. Crashes are free. Score 15% lower, pay 70%.', pay: .7 }, pilot: { name: 'Pilot', note: 'The normal game. Turn helpers on or off in Settings.', pay: 1 }, ace: { name: 'Ace', note: 'No autothrottle, no flight assist, no gates. Double pay.', pay: 2 } };
const WX = { windy: ['Crosswind', .3], storm: ['Thunderstorm', .4], fog: ['Fog', .3], snow: ['Snow', .2], rain: ['Heavy rain', .15] };
// lv: start (0 lined up, 1 offset, 2 wide). need: score to pass. dead: the engine quits. rank: index in RANKS.
export const MISSIONS = [
  { id: 'solo', name: 'First solo', note: 'The Kestrel into Queenstown, between the mountains.', rank: 0, sc: ['trainer', 'queenstown', 'clear', 'afternoon', 11], lv: 1, need: 700, pay: 800 },
  { id: 'glide', name: 'Dead stick', note: 'The engine has quit. You get one glide, so use the height well.', rank: 1, sc: ['trainer', 'orlando', 'scattered', 'golden', 7], lv: 0, dead: 1, high: 150, need: 500, pay: 2000 },
  { id: 'fog', name: 'Out of the fog', note: 'You can see about half a mile at London. Trust your instruments.', rank: 1, sc: ['narrow', 'london', 'fog', 'dawn', 21], lv: 1, need: 650, pay: 2500 },
  { id: 'cross', name: 'Crosswind king', note: 'A jumbo, a gale from the side and snow on the hills.', rank: 2, sc: ['jumbo', 'hokkaido', 'windy', 'day', 5], lv: 1, need: 680, pay: 4000 },
  { id: 'trap', name: 'Night trap', note: 'A storm, a dark sea and a moving deck. Catch any wire.', rank: 3, sc: ['carrierjet', 'carrier', 'storm', 'night', 9], lv: 0, need: 600, pay: 7000 },
  { id: 'beach', name: 'Beach postcard', note: 'The Aurora over Maho Beach at sunset, from way out wide.', rank: 3, sc: ['sst', 'maarten', 'scattered', 'sunset', 13], lv: 2, need: 700, pay: 7000 },
  { id: 'heavy', name: 'Heavy weather', note: 'Five hundred seats, a thunderstorm and a mile-high runway.', rank: 4, sc: ['super', 'denver', 'storm', 'night', 17], lv: 2, need: 650, pay: 12000 },
  { id: 'reentry', name: 'Night glider', note: 'Bring the shuttle home in the dark. No engines, no second try.', rank: 5, sc: ['orbiter', 'spaceport', 'clear', 'night', 31], lv: 1, need: 700, pay: 25000 }];
// Paint works on every aircraft. base: body colour, a and b: the two trim colours.
export const PAINT = {
  factory: { name: 'Factory', cost: 0 }, blaze: { name: 'Blaze', cost: 1500, base: '#f6f4ef', a: '#ff5a1f', b: '#1b2830' }, arctic: { name: 'Arctic', cost: 2500, base: '#eef6fa', a: '#2aa9e0', b: '#0b4f8a' }, rose: { name: 'Rosé', cost: 4000, base: '#f6c9d3', a: '#c2305c', b: '#7a1f3d' },
  green: { name: 'Racing green', cost: 6000, base: '#1f4d3a', a: '#e8d9a0', b: '#c9a441' }, midnight: { name: 'Midnight', cost: 9000, base: '#18222e', a: '#19f0d0', b: '#3d6f8f' }, cherry: { name: 'Cherry', cost: 12000, base: '#a8172a', a: '#ffffff', b: '#1b1b1f' }, house: { name: 'Full Flaps', cost: 20000, base: '#ff5a1f', a: '#ffffff', b: '#13242b' }, gold: { name: 'Solid gold', cost: 60000, base: '#d8a531', a: '#6b4a10', b: '#2b2110' },
  // comes with the Captain's Pass: looks only, never an advantage
  p_captain: { name: 'Captain', cost: 0, pass: 1, base: '#0f1a24', a: '#e0b54a', b: '#f4efe2' }, p_dusk: { name: 'Dusk', cost: 0, pass: 1, base: '#5b3f8c', a: '#ff8a4c', b: '#ffd9a0' }, p_reef: { name: 'Reef', cost: 0, pass: 1, base: '#0f7f86', a: '#ffd23f', b: '#f2fbfa' }, p_ember: { name: 'Ember', cost: 0, pass: 1, base: '#22191a', a: '#ff4b1f', b: '#ffb02e' } };
export const EXTRAS = { s_white: { name: 'White wingtip smoke', cost: 2000, slot: 'smoke', col: 0xffffff }, s_orange: { name: 'Orange wingtip smoke', cost: 5000, slot: 'smoke', col: 0xff6a2a }, s_teal: { name: 'Turquoise wingtip smoke', cost: 5000, slot: 'smoke', col: 0x19f0d0 }, g_teal: { name: 'Turquoise gates', cost: 1500, slot: 'gates', col: 0x19f0d0 }, g_gold: { name: 'Golden gates', cost: 8000, slot: 'gates', col: 0xffc23a }, p_smoke: { name: 'Violet wingtip smoke', cost: 0, pass: 1, slot: 'smoke', col: 0xa06bff }, p_gates: { name: 'Violet gates', cost: 0, pass: 1, slot: 'gates', col: 0xa06bff } };
export const cash = (n) => '$' + Math.round(n).toLocaleString('en-US');
const C = () => { const b = book.get(); return b.career ||= { bank: 0, earned: 0, own: ['factory'], paint: 'factory', on: {}, missions: {}, paid: {}, slips: [] }; };
export const career = {
  get: C, rank() { const e = C().earned; let i = 0; while (RANKS[i + 1] && e >= RANKS[i + 1][1]) i++; const next = RANKS[i + 1]; return { i, name: RANKS[i][0], next: next?.[0], left: next ? next[1] - e : 0, k: next ? (e - RANKS[i][1]) / (next[1] - RANKS[i][1]) : 1 }; },
  // Works out the pay slip for a landing and puts the money in the bank. kind: daily | past | free | mission
  pay({ r, sc, kind, mission, mode, streak }) {
    const c = C(), base = RATE[sc.plane], before = this.rank().i, lines = [], out = { lines, total: 0 }, M = MODES[mode] || MODES.pilot;
    if (r.how === 'crash') { const fix = mode === 'rookie' ? 0 : Math.min(c.bank, Math.round(base * .15 / 10) * 10); c.bank -= fix; lines.push(mode === 'rookie' ? ['Repairs', 'covered'] : ['Repairs', fix ? '-' + cash(fix) : cash(0)]); out.total = 0 - fix; book.save(); return out; }
    if (!r.total) return out;
    if (kind === 'mission') { const win = r.total >= mission.need, first = win && !c.missions[mission.id]; if (win) c.missions[mission.id] = Math.max(c.missions[mission.id] || 0, r.total); out.mission = win ? 'done' : 'short'; const p = first ? mission.pay : win ? mission.pay * .1 : 0; if (p) lines.push([first ? 'Mission complete' : 'Flown again', cash(p)]); out.total = p; }
    else {
      const scale = kind === 'daily' ? 1 : kind === 'past' ? .5 : .2, bonus = []; let g = base * scale * r.total / 1000; lines.push([kind === 'daily' ? 'Landing' : kind === 'past' ? 'Past flight, half rate' : 'Practice rate', cash(g)]);
      if (sc.plane === 'carrierjet' ? r.wire === 3 : r.touch?.fpm <= 130) bonus.push([sc.plane === 'carrierjet' ? 'Three wire' : 'Smooth touchdown', .25]); if (WX[sc.weather]) bonus.push(WX[sc.weather]); if (sc.time === 'night') bonus.push(['Night', .15]); if (kind === 'daily' && streak > 1) bonus.push([`${streak}-day streak`, Math.min(.5, streak * .05)]);
      let k = 1; for (const [n, v] of bonus) { k += v; lines.push([n, '+' + cash(g * v)]); } g *= k; if (M.pay !== 1) lines.push([M.name, `x${M.pay}`]); g = Math.round(g * M.pay);
      if (kind !== 'free') { const had = c.paid[sc.day] || 0; if (g <= had) { lines.push(['Already paid for a better one', cash(0)]); g = 0; } else { if (had) lines.push(['Paid earlier', '-' + cash(had)]); c.paid[sc.day] = g; g -= had; } }
      out.total = g; }
    this.give(out.total, 1); if (out.total > 0) { c.slips.unshift({ p: sc.plane, k: kind === 'mission' ? mission.name : kind, s: r.total, m: out.total, t: Date.now() }); c.slips.length = Math.min(c.slips.length, 12); } const now = this.rank(); if (now.i > before) out.promoted = now.name; book.save(); return out; },
  give(n) { const c = C(); c.bank += n; c.earned += n; book.save(); },
  buy(id, cost) { const c = C(); if (c.own.includes(id)) return true; if (c.bank < cost) return false; c.bank -= cost; c.own.push(id); book.save(); return true; },
};
// Repaints a finished aircraft: whites and greys take the body colour, warm and cool trims take the two accents, dark glass and tyres stay.
export function repaint(root, P) {
  if (!P?.base) return; const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), B = hex(P.base), A = hex(P.a), D = hex(P.b), seen = new Set();
  const map = (r, g, b, ref) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, l = (r * .3 + g * .59 + b * .11); if (sat > .32 && mx > 45) { const T = r >= b ? A : D, k = Math.min(1.12, .72 + mx / 640); return [T[0] * k, T[1] * k, T[2] * k]; } if (l < 62) return null; const k = Math.min(1.1, l / ref); return [B[0] * k, B[1] * k, B[2] * k]; };
  root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { if (seen.has(m) || m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial || !m.color) continue; seen.add(m); const c = m.map?.image;
    if (c?.getContext) { const k = c.getContext('2d'), d = k.getImageData(0, 0, c.width, c.height), a = d.data, h = new Uint32Array(32); for (let i = 0; i < a.length; i += 388) { const l = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; if (l > 62) h[l >> 3]++; } let ref = 240, n = 0; h.forEach((v, i) => { if (v > n) { n = v; ref = i * 8 + 4; } }); for (let i = 0; i < a.length; i += 4) { const q = map(a[i], a[i + 1], a[i + 2], ref); if (q) { a[i] = q[0]; a[i + 1] = q[1]; a[i + 2] = q[2]; } } k.putImageData(d, 0, 0); m.map.needsUpdate = true; }
    else if (!m.map && !(m.metalness > .5)) { const s = m.color.getHex('srgb'), q = map(s >> 16 & 255, s >> 8 & 255, s & 255, 235); if (q) m.color.setRGB(...q.map(v => Math.min(1, v / 255)), 'srgb'); } } }); }
export const planeName = (id) => FLEET[id].name;

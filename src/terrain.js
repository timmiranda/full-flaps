// Ground shape. No rendering, so the server-side checks and video maker use the same hills as the game.
import { rng } from './data.js'; import { WET } from './landmask.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const P = new Uint8Array(512); { const r = rng(99), a = [...Array(256).keys()]; for (let i = 255; i; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
export const vn = (x, y, w = 256) => { const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), h = (a, b) => P[P[((a % w) + w) % w] + ((b % w) + w) % w] / 255; return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
export const fbm = (x, y, o = 5) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
export const ridge = (x, y, o = 6) => { let a = .5, s = 0, p = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); s += a * n * n * p; p = n; x = x * 2.07 + 31; y = y * 2.07 + 11; a *= .5; } return s; };
export function heightField(s) {           // ground height in metres; the airfield itself is always 0
  if (s.carrier) return () => -60;
  if (s.sat && WET[s.id]) { const N = 256, R = 15500, b = Uint8Array.from(atob(WET[s.id]), c => c.charCodeAt(0)); return (x, z) => { if (Math.abs(x) < s.W / 2 + 60 && z < 420 && z > -s.L - 420) return 0; const i = Math.floor((x + R) / (2 * R) * N), j = Math.floor((z + s.L / 2 + R) / (2 * R) * N); if (i < 0 || j < 0 || i >= N || j >= N) return -14; const k = j * N + i; return b[k >> 3] >> (k & 7) & 1 ? -14 : 0; }; }   // real coastline, one bit per 121 m
  const L = s.L, A = s.amp, seaward = s.water;
  return (x, z) => {
    const cz = clamp(z, -L - 500, 5200), dx = Math.max(0, Math.abs(x) - (z > 400 ? 260 : 330)), dz = Math.abs(z - cz), d = Math.hypot(dx, dz);
    let h = 0; const near = ss(150, 1400, d);
    if (A) { const f = s.far ? ss(5500, 11000, Math.max(d, -x > 0 ? d : d * .4)) : s.biome === 'fields' ? near : ss(s.biome === 'alpine' ? 500 : 900, s.biome === 'alpine' ? 3600 : 5200, d); h = A * f * (s.biome === 'fields' ? fbm(x / 2100, z / 2100, 3) : (.25 + ridge(x / 5200 + 3, z / 5200 + 7, 6) * 1.1)) + near * fbm(x / 420, z / 420, 4) * (s.biome === 'desert' ? 9 : 16); } else h = near * (fbm(x / 500, z / 500, 3) * 5 - 1.4);
    if (s.lakes) { const k = fbm(x / 900 + 40, z / 900, 3); h = lerp(h, -4, near * ss(.56, .62, k)); }
    h += 2.3 * ss(20, 220, Math.hypot(Math.max(0, Math.abs(x) - 330), Math.abs(z - clamp(z, -L - 420, s.water === 'approach' ? 240 : 420))));
    const w = (fbm(x / 700, z / 700, 4) - .45) * 420; let sea = 0;
    if (seaward === 'approach') sea = ss(300, 480, z + w * .3) * (s.biome === 'snow' ? 1 - ss(2600, 4600, Math.abs(x) + w) : 1); else if (seaward === 'right') sea = ss(700, 1000, x + w) * (s.biome === 'tundra' ? 1 : 1 - ss(3200, 4400, x + w)); else if (seaward === 'sides') sea = Math.max(ss(620, 900, Math.abs(x) + w), ss(900, 1200, z + w)) * (x < -3000 ? .0 + ss(.5, .56, fbm(x / 1500, z / 1500, 3)) : 1) ;
    return sea ? lerp(h, -14, sea) : h;
  };
}


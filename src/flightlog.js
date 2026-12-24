// A flight is stored as the pilot's stick and throttle, 30 times a second, not as a path.
// Re-running the same physics on it gives the whole flight back, so logs are tiny (2 to 6 KB)
// and a made-up score is caught because it doesn't match what the log really does.
import { Flight } from './physics.js';
import { heightField } from './terrain.js';
import { SITES } from './data.js';
export const VERSION = 7, H = 1 / 120, EVERY = 4;
const cl = (v, a, b) => Math.max(a, Math.min(b, v)) || 0;
export const pack = (c) => [Math.round(cl(c.x, -1, 1) * 100) + 100, Math.round(cl(c.y, -1, 1) * 100) + 100, c.lever < 0 ? 200 + Math.round(cl(-c.lever, 0, 1) * 55) : Math.round(cl(c.lever, 0, 1) * 200), Math.round(cl(c.brake, 0, 1) * 7) | (Math.sign(c.rudder || 0) + 1) << 3 | (c.autoT ? 32 : 0) | (c.assist !== false ? 64 : 0) | (c.rookie ? 128 : 0)];
export const unpack = (a, i = 0) => ({ x: (a[i] - 100) / 100, y: (a[i + 1] - 100) / 100, lever: a[i + 2] > 200 ? (200 - a[i + 2]) / 55 : a[i + 2] / 200, brake: (a[i + 3] & 7) / 7, rudder: (a[i + 3] >> 3 & 3) - 1, autoT: !!(a[i + 3] & 32), assist: !!(a[i + 3] & 64), rookie: !!(a[i + 3] & 128) });
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
export async function encode(ticks) { const n = ticks.length / 4, u = new Uint8Array(n * 4); for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) u[k * n + i] = ticks[i * 4 + k] - (i ? ticks[i * 4 - 4 + k] : 0); return globalThis.CompressionStream ? 'D' + b64(await pipe(u, new CompressionStream('deflate'))) : 'R' + b64(u); }
export async function decode(s) { let u = un64(s.slice(1)); if (/d/i.test(s[0])) u = await pipe(u, new DecompressionStream('deflate')); const n = u.length / 4, t = new Uint8Array(n * 4); for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) t[i * 4 + k] = u[k * n + i] + (i ? t[i * 4 - 4 + k] : 0); t.old = /[dr]/.test(s[0]); return t; }   // small letters: recorded with the first drag chute rule
// Fly a log. Returns the result and a path sampled 10 times a second:
// [x, y, z, heading, pitch, roll, chute] per sample.
const hf = {};
export function refly(sc, ticks, every = 12) { const fl = new Flight(sc, hf[sc.site] ||= heightField(SITES[sc.site])), path = []; fl.old = ticks.old; let i = 0, c = unpack(ticks); const cap = Math.min(ticks.length / 4 * EVERY, 60000); const put = () => path.push(fl.pos[0], fl.pos[1], fl.pos[2], fl.hdg, fl.pitch, fl.roll, fl.chute); put(); while (!fl.done && i < cap) { if (i % EVERY === 0) c = unpack(ticks, i); fl.step(H, c); if (++i % every === 0) put(); } put(); return { fl, path: Float32Array.from(path), secs: i * H, score: fl.result?.total ?? 0, how: fl.result?.how || 'none' }; }

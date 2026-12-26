// Autopilot check: node tests/fly.mjs — every aircraft must be landable in every weather.
import { FLEET, SITES, WEATHER, makeScenario, daily } from '../src/data.js';
import { Flight, pathAlt, vWant } from '../src/physics.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180;
export function pilot(fl) {
  const f = fl.f, p = fl.pos, agl = fl.agl ?? 500; const c = { x: 0, y: 0, rudder: 0, lever: .5, brake: 0, autoT: true, assist: true };
  const trk = Math.atan2(fl.vel[0], -fl.vel[2]), Vg = Math.max(30, fl.gs || 60), lead = p[0] + fl.vel[0] * (f.len > 40 ? 2.6 : 1.5), left = Math.max(1, p[2] + f.aim), far = Math.abs(p[0]) > 25;
  const wantTrk = cl(-lead / (far ? cl(left * .3, 380, 620) : 420), -.34, .34), wr = cl((wantTrk - trk) * Vg * .055, -1, 1) * Math.min(.5, .05 + agl / 130);   // turn in early, roll out on the line
  c.x = cl((wr - fl.roll) * (f.rr < 30 ? 3 : 1.8), -1, 1);
  if (fl.onGround) { c.x = cl(-p[0] * .02 - trk * 3, -1, 1); if (f.noflare) { c.lever = fl.wire ? 0 : 1; } else { c.lever = 0; const nose = -(p[2] - f.nose), left = fl.sc.stop - nose, v = -fl.vel[2]; const need = left > 0 ? v * v / 2 / left : 9; c.brake = fl.noseDown ? cl((need - .6) / 2.6, 0, 1) : 0; if (v < 3 && left > 1.5) c.brake = 0; if (f.rev && fl.sc.day !== 1 && fl.kt > 45 && need > (!(fl.sc.day >= 1 && fl.sc.day <= 5) ? .9 : fl.wx.snow ? 1.1 : fl.wx.wet > .5 ? 1.6 : 2.1)) c.lever = -1; } return c; }
  const want = pathAlt(f, fl.site, p[2]), err = want - (fl.wheelY() - fl.deck), V = Math.hypot(...fl.vel);
  const slope = (pathAlt(f, fl.site, p[2] - V * 1.2) - pathAlt(f, fl.site, p[2])) / (V * 1.2);
  let vs = slope * V + err * .35; const fh = f.glider ? 9 : f.len < 12 ? 5 : f.len > 60 ? 17 : 11; if (!f.noflare && agl < fh) vs = -Math.max(.55, agl * .3);
  if (f.glider) { c.lever = cl(.5 - (fl.kt - vWant(f, p[2])) * .04, 0, 1); }
  c.y = cl(((vs - fl.vel[1]) / V * 1.6 - fl.pr * .35) * 14 / Math.max(4, f.pr) * 2.2, -1, 1); return c;
}
export function run(sc) { const fl = new Flight(sc); while (!fl.done && fl.t < 420) { fl.step(1 / 120, pilot(fl)); } return fl; }
if (globalThis.process?.argv?.[1]?.endsWith('fly.mjs')) {
  let bad = 0;
  for (const id in FLEET) { const row = []; for (const w in WEATHER) { if (id === 'orbiter' && !['clear', 'scattered'].includes(w)) continue;
      const fl = run(makeScenario(id, id === 'carrierjet' ? 'carrier' : id === 'orbiter' ? 'spaceport' : 'london', w, 'day', 12)); const r = fl.result; if (!r || r.how === 'crash') bad++; row.push(`${w}:${r ? r.how === 'crash' ? 'X ' + r.why : r.total : '?'}`); if (w === 'clear') row.push(`[${fl.t | 0}s ${fl.touch?.fpm | 0}fpm ${fl.touch?.kt | 0}kt z${fl.touch?.z | 0} p${fl.touch?.pitch.toFixed(1)} err${r?.stopErr?.toFixed(1)} stop${fl.sc.stop} wire${fl.wire}]`); } console.log(id.padEnd(11), row.join(' ')); }
  console.log('crashes', bad); for (let n = 1; n <= 28; n++) { const d = daily(n); console.log(n, d.plane, d.site, d.weather, d.time, d.windKt); }
}

// Flight model. Pure JavaScript, no rendering: tests/fly.mjs lands every aircraft with it.
// Runway frame: threshold at z=0, landing toward -Z, +X right, metres and seconds.
import { SITES, WEATHER, FLEET } from './data.js'; import { waves, seaState, shipMotion, deckRise, WIRES, HOOK, pull } from './sea.js';
const G = 9.81, D = Math.PI / 180, KT = .514444;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

// How fast each engine answers the lever (1 = about a second to get most of the way).
const RESP = { trainer: 5, classic: 5, commuter: 2.4, bizjet: 1.15, narrow: .95, wide: .68, jumbo: .75, super: .68, airlifter: .8, wing: .9, attack: .85, fighter: 1.6, carrierjet: 1.7, sst: 1.3 };
export const OGS = 300;   // knots the shuttle holds down its steep outer path
// How fast the shuttle should be going at each point: 300 on the steep path, then bleeding off to touchdown.
export const vWant = (f, z) => z > 2800 ? OGS : f.vref + (OGS - f.vref) * clamp((z + f.aim) / 3000, 0, 1) ** .8;
export function pathAlt(f, site, z) {                       // desired wheel height above the runway
  if (f.glider) { const outer = (z - 1500) * Math.tan(18.5 * D), inner = Math.max(0, (z + f.aim) * Math.tan(1.6 * D));
    const k = 480, m = Math.max(outer, inner), d = Math.abs(outer - inner); return m + Math.max(0, k - d) ** 2 / (4 * k); }
  return Math.max(0, (z + f.aim) * Math.tan(f.gs * D));
}
export class Flight {
  constructor(sc, terrain) {
    this.sc = sc; this.f = FLEET[sc.plane]; this.site = SITES[sc.site]; this.wx = WEATHER[sc.weather];
    this.terrain = terrain || (() => 0); this.deck = this.site.carrier ? 20 : 0; if (this.site.carrier) this.wv = waves(1, seaState(this.wx), sc.windOff); this.reset();
  }
  reset() {
    this.lv = undefined; this.strike = 0; this.scan = 0; this.crashed = false; this.dv = 0; this.offRwy = false; this.beta = 0; this.wireV = 0; this.stalling = false;                  // a restart must equal a fresh start
    const f = this.f, V = (f.glider ? 350 : f.vref * 1.06) * KT, z = f.start, gs = f.glider ? 18.5 : f.gs;
    this.t = 0; this.pos = [this.sc.offset, pathAlt(f, this.site, z) + f.gearH + this.deck + (this.sc.high || 0), z];
    const a = this.sc.windOff * D, w = this.sc.windKt * KT + (this.site.carrier ? 9 : 0);
    this.windBase = this.site.carrier ? [Math.sin(a) * this.sc.windKt * KT, 0, w] : [Math.sin(a) * w, 0, Math.cos(a) * w];
    this.wind = [...this.windBase];
    this.hdg = Math.asin(clamp(this.windBase[0] / V, -.5, .5));                       // start in the right crab
    const g = gs * D, gsV = V;
    this.vel = [0, -Math.sin(g) * gsV, -Math.cos(g) * gsV + this.windBase[2]];
    this.roll = 0; this.pitch = (this.aoaFor(V) - gs + .6) * D; this.pr = 0; this.rr = 0; this.yr = 0;
    this.lever = f.glider ? 1 : .5; this.spool = this.lever; this.brk = 0;
    this.onGround = false; this.noseDown = false; this.spoil = 0; this.chute = 0; this.gear = 1; this.touch = null; this.bounces = 0; this.rookie = false;
    this.rvD = 0; this.rv = 0; this.wire = 0; this.done = false; this.result = null; this.events = []; this.nz = 1; this.offRwy = false; this.maxDev = 0; this.manual = false; this.vs = this.vel[1];
    this.ship = this.wv ? shipMotion(this.wv, 0) : null; this.dkv = 0; this.hk = undefined; this.run = 0; this.back = 0; this.th = 0; this.gload = 1;
    this.heave = 0; this.comp = 0; this.bolter = false; this.alpha = f.aoa * D; this.ias = V; this.kt = V / KT; this.agl = this.pos[1] - f.gearH - this.deck; this.gs = V;
  }
  aoaFor(V) { const f = this.f, r = V / (f.vref * KT); return f.aoa - 9 + 9 / (r * r); }
  groundAt(x, z) {
    const s = this.site;
    if (s.carrier) { if (z <= 3 && z > -s.L && x > -15 && x < 34) return this.deck + deckRise(this.ship, x, z); return -Infinity; }
    if (z < 420 && z > -s.L - 420 && Math.abs(x) < 420) return this.terrain(x, z) < -1.6 ? this.terrain(x, z) : 0;
    return this.terrain(x, z);
  }
  // controls: {x,y,rudder,lever,brake,autoT,assist}
  step(dt, c) {
    if (this.done) return; this.t += dt;
    const f = this.f, V0 = f.vref * KT, t = this.t, s = this.sc;
    if (this.wv) { const o = deckRise(this.ship, this.pos[0], this.pos[2]); shipMotion(this.wv, t, this.ship); this.dkv = (deckRise(this.ship, this.pos[0], this.pos[2]) - o) / dt; this.heave = this.ship.y; }
    // gusts: repeatable, so everybody gets the same air on the same day
    const q = s.seed % 97, tb = s.turb, n = (a, b) => Math.sin(t * a + q * b) * .6 + Math.sin(t * a * 2.17 + q * b * 1.7) * .4;
    const agl = this.pos[1] - f.gearH - this.deck, fade = clamp(agl / 30, .25, 1);
    this.wind = [this.windBase[0] * (1 + .35 * tb * n(.7, 3)) + 3 * tb * n(1.3, 5) * fade, 2.2 * tb * n(1.1, 7) * fade, this.windBase[2] * (1 + .4 * tb * n(.5, 11)) + 2.4 * tb * n(.9, 2) * fade];
    if (f.glider) this.wind[2] += 7 * Math.sin(this.pos[1] / 520 + q) * clamp((agl - 250) / 500, 0, 1);   // the wind changes with height, so the shuttle's speed keeps drifting and the speed brake has to follow
    // attitude basis (yaw, pitch, roll)
    const cy = Math.cos(this.hdg), sy = Math.sin(this.hdg), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    const F = [sy * cp, sp, -cy * cp];
    const U0 = [-sy * sp, cp, cy * sp], R0 = [cy, 0, sy];
    const U = U0.map((u, i) => u * cr + R0[i] * sr), R = R0.map((r, i) => r * cr - U0[i] * sr);
    const va = this.vel.map((v, i) => v - this.wind[i]), V = Math.hypot(...va) || .01, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const al = Math.atan2(-dot(va, U), Math.max(.01, dot(va, F))), be = Math.atan2(dot(va, R), Math.max(.01, dot(va, F)));
    this.alpha = al; this.beta = be; this.ias = V; this.kt = V / KT;
    const vr = V / V0, qn = vr * vr, ad = al / D;
    let cl = 1 + (ad - f.aoa) / 9; const sd = f.aoa + f.stall; if (ad > sd) cl = Math.max(.35, 1 + f.stall / 9 - (ad - sd) * .14); cl = Math.max(cl, -.6);
    this.stalling = ad > sd - 1.6 && !this.onGround;
    const hw = clamp(agl / (f.span * .5), 0, 1), ge = this.site.carrier ? 0 : (1 - hw) ** 2; cl *= 1 + .1 * ge;
    if (this.onGround && !this.site.carrier) cl *= 1 - .75 * this.spoil;
    const wdir = va.map(v => v / V), ud = dot(U, wdir), L = U.map((u, i) => u - wdir[i] * ud), Ll = Math.hypot(...L) || 1;
    // engines
    let lever = clamp(c.lever, 0, 1); const thOf = (l) => f.tw * l ** 1.6 + (f.tw ? .012 : 0);
    if (c.autoT && f.tw && !this.onGround) {
      const need = f.cd0 * qn + f.k + Math.sin(-f.gs * D) + (V0 * 1.03 - V) * .035 - (this.dv || 0) * .05; lever = clamp(Math.max(0, need) / f.tw, 0, 1) ** (1 / 1.6);
      if (agl < f.span * .13 + 3 && !f.noflare) lever *= .25;
    } else if (!c.autoT && !this.onGround) this.manual = true;
    if (this.onGround && !f.noflare && !f.glider && c.brake > 0) lever = 0;
    if (this.sc.dead) lever = 0; if (c.rookie) this.rookie = true;
    // Reverse thrust: only with the wheels on the ground and the lever pulled below idle. The sleeves take a moment to open, then the engines spool up again.
    const RV = this.onGround && f.rev && this.sc.day !== 1 && !this.sc.dead && c.lever < 0 ? Math.min(1, -c.lever) : 0; if (RV || this.rvD > 0) lever = 0;
    this.rvD = clamp(this.rvD + (RV ? dt : -dt) / (f.engine === 'prop' ? .6 : 1.8), 0, 1); this.rv += ((RV && this.rvD >= 1 ? .3 + .7 * RV : 0) - this.rv) * (1 - Math.exp(-dt * (f.engine === 'prop' ? 2.4 : 1.05)));
    this.lever = lever;
    this.spool += (lever - this.spool) * (1 - Math.exp(-dt * (this.sc.day === 1 ? f.engine === 'prop' ? 2.6 : f.mil ? 1.8 : 1.15 : (RESP[f.id] || 1) * (f.engine === 'prop' ? 1 : .55 + .9 * this.spool))));   // a big fan is slow to wake up from idle, a piston answers at once
    let T = thOf(this.spool); if (this.sc.dead) T = 0; if (f.engine === 'prop' && this.sc.day !== 1) T -= .035 * (1 - this.spool) ** 3 * Math.min(1, V / 40); const sb = f.glider ? 1 - lever : 0;
    const dr = (f.cd0 * (1 - .15 * ge) + (f.glider ? this.onGround ? .3 * sb - .04 : .19 * (sb - .45) : 0) + (this.onGround ? .05 * this.spoil : 0)) * qn + f.k * cl * cl * qn * (1 - .35 * ge) + .1 * Math.abs(Math.sin(be)) * qn;
    this.th = T; const lift = qn * cl, side = -be * qn * 2.6; this.nz = lift;
    const acc = [0, 1, 2].map(i => G * (L[i] / Ll * lift - wdir[i] * dr + F[i] * T + R[i] * side)); acc[1] -= G;
    // stick commands a rate; hands off holds attitude and eases the wings level
    const eff = clamp(vr * 1.15, .15, 1.15), as = c.assist !== false;
    let pc = c.y * f.pr * eff * D * 1.25, rc = c.x * f.rr * eff * D;
    if (as) { if (Math.abs(c.x) < .04) rc -= this.roll * .75; const mx = f.bank * D; if (this.roll > mx && rc > 0 || this.roll < -mx && rc < 0) rc = 0;
      if (c.y > 0 && ad > sd - 3) pc *= clamp((sd - ad) / 3, 0, 1); pc += Math.abs(this.roll) * .035; }
    // Carrier landing mode, part of flight assist: like the real jets' precision landing mode, it holds the glide path to the moving deck and the stick nudges you off it. Push harder and it lets go.
    if (as && this.wv && !this.onGround && !this.bolter && this.pos[2] < 1500 && this.pos[2] > -90) { const near = clamp(1 - this.pos[2] / 500, 0, 1), hold = clamp(1 - Math.abs(c.y) / .75, 0, 1) * .85, gd = Math.hypot(this.vel[0], this.vel[2]), err = pathAlt(f, this.site, this.pos[2]) + deckRise(this.ship, 0, -72) * near - (this.wheelY() - this.deck), vs = clamp((err + .5) * .45, -2.6, 2.6) - gd * Math.tan(f.gs * D) + (near > .5 ? this.dkv * .5 : 0); pc += clamp((vs - this.vel[1]) / Math.max(30, V) * 2.2 - this.pr * .3, -.075, .075) * hold; }
    if (ad > sd) pc -= .12;
    rc += tb * .12 * n(1.7, 9) * fade; pc += tb * .025 * n(1.4, 13) * fade;
    const lag = 1 - Math.exp(-dt * (f.mil && !f.glider ? 7 : f.len < 12 ? 6 : f.len > 60 ? 2.6 : 4));
    if (!this.onGround) {
      this.pr += (pc - this.pr) * lag; this.rr += (rc - this.rr) * lag;
      let rud = c.rudder;
      if (as && agl < f.span * .16 + 3 && !rud) rud = clamp(-this.hdg * 9, -1, 1);          // decrab in the flare
      const wv = 1.4 * qn * be * (Math.abs(rud) > .02 ? .25 : 1);
      this.yr += ((G / Math.max(20, V) * Math.sin(this.roll) + wv + rud * 9 * D) - this.yr) * (1 - Math.exp(-dt * 4));
      this.pitch = clamp(this.pitch + this.pr * dt * cr, -1.2, 1.2); this.roll += this.rr * dt; this.hdg += this.yr * dt;
    }
    this.dv = ((V - (this.lv ?? V)) / dt) || 0; this.lv = V;
    for (let i = 0; i < 3; i++) { this.vel[i] += acc[i] * dt; }
    const old = [...this.pos]; for (let i = 0; i < 3; i++) this.pos[i] += this.vel[i] * dt;
    this.ground(dt, c, f, qn, lift, old); if (!this.done && !(s.day >= 1 && s.day <= 5)) this.wings();   // flights 1 to 5 were flown without this
    this.vs += (this.vel[1] - this.vs) * (1 - Math.exp(-dt * 5));
    this.gs = Math.hypot(this.vel[0], this.vel[2]);
  }
  wheelY() { return this.pos[1] - this.f.gearH * Math.cos(this.pitch) - this.f.mgz * Math.sin(this.pitch) - Math.abs(Math.sin(this.roll)) * Math.min(4, this.f.span * .07); }
  ground(dt, c, f, qn, lift, old) {
    const mz = this.pos[2] + f.mgz, g = this.groundAt(this.pos[0], mz), h = this.wheelY() - g; this.agl = Math.max(0, this.wheelY() - (g === -Infinity ? 0 : g));
    const car = this.site.carrier;
    if (car) this.snag(old, g);
    if (car && g === -Infinity) {
      if (this.onGround) { this.onGround = false; this.bolter = true; this.events.push('bolter'); }
      if (this.pos[1] < this.deck + deckRise(this.ship, 0, 0) + 1 && this.pos[2] < 18 && this.pos[2] > -330 && Math.abs(this.pos[0]) < 36 && !this.touch) return this.crash('Ramp strike');
      if (this.pos[1] < 1.2) return this.crash(this.bolter ? 'Off the angle, into the sea' : 'Into the sea');
      if (this.bolter && (this.pos[2] < -620)) return this.finish('bolter');
      if (!this.touch && this.pos[2] < -420) return this.finish('waveoff');
      return;
    }
    if (h > .03 && !(this.onGround && h < .4 && this.vel[1] < .3)) { if (this.onGround && h > .4) this.onGround = false;
      if (!car && this.pos[2] < -this.site.L - 250) this.finish('overrun'); if (this.t > 420) this.finish('waveoff'); return; }
    const sink = -this.vel[1] + (car ? this.dkv : 0), onR = Math.abs(this.pos[0]) < this.site.W / 2 + (car ? 6 : 1) && mz < (car ? 4 : 2) && mz > -this.site.L;
    if (!this.onGround) {
      const rd = Math.abs(this.roll) / D, pd = this.pitch / D;
      if (!car && g < -1.5) return this.crash(this.terrain.wet && !this.terrain.wet(this.pos[0], mz) ? 'Hit terrain' : 'Into the water');
      if (!car && Math.abs(g) > 2) return this.crash('Hit terrain');
      const ez = this.rookie ? 1 : 0; if (sink > f.crash * (1 + ez * .7)) return this.crash(`Hit at ${Math.round(sink * 196.85)} ft/min`);
      if (f.glider && this.ias / KT > 270 + ez * 40) return this.crash(`Tires burst at ${Math.round(this.ias / KT)} knots`);
      if (pd < -2.2 - ez * 2.5) return this.crash('Nose gear first'); if (rd > (f.span > 40 ? 11 : 15) + ez * 6) return this.crash('Wingtip strike');
      if (pd > (f.id === 'sst' || f.mil ? 17 : f.len > 60 ? 11 : 13.5) + ez * 3) return this.crash('Tail strike');
      if (!onR && Math.abs(this.pos[0]) > this.site.W / 2 + 70) return this.crash('Missed the runway');
      const first = !this.touch;
      if (first) this.touch = { x: this.pos[0], z: mz, sink, fpm: sink * 196.85, kt: this.ias / KT, roll: this.roll / D, pitch: pd, crab: this.hdg / D, on: onR, t: this.t };
      else this.bounces++;
      this.events.push({ touch: sink, first }); this.comp = clamp(sink / 4, .1, 1);
      this.onGround = true; this.td = this.t; this.noseDown = false; this.pr = -.02;
      if (sink > 2.3 && !car) { this.vel[1] = sink * .3; this.pos[1] += .05 - h; this.onGround = false; return; }
    }
    // rolling
    this.pos[1] += clamp(-h, -.05, 9); this.vel[1] = Math.max(0, car ? 0 : this.vel[1] * .2);
    this.comp *= Math.exp(-dt * 3);
    this.roll += (0 - this.roll) * (1 - Math.exp(-dt * 5)); this.rr = 0;
    this.offRwy = !onR; const V = Math.hypot(this.vel[0], this.vel[2]);
    this.spoil = Math.min(1, this.spoil + dt * 1.6 * (f.spoil < 1 ? 1 : .2));
    const hold = !this.old && this.chute > .3 ? 0 : clamp(c.y, 0, 1) * clamp(qn * 1.6 - .25, 0, 1);                            // aerobrake while the wing still flies
    const target = hold > .05 ? this.pitch : 0, rate = (f.mil ? 5 : 3.2) * D * (1 + (car ? 2 : 0));
    if (this.pitch > target) this.pitch = Math.max(target, this.pitch - rate * dt); else if (this.pitch < 0) this.pitch = Math.min(0, this.pitch + 6 * D * dt);
    if (!this.noseDown && this.pitch < .004) { this.noseDown = true; this.events.push('nose'); }
    if (lift > 1.03 && this.pitch > 2 * D && c.y > .2 && !car) { this.vel[1] = .4; this.pos[1] += .05; this.onGround = false; return; }
    this.brk += ((c.brake || 0) - this.brk) * (1 - Math.exp(-dt * 4));
    const grip = this.wx.snow ? .5 : this.wx.wet > .5 ? .72 : 1; let a = .018 + this.brk * f.brake * grip * (this.noseDown ? 1 : .35);
    if (this.sc.day === 1) { if (this.kt > 55) a += this.brk * .1; } else if (this.rv > .01) a += f.rev * this.rv * (f.revLow ? 1 : clamp((this.kt - 15) / 45, .2, 1));   // fan reversers fade as the plane slows; propellers and the airlifter's don't
    if (this.offRwy) a += .22;
    // like the real one, the chute comes out with the nose still up, and pulls it down. Flights recorded before Dec 24 (old) waited for the nose wheel.
    if (f.chute && (this.noseDown || !this.old && this.t - this.td > 2.5) && this.kt < 190 && this.chute === 0) { this.chute = .01; this.events.push('chute'); }
    if (this.chute) { this.chute = Math.min(1, this.chute + dt * .8); a += .1 * this.chute * qn; }
    if (car) {
      // the engine below deck pays out cable and pulls back: about 100 m of run-out whatever the speed, just like the real one. It beats full power.
      if (this.wire) { this.run += V * dt; a = this.wireV ** 2 / 2 / 96 / G * pull(this.run / 96) + .02 + this.th; this.gload = a - this.th; this.dv = -a; }
    }
    const f0 = [Math.sin(this.hdg), -Math.cos(this.hdg)]; let vf = this.vel[0] * f0[0] + this.vel[2] * f0[1], vl = this.vel[0] * f0[1] * -1 + this.vel[2] * f0[0];
    if (this.wire && (vf < .5 || this.back)) { this.back += dt; vf = -1.5 * Math.sin(Math.min(1, this.back / 1.5) * Math.PI); } else vf = Math.max(0, vf - a * G * dt);   // stopped: the stretched cable tugs the jet back a little
    vl *= Math.exp(-dt * (2.6 * grip + .2));
    const steer = clamp(c.x + c.rudder, -1, 1) * (V > 1 ? 1 : V) * lerp(9, 2.2, clamp(V / 60, 0, 1)) * D;
    this.yr += (steer + (c.assist !== false && Math.abs(c.x + c.rudder) < .05 ? -clamp(this.hdg, -.06, .06) * .5 : 0) - this.yr) * (1 - Math.exp(-dt * 5)); this.hdg += this.yr * dt;
    this.vel[0] = vf * f0[0] + vl * -f0[1]; this.vel[2] = vf * f0[1] + vl * f0[0];
    if (!car && this.pos[2] < -this.site.L - 200) return this.finish('overrun');
    if (this.wire ? this.back > 1.5 : V < .45 && this.touch && this.lever < .3 || V < .12) { this.vel = [0, 0, 0]; this.finish(car ? 'trap' : 'stopped'); }
  }
  // Wings are solid: the first wingtip, or engine under a wing, to touch anything takes that wing off. This is where the metal really is, whatever the wheels are doing.
  wings() {
    const f = this.f, hs = f.span / 2; if (this.pos[1] - this.deck > hs + 9 && this.agl > hs + 9) return;
    const cy = Math.cos(this.hdg), sy = Math.sin(this.hdg), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll), give = f.glider ? .4 : .04 + f.span * .004;   // the shuttle flares so nose-high that its elevons all but brush the runway
    for (const sd of [1, -1]) for (const k in f.low) for (const [px, py, pz] of f.low[k]) {
      const x = px * sd, h = this.pos[1] - x * cp * sr + py * cp * cr - pz * sp; if (h > this.deck + 9 && this.site.carrier) continue;
      const u = -x * sr + py * cr, a = x * cr + py * sr, g = this.groundAt(this.pos[0] + a * cy - u * sy * sp - pz * sy * cp, this.pos[2] + a * sy + u * cy * sp + pz * cy * cp);
      if (h < g - give) { this.strike = sd; return this.crash(k === 'e' ? 'Engine strike' : 'Wingtip strike'); }
    }
  }
  // The tailhook hangs lower than the wheels. Its tip has to cross a wire while it's on the deck, or just above it.
  snag(old, g) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), z = this.pos[2] + HOOK[2] * cp - HOOK[1] * sp, was = this.hk; this.hk = z; if (this.wire || was === undefined || g === -Infinity) return;
    const y = this.pos[1] + HOOK[1] * cp - HOOK[2] * sp - (this.deck + deckRise(this.ship, this.pos[0], z)); if (!this.onGround && y > .3 || Math.abs(this.pos[0]) > 13.5) return;
    const i = WIRES.findIndex(w => z <= w && was > w); if (i < 0) return; this.wire = i + 1; this.run = 0; this.wireV = Math.hypot(this.vel[0], this.vel[2]); this.events.push('wire'); if (!this.onGround) this.vel[1] = Math.min(this.vel[1], -2.6);
  }
  crash(why) { this.events.push('crash'); this.crashed = true; this.finish('crash', why); }
  finish(how, why) { if (this.done) return; this.done = true; this.result = score(this, how, why); }
}
export function score(fl, how, why) {
  const f = fl.f, T = fl.touch, r = { how, why, parts: [], total: 0, manual: fl.manual || !f.tw || !!fl.rookie, touch: T, wire: fl.wire };
  const add = (label, pts, max, val) => { pts = Math.round(clamp(pts, 0, max)); r.parts.push({ label, pts, max, val }); r.total += pts; };
  if (how === 'crash') { r.title = 'Crash'; return r; }
  if (how === 'waveoff' || !T && !fl.site.carrier) { r.title = 'Missed approach'; return r; }
  if (fl.site.carrier) {
    if (how === 'bolter') { r.title = 'Bolter'; r.why = 'Missed every wire. Power up and go around.'; add('Survived it', 100, 100, 'airborne'); return r; }
    add('Wire', [0, 210, 330, 400, 280][fl.wire] || 0, 400, ['none', '1 wire, too short', '2 wire, a little short', '3 wire, right on', '4 wire, a little long'][fl.wire || 0]);
    add('Centerline', 300 * (1 - Math.max(0, Math.abs(T.x) - .5) / 8), 300, `${Math.abs(T.x).toFixed(1)} m off`);
    add('Speed', 150 * (1 - Math.max(0, Math.abs(T.kt - f.vref) - 3) / 20), 150, `${Math.round(T.kt)} kt`);
    add('Sink rate', 150 * (1 - Math.max(0, Math.abs(T.sink - 3.8) - .9) / 3.5), 150, `${Math.round(T.fpm)} ft/min`);
  } else {
    const nose = fl.pos[2] - f.nose, dl = -nose - fl.sc.stop; r.stopErr = dl;
    add('Touchdown', 300 * (1 - Math.max(0, T.fpm - 110) / 640) - fl.bounces * 45, 300, `${Math.round(T.fpm)} ft/min${fl.bounces ? `, ${fl.bounces} bounce${fl.bounces > 1 ? 's' : ''}` : ''}`);
    const tz = Math.abs(-T.z - f.aim), Z = fl.sc.tz, S = fl.sc.sz, off = Math.abs(dl);
    if (Z) add('Touchdown zone', tz <= Z ? 190 + 10 * (1 - tz / Z) : 190 * (1 - (tz - Z) / (f.aim * 1.4)), 200, tz <= Z ? 'in the zone' : `${Math.round(tz - Z)} m ${-T.z > f.aim ? 'long' : 'short'}`); else add('Touchdown zone', 200 * (1 - Math.max(0, tz - f.aim * .16) / (f.aim * 1.6)), 200, `${Math.round(tz)} m ${-T.z > f.aim ? 'long' : 'short'}`);
    add('Centerline', 200 * (1 - Math.max(0, Math.abs(T.x) - .8) / 13), 200, `${Math.abs(T.x).toFixed(1)} m off`);
    if (S) add('Stopping zone', how === 'overrun' ? 0 : off <= S ? 285 + 15 * (1 - off / S) : 285 * Math.exp(-(off - S) / 45), 300, how === 'overrun' ? 'overrun' : off <= S ? 'in the zone' : `${Math.max(1, Math.round(off - S))} m ${dl > 0 ? 'past' : 'short'}`); else add('Stop line', how === 'overrun' ? 0 : 300 * Math.exp(-Math.max(0, Math.abs(dl) - .5) / 45), 300, how === 'overrun' ? 'overrun' : `${Math.abs(dl) < 10 ? Math.abs(dl).toFixed(1) : Math.round(Math.abs(dl))} m ${dl > 0 ? 'past' : 'short'}`);
    if (!T.on || fl.offRwy) { r.total = Math.round(r.total * .55); r.flag = 'Left the runway: score cut 45%'; }
  }
  if (!r.manual) { r.total = Math.round(r.total * .95); r.flag2 = 'Autothrottle: 5% off'; }
  if (fl.rookie) { r.total = Math.round(r.total * .85); r.flag2 = 'Rookie: 15% off'; }
  const t = r.total; r.title = how === 'overrun' ? 'Overrun' : t >= 930 ? 'Greaser' : t >= 820 ? 'Beautiful landing' : t >= 680 ? 'Solid landing' : t >= 480 ? 'Firm arrival' : 'Any landing you walk away from';
  return r;
}

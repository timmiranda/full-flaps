// ---------------------------------------------------------------------------
// Fleet, destinations, weather and the daily schedule. Edit this file to add
// content: nothing else needs to change for a new airport or a tuning tweak.
// ---------------------------------------------------------------------------
// vref kt | aoa deg on approach | tw thrust/weight | cd0,k drag | pr,rr pitch/roll rate deg/s
// crash: max survivable sink m/s | aim: touchdown target past threshold, m | gs: glideslope deg
const A = (o) => ({ aoa: 6, tw: .28, cd0: .068, k: .05, pr: 5, rr: 22, crash: 5.2, aim: 320, gs: 3, rev: .1, brake: .3,
  start: 3100, panel: 'glass', engine: 'jet', bank: 40, stall: 9, ...o });
export const FLEET = {
  trainer:   A({ name: 'Kestrel 20', kind: 'Flight-school trainer', len: 8.3, span: 11, vref: 63, tw: .3, cd0: .085, pr: 9, rr: 40, crash: 4, aim: 130, gs: 3.6, start: 1500, rev: 0, panel: 'steam', engine: 'prop', gearH: 1.45, mgz: .35, nose: 3.3, eye: [-.28, .42, -.15], spoil: 1, note: 'Light as a leaf. Every gust moves it.' }),
  commuter:  A({ name: 'Heron 70', kind: 'Twin turboprop', len: 27.2, span: 27, vref: 108, tw: .3, cd0: .08, pr: 6, rr: 26, aim: 260, start: 2500, engine: 'prop', gearH: 2.5, mgz: .9, nose: 12.4, eye: [-.5, .75, -10.1], spoil: .7, rev: .14, revLow: 1, note: 'Big props, short strips, long wings.' }),
  bizjet:    A({ name: 'Solano 6', kind: 'Long-range business jet', len: 29.5, span: 28.5, vref: 119, tw: .33, pr: 6.5, rr: 32, aim: 280, start: 2700, gearH: 2.35, mgz: 1.1, nose: 14.6, eye: [-.45, .55, -11.9], spoil: .35, rev: .1, note: 'Slippery. Carry extra speed and it floats.' }),
  narrow:    A({ name: 'Meridian 200', kind: 'Narrow-body airliner', len: 37.6, span: 35.8, vref: 136, gearH: 3.7, mgz: 1.7, nose: 17.6, eye: [-.55, .65, -15.7], spoil: .35, rev: .09, note: 'The workhorse. Honest and predictable.' }),
  wide:      A({ name: 'Meridian 700', kind: 'Wide-body twin', len: 70, span: 64.8, vref: 146, pr: 4.2, rr: 17, gearH: 5.9, mgz: 2.6, nose: 33.4, eye: [-.6, 1.3, -30.8], spoil: .35, aim: 380, note: 'You sit a long way ahead of the wheels.' }),
  jumbo:     A({ name: 'Monarch 400', kind: 'Four-engine jumbo', len: 70.6, span: 64.4, vref: 150, pr: 3.9, rr: 15, gearH: 5.9, mgz: 2.4, nose: 33.6, eye: [-.6, 4.6, -29.2], spoil: .4, aim: 400, note: 'The queen. Plan everything early.' }),
  super:     A({ name: 'Monarch 800', kind: 'Double-deck super-heavy', len: 72.7, span: 79.8, vref: 139, pr: 3.6, rr: 14, gearH: 6.6, mgz: 2.4, nose: 34.6, eye: [-.6, .6, -31.4], spoil: .4, rev: .04, aim: 400, note: 'Five hundred seats and a lot of inertia.' }),
  airlifter: A({ name: 'Goliath', kind: 'Military airlifter', len: 53, span: 51.7, vref: 118, cd0: .085, pr: 4.6, rr: 19, gearH: 3.7, mgz: 1.6, nose: 25, eye: [-.7, 1.6, -22.4], spoil: .35, rev: .17, revLow: 1, aim: 260, gs: 3.4, start: 2700, crash: 6.5, mil: 1, panel: 'hud', note: 'Built to be planted firmly on short strips.' }),
  wing:      A({ name: 'Night Manta', kind: 'Stealth flying wing', len: 21, span: 52.4, vref: 138, cd0: .055, pr: 4.5, rr: 17, gearH: 3.1, mgz: 1.2, nose: 9.8, eye: [-.6, 1.15, -6.6], spoil: .5, rev: 0, aim: 340, mil: 1, panel: 'glass', note: 'No tail. It wants to float forever.' }),
  fighter:   A({ name: 'Stiletto', kind: 'Lightweight fighter', len: 15, span: 10, vref: 146, aoa: 10, tw: .7, cd0: .085, pr: 13, rr: 85, bank: 70, gearH: 1.85, mgz: .8, nose: 8.6, eye: [0, .95, -4.3], spoil: .6, rev: 0, aim: 260, start: 3200, crash: 5.5, mil: 1, panel: 'hud', note: 'Twitchy. Small inputs.' }),
  attack:    A({ name: 'Warthorn', kind: 'Close-support attack jet', len: 16.3, span: 17.5, vref: 124, tw: .4, cd0: .085, pr: 9, rr: 45, bank: 60, gearH: 2.0, mgz: .6, nose: 7.7, eye: [0, .9, -4.4], spoil: .4, rev: 0, aim: 240, start: 2700, crash: 6, mil: 1, panel: 'hud', note: 'Slow, tough and steady.' }),
  carrierjet:A({ name: 'Tidehawk', kind: 'Carrier strike fighter', len: 18.3, span: 13.6, vref: 138, aoa: 8.5, tw: .62, cd0: .1, pr: 11, rr: 65, bank: 60, gearH: 2.2, mgz: 1.1, nose: 9.6, eye: [0, 1.0, -5.3], spoil: .8, rev: 0, aim: 72, gs: 3.5, start: 2300, crash: 8.8, mil: 1, panel: 'hud', noflare: 1, note: 'No flare. Fly it onto the deck and hook a wire.' }),
  orbiter:   A({ name: 'Orbiter Horizon', kind: 'Space shuttle', len: 37, span: 23.8, vref: 200, aoa: 9, tw: 0, cd0: .125, k: .1, pr: 6, rr: 26, gearH: 4.2, mgz: 2.2, nose: 18.8, eye: [-.6, 1.55, -14.6], spoil: .8, rev: 0, brake: .24, aim: 760, start: 6965, crash: 4.6, mil: 1, panel: 'hud', chute: 1, glider: 1, note: 'No engines and no second try. You arrive fast, so work the speed brake.' }),
  sst:       A({ name: 'Aurora SST', kind: 'Supersonic airliner', len: 61.7, span: 25.6, vref: 162, aoa: 11, tw: .38, cd0: .075, k: .075, pr: 5.5, rr: 24, gearH: 5.6, mgz: 2.8, nose: 32.5, eye: [-.4, .6, -26.5], spoil: .7, rev: .12, aim: 380, start: 3400, note: 'Lands nose-high. Mind the tail.' }),
};
// The trainer's older sister: same airframe, round dials. Dealt in place of the trainer every other time it comes up.
FLEET.classic = { ...FLEET.trainer, name: 'Kestrel 12', kind: 'Classic single-prop', note: 'Six round dials, no screens. Fly it the old way.' };
for (const k in FLEET) FLEET[k].id = k;
// The lowest points of the right wing (w) and the engines under it (e): metres right, up and aft of the aircraft's centre, measured from the 3D models. Whichever touches the ground takes the wing off.
const LOW = {
  trainer: { w: [[5.5, 1.21, -.49], [5.58, 1.26, .33]] }, commuter: { w: [[9.46, 1.19, .67], [13.5, 1.67, -1.06], [13.63, 1.75, .08]] }, bizjet: { w: [[7.81, -.8, 5.36], [13, .31, 5.75], [13.07, .36, 6.84]] },
  narrow: { w: [[9.97, -.92, 4.41], [16.61, .3, 4.77], [16.7, .36, 6.07]], e: [[5.75, -3.2, -4.32], [5.75, -3.22, -3.42], [5.75, -3.1, -2.38]] },
  wide: { w: [[19.36, -.69, 8.15], [22.77, -.28, 10.34], [32.2, 1.98, 13.69]], e: [[9.7, -5.14, -8.75], [9.7, -5.18, -7.26], [9.7, -4.97, -5.55]] },
  jumbo: { w: [[20.93, -.73, 1.09], [20.8, -.73, 6.47], [29.61, 1.69, 13.61], [29.6, 1.8, 17]], e: [[11.6, -4.38, -7.37], [21.06, -3.15, 1.43], [20.8, -3.19, 3]] },
  super: { w: [[25.84, -1.07, 2.12], [25.7, -1.07, 7.7], [38.61, 2.93, 17.28], [38.6, 3, 19.6]], e: [[14.9, -5.23, -6.72], [26, -3.91, 2.48], [25.7, -3.79, 5.26]] },
  airlifter: { w: [[25.19, 1.41, 8.51], [25.37, 1.49, 10.78]], e: [[14.8, -1.19, -2.41], [14.8, -1.22, -1.2], [14.8, -1.08, .21]] }, wing: { w: [[25.8, .02, 9.57]] },
  fighter: { w: [[4.75, -.05, 1.2], [4.75, -.05, 4]] }, attack: { w: [[6, -.72, -.9], [6, -.72, 1.4], [8.71, .25, -.57], [8.85, .37, .89]] }, carrierjet: { w: [[4.1, -.4, 3.62], [6.45, .08, .9], [6.45, .08, 3.7]] },
  orbiter: { w: [[5.42, -2.15, 5.76], [11.91, -1.58, 9.73], [12.04, -1.46, 13.17], [11.31, -1.37, 14.56]] }, sst: { w: [[12.7, -.83, 16.29], [12.7, -.8, 19.7], [12.07, -.81, 20.49]] } }; LOW.classic = LOW.trainer;
for (const k in FLEET) FLEET[k].low = LOW[k];
const light = (id) => id === 'trainer' || id === 'classic';

// Real runways and real ground (sat: 2), except the names of a few. sat: 1 is the Cape, made earlier with its own tools. L,W metres. water: 'approach' | 'sides' | 'right'
export const SITES = {
  spaceport: { name: 'Cape Spaceport', place: 'Florida, USA', L: 4572, W: 91, num: '15', biome: 'coast', amp: 0, trees: 'palm', water: 'sides', heavy: 1, vab: 1, sat: 1 },
  orlando:   { name: 'Orlando', place: 'Florida, USA', L: 3659, sat: 2, W: 61, num: '18R', biome: 'coast', amp: 0, trees: 'mixed', lakes: 1, heavy: 1, terminal: 2, city: .3 },
  maarten:   { name: 'Maho Beach', place: 'Sint Maarten', L: 2300, W: 45, num: '10', sat: 2, short: 110, biome: 'tropic', amp: 330, trees: 'palm', water: 'approach', heavy: 1, terminal: 1 },
  innsbruck: { name: 'Innsbruck', place: 'Tyrol, Austria', L: 2000, sat: 2, W: 45, num: '26', biome: 'alpine', amp: 2100, trees: 'conifer', terminal: 1, city: .25 },
  queenstown:{ name: 'Queenstown', place: 'Otago, New Zealand', L: 1890, sat: 2, W: 30, num: '05', biome: 'highland', amp: 1700, trees: 'conifer', water: 'right', terminal: 1 },
  desert:    { name: 'Mojave Dry Lake', place: 'California, USA', L: 4579, W: 91, num: '23L', sat: 2, soft: 1, biome: 'desert', amp: 620, trees: null, heavy: 1, mil: 1 },
  vegas:     { name: 'Las Vegas', place: 'Nevada, USA', L: 4522, W: 46, num: '26R', sat: 2, biome: 'desert', amp: 900, trees: 'palm', heavy: 1, terminal: 2, city: 1 },
  denver:    { name: 'Denver', place: 'Colorado, USA', L: 3658, sat: 2, W: 45, num: '34R', biome: 'plains', amp: 1900, far: 1, trees: 'mixed', heavy: 1, terminal: 2 },
  london:    { name: 'London', place: 'England, UK', L: 3660, sat: 2, soft: 1, W: 50, num: '27L', biome: 'fields', amp: 60, trees: 'mixed', heavy: 1, terminal: 2, city: .6 },
  keflavik:  { name: 'Keflavík', place: 'Iceland', L: 3054, sat: 2, soft: 1, W: 60, num: '01', biome: 'tundra', amp: 420, trees: null, water: 'right', heavy: 1, terminal: 1 },
  tromso:    { name: 'Tromsø', place: 'Arctic Norway', L: 2450, sat: 2, soft: 1, W: 45, num: '18', biome: 'snow', amp: 1100, trees: 'conifer', water: 'approach', terminal: 1, city: .2 },
  hokkaido:  { name: 'New Chitose', place: 'Hokkaido, Japan', L: 3000, sat: 2, soft: 1, W: 60, num: '19R', biome: 'snow', amp: 500, trees: 'conifer', heavy: 1, terminal: 2 },
  carrier:   { name: 'USS Resolute', place: 'Open ocean', carrier: 1, L: 214, W: 26, num: '', biome: 'ocean', amp: 0 },
};
for (const k in SITES) SITES[k].id = k;

// vis metres | cover 0-1 | wind kt max | turb 0-1 | wet 0-1
export const WEATHER = {
  clear:    { name: 'Clear skies', vis: 42000, cover: .12, wind: 6, turb: .06, wet: 0 },
  scattered:{ name: 'Scattered cloud', vis: 30000, cover: .45, wind: 10, turb: .15, wet: 0, puffs: 1 },
  overcast: { name: 'Overcast', vis: 13000, cover: .97, wind: 9, turb: .15, wet: .1 },
  windy:    { name: 'Strong crosswind', vis: 24000, cover: .6, wind: 25, turb: .5, wet: 0, puffs: 1 },
  rain:     { name: 'Heavy rain', vis: 4600, cover: 1, wind: 13, turb: .3, wet: 1, rain: 1 },
  storm:    { name: 'Thunderstorm', vis: 3800, cover: 1, wind: 21, turb: .75, wet: 1, rain: 1.5, storm: 1 },
  fog:      { name: 'Dense fog', vis: 1050, cover: .8, wind: 3, turb: .02, wet: .35, fog: 1 },
  snow:     { name: 'Snowfall', vis: 2900, cover: 1, wind: 11, turb: .22, wet: .3, snow: 1 },
};
for (const k in WEATHER) WEATHER[k].id = k;
export const TIMES = { dawn: { name: 'Dawn', el: 5, az: 62 }, day: { name: 'Midday', el: 48, az: 128 }, afternoon: { name: 'Afternoon', el: 27, az: -125 },
  golden: { name: 'Golden hour', el: 8, az: -52 }, sunset: { name: 'Sunset', el: 2.2, az: -24 }, night: { name: 'Night', el: 32, az: -40, night: 1 } };
for (const k in TIMES) TIMES[k].id = k;

// Who made each airport's pictures. Shown while you're there, and in full in Settings.
const EOX = 'EOX, modified Copernicus Sentinel data', OSM = '© OpenStreetMap contributors';
export const credit = (id) => { const s = SITES[id]; return !s?.sat ? '' : s.sat === 1 ? 'Photos: USGS, USDA' : `Photos: ${{ orlando: 'USGS', vegas: 'USGS', denver: 'USGS', innsbruck: 'basemap.at, EOX', queenstown: 'LINZ CC BY 4.0, EOX', maarten: 'IGN, EOX' }[id] || EOX}. Buildings: ${OSM}`; };

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, r) => a[r() * a.length | 0];

const DAY = 864e5, EPOCH = Date.UTC(2026, 11, 22, 5);      // new flight at 05:00 UTC, midnight US Eastern (EST)
export const dayNumber = (t = Date.now()) => Math.max(1, Math.floor((t - EPOCH) / DAY) + 1);
export const nextDayAt = (t = Date.now()) => EPOCH + dayNumber(t) * DAY;
export const dayDate = (n) => new Date(EPOCH + (n - 1) * DAY + 12 * 36e5);

const HEAVY = ['wide', 'jumbo', 'super', 'sst'];
const heavyOK = (id, s) => !(HEAVY.includes(id) && !s.heavy);
// How far off the runway line you start. 0 lined up, 1 offset, 2 wide. Dailies get harder from Monday to Sunday.
export const STARTS = { 0: { id: 0, name: 'Lined up' }, 1: { id: 1, name: 'Offset' }, 2: { id: 2, name: 'Wide' } };
const WEEK = [2, 0, 0, 1, 1, 1, 2];   // Sunday first
export const levelFor = (n, id) => n < 2 ? undefined : Math.min(WEEK[dayDate(n).getUTCDay()], { orbiter: 0, carrierjet: 1 }[id] ?? 2);   // the shuttle's pull-up is hard enough by itself
export const startText = (sc) => { const m = Math.round(Math.abs(sc.offset) / 10) * 10; return m < 100 ? 'Lined up' : `${m} m ${sc.offset < 0 ? 'left' : 'right'} of the line${sc.high > 8 ? ', high' : sc.high < -8 ? ', low' : ''}`; };
export function makeScenario(id, site, wx, tod, seed, day = 0, level) {
  const r = rng(seed), W = WEATHER[wx], f = FLEET[id], S = SITES[site];
  const lim = light(id) ? 13 : id === 'orbiter' ? 12 : 40;
  const wk = Math.min(lim, W.wind * (.65 + .35 * r()));
  let side = (r() < .5 ? -1 : 1) * (W.id === 'windy' ? 72 : 20 + r() * 60);   // degrees off the nose
  if (S.carrier) side *= .12;
  return { day, plane: id, site, weather: wx, time: tod, seed, windKt: Math.round(wk), windOff: side,
    turb: W.turb * (light(id) ? .7 : 1), offset: (r() - .5) * (f.glider ? 160 : 120), high: 0, stop: stopLine(f, S, W, day), ...(day !== 1 && !S.carrier ? { tz: Math.round(Math.max(45, f.aim * .35)), sz: f.glider ? 85 : Math.round(Math.max(20, Math.min(36, f.len * .5))) } : {}), ...(level > 0 ? wide(f, S, level, r) : {}) };   // tz, sz: half the length of the touchdown and stopping zones, in metres. Day 1 was flown with a line.
}
function wide(f, S, level, r) {   // scaled to the plane's distance out, so a small trainer gets a small detour
  const k = f.start * (S.carrier ? .6 : f.glider ? .5 : 1), side = r() < .5 ? -1 : 1, a = level === 2 ? .125 + r() * .035 : .065 + r() * .03;
  return { offset: Math.round(side * k * a), high: f.glider || S.carrier ? 0 : Math.round((r() < .6 ? 1 : -.6) * f.start * (level === 2 ? .009 : .006) * (.5 + r() * .5)) }; }
// Where the stop line is painted: reachable with firm, not maximum, braking. The shuttle has one chance and a chute, so its zone sits where full speed brake, chute and brakes really stop it.
// Planes with reverse thrust, from flight 6 on. Metres to the middle of the zone on a dry, wet and snowy runway, measured by landing each one in the simulator:
// touch down on target and there is time to react; touch down long or fast and it takes full reverse and full brakes to stop at the zone or just past it.
// Flights 1 to 5 keep the zone they were flown with, or their scores would stop adding up.
const REV = {commuter: [720, 780, 840],
  bizjet: [930, 1050, 1180],
  narrow: [1150, 1300, 1480],
  wide: [1330, 1500, 1690],
  jumbo: [1400, 1570, 1780],
  super: [1370, 1560, 1810],
  airlifter: [830, 900, 990],
  sst: [1520, 1680, 1880]};
export function stopLine(f, S, W, day = 0) {
  if (S.carrier) return 0;
  if (REV[f.id] && !(day >= 1 && day <= 5)) return Math.min(S.L - 130, REV[f.id][W.snow ? 2 : W.wet > .5 ? 1 : 0]);
  const v = f.vref * .5144 * .95, a = f.glider ? W.snow ? 3.4 : W.wet > .5 ? 3.83 : 4.17 : W.snow ? 1.55 : W.wet > .5 ? 1.95 : 2.35;
  return Math.round(Math.min(S.L - 130, f.aim + v * 1.5 + v * v / (2 * a)) / 10) * 10;
}
// A 14-day rota deals every aircraft once, so nothing repeats back to back.
// The carrier jet always meets the ship and the orbiter always gets a long runway.
// The first two weeks are hand-picked so launch opens strong.
const LAUNCH = [['jumbo', 'maarten', 'scattered', 'golden'], ['orbiter', 'spaceport', 'scattered', 'dawn'], ['orbiter', 'spaceport', 'clear', 'golden'], ['carrierjet', 'carrier', 'scattered', 'sunset'], ['narrow', 'london', 'rain', 'dawn'],
  ['trainer', 'queenstown', 'clear', 'afternoon'], ['commuter', 'innsbruck', 'windy', 'day'], ['super', 'vegas', 'clear', 'night'], ['fighter', 'keflavik', 'overcast', 'afternoon'], ['bizjet', 'tromso', 'snow', 'sunset'],
  ['wide', 'orlando', 'storm', 'afternoon'], ['airlifter', 'desert', 'windy', 'golden'], ['sst', 'london', 'fog', 'day'], ['attack', 'denver', 'clear', 'sunset'], ['wing', 'spaceport', 'scattered', 'night']];
export function daily(n) {
  if (n <= LAUNCH.length) return makeScenario(...LAUNCH[n - 1], 5000 + n * 31, n, levelFor(n, LAUNCH[n - 1][0]));
  const m = n - 1, block = Math.floor((m - 1) / 14), idx = (m - 1) % 14;   // one day behind, since the shuttle got a second day at launch
  const order = shuffle(Object.keys(FLEET).filter(k => k !== 'classic'), rng(9176 + block * 77));
  const sites = shuffle(Object.keys(SITES).filter(k => k !== 'carrier'), rng(4401 + block * 131));
  const id = order[idx] === 'trainer' && block % 2 ? 'classic' : order[idx], r = rng(70001 + m * 7919), f = FLEET[id];
  let site;
  if (id === 'carrierjet') site = 'carrier';
  else if (id === 'orbiter') site = r() < .65 ? 'spaceport' : 'desert';
  else for (let i = 0; i < 12; i++) { site = sites[(idx + i) % 12]; if (heavyOK(id, SITES[site]) && !(site === 'spaceport' && !f.mil)) break; }
  const b = SITES[site].biome;
  let wx = pick(b === 'snow' || b === 'tundra' ? ['clear', 'scattered', 'snow', 'snow', 'windy', 'overcast'] : b === 'desert' ? ['clear', 'clear', 'scattered', 'windy', 'storm']
    : ['clear', 'scattered', 'scattered', 'overcast', 'windy', 'rain', 'storm', 'fog'], r);
  if (id === 'orbiter') wx = pick(['clear', 'scattered'], r);
  if (light(id) && wx === 'storm') wx = 'scattered';
  const tod = pick(['dawn', 'day', 'afternoon', 'golden', 'sunset', 'night'], r);
  return makeScenario(id, site, wx, tod, 5000 + n * 31, n, levelFor(n, id));
}

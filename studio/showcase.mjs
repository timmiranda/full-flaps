// Free-flight films. Finds a good landing, writes the script, times the shots to the voice.
//   node studio/showcase.mjs shuttle|supersonic|replay folder    replay is the day's best real landing (DAY, SITE and STUDIO_KEY)
//      then: node studio/render.mjs folder/shuttle.json folder/shuttle.mp4
import { writeFileSync } from 'node:fs'; import { makeScenario, daily, dayNumber, FLEET, SITES, WEATHER } from '../src/data.js'; import { decode, refly } from '../src/flightlog.js'; import { bot } from '../tests/bots.mjs'; import { speak } from './finish.mjs'; import { both } from './script.mjs';
const best = async () => { const day = +process.env.DAY || dayNumber(), r = await fetch(`${process.env.SITE}/api/studio/${day}?n=5`, { headers: { authorization: `Bearer ${process.env.STUDIO_KEY}` } }); if (!r.ok) throw new Error(`server said ${r.status}`); const F = (await r.json()).flights.sort((a, b) => b.score - a.score); if (!F.length) throw new Error('Nobody has flown yet'); return { sc: daily(day), day, log: F[0].log, name: String(F[0].name).replace(/[^\p{L}\p{N} .'-]/gu, ' ').trim() }; };
const FILMS = {
  replay: { best, build: (k) => { const S = SITES[k.sc.site], W = WEATHER[k.sc.weather], f = FLEET[k.sc.plane]; return [
    { say: `This is the landing of the day. The ${f.name}, at ${S.name}.`, cam: 'orbit', at: 3, a: .35, b: 1.0, r: 2, h: .22, min: 3.8, title: 'Landing of the day' },
    { say: `${W.name}, wind ${words(k.sc.windKt)} knots, and ${k.name} is at the controls.`, cam: 'chase', at: k.td - 27, x: .3 },
    { say: 'This is the part where it gets quiet. Hold the line, and let it come down.', cam: 'pit', at: k.td - 17, tilt: -.12 },
    ...(k.sc.site === 'maarten' ? [{ say: 'Right over the beach.', cam: 'fixed', at: k.beach - 2.2, pos: [-19, 1.9, k.beachZ - 14], min: 3.8, max: 98, fill: .8 }] : []),
    { say: `Touchdown! ${k.fpmWords} feet a minute.`, cam: 'fixed', at: k.td - 3, delay: 3.1, min: 6.6, max: 80, fill: 1 },
    { ...both((x) => `That's ${x} points for ${k.name}, the best of the day.`, k.score), cam: 'orbit', at: k.end - 9, a: 1.15, b: .75, r: 2.1, h: .14, min: 4.2, title: k.name, sub: `${k.score} points` },
    { say: "There's a new plane every day. Tomorrow, this could be you.", cam: 'orbit', at: k.end - 4.6, a: .75, b: .35, r: 2.1, h: .14, min: 4, tail: 1.2, title: 'Your turn', sub: 'Play free. Link in bio.' }]; } },
  shuttle: { sc: ['orbiter', 'spaceport', 'scattered', 'dawn', 6], bot: 32, build: (k) => [
    { say: 'Yes, you can land the space shuttle in this game.', cam: 'orbit', at: 1, rate: 1, a: .35, b: 1.0, h: .3, min: 3.4, title: 'Land the space shuttle' },
    { say: "There are no engines. You're flying a glider the size of an airliner, and you get one shot at the runway.", cam: 'chase', at: 4.5 },
    { say: 'You come in way too fast. So the tail splits open. That is your speed brake.', cam: 'orbit', at: 7, a: 2.45, b: 2.9, r: 1.7, h: .3 },
    { say: 'Nose down, holding three hundred knots.', cam: 'pit', at: 15, tilt: -.14, min: 3.6 },
    { say: 'At eighteen hundred feet, you pull up.', cam: 'chase', at: k.pull - 1.2, x: -.5, min: 3.6 },
    { say: 'Now hold the nose up and wait for the runway to come to you.', cam: 'pit', at: k.td - 9.5, tilt: -.1, min: 4 },
    { say: `Touchdown! ${k.fpmWords} feet a minute. That's smooth.`, cam: 'fixed', at: k.td - 2.6, delay: 2.7, min: 6.6, max: 60, fill: 1 },
    { say: 'Nose down, pop the drag chute, and stop in the zone.', cam: 'orbit', at: k.chute - .4, a: 2.3, b: 1.7, r: 2.7, h: .24, min: 4.4 },
    { ...both((x) => `This one scored ${x}. What would you get?`, k.score), cam: 'orbit', at: k.end - 6, a: 1.0, b: .3, r: 2.3, h: .12, min: 5, tail: 1.4, title: 'Your turn', sub: 'Play free. Link in bio.' }] },
  supersonic: { sc: ['sst', 'maarten', 'scattered', 'golden', 6], bot: 12, build: (k) => [
    { say: "This is the supersonic airliner. And yes, you can land it.", cam: 'orbit', at: 4, rate: 1, a: .4, b: 1.1, r: 2, h: .2, min: 3.8, title: 'Land a supersonic airliner' },
    { say: "It was built to go faster than sound. So down here, it doesn't really want to fly.", cam: 'chase', at: 14, x: .35 },
    { say: 'The nose sits so high, you can barely see the runway.', cam: 'pit', at: k.td - 20, tilt: -.12 },
    { say: 'And you come in right over the beach.', cam: 'fixed', at: k.beach - 2.2, pos: [-19, 1.9, k.beachZ - 14], min: 3.8, max: 98, fill: .8 },
    { say: `Don't pull too hard, or the tail hits first.`, then: { say: `Touchdown! ${k.fpmWords} feet a minute.`, delay: 4.1 }, cam: 'fixed', at: k.td - 4, min: 7.4, max: 86, fill: 1.1 },
    { ...both((x) => `That's ${x} points. Think you can beat it?`, k.score), cam: 'orbit', at: k.end - 9, a: 1.15, b: .45, r: 2.1, h: .14, min: 5.2, tail: 1.4, title: 'Beat this landing', sub: 'Play free. Link in bio.' }] } };
const ones = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), tens = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), words = (n) => n < 20 ? ones[n] : n < 100 ? tens[n / 10 | 0] + (n % 10 ? ' ' + ones[n % 10] : '') : ones[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '');
const [name, dir] = [process.argv[2], process.argv[3] || '.'], F = FILMS[name], b0 = F.best && await F.best(), sc = b0?.sc || makeScenario(...F.sc), b = b0 || await bot(sc, F.bot), r = refly(sc, await decode(b.log)), n = r.path.length / 7, P = (i, j) => r.path[i * 7 + j], find = (g) => { for (let i = 0; i < n; i++) if (g(i)) return i / 10; }, td = r.fl.touch.t, f = FLEET[sc.plane];
const k = { sc, name: b0?.name, td, end: r.secs, score: r.score, fpmWords: words(Math.round(r.fl.touch.fpm)).replace(/^./, c => c.toUpperCase()), pull: find(i => (P(i, 1) - f.gearH) * 3.281 < 1800), beachZ: 325 }; { const { heightField } = await import('../src/terrain.js'), g = heightField(SITES[sc.site]); if (g.wet) { let z = 0; while (z < 900 && !g.wet(-19, z)) z += 4; k.beachZ = z + 8; } } k.beach = find(i => P(i, 2) < k.beachZ); k.chute = td + 4;
{ const { Flight } = await import('../src/physics.js'), { unpack, H, EVERY } = await import('../src/flightlog.js'), { heightField } = await import('../src/terrain.js'), { SITES } = await import('../src/data.js'), log = await decode(b.log), fl = new Flight(sc, heightField(SITES[sc.site])); let c; for (let i = 0; !fl.done; i++) { if (i % EVERY === 0) c = unpack(log, i); fl.step(H, c); if (fl.chute > 0) { k.chute = i * H; break; } } }
const S = F.build(k), { len } = speak(S.map(s => s.then || s), process.env.VOICE), lines = [], shots = []; let t = 0; S.forEach((s, i) => { const d = s.then?.delay ?? s.delay ?? .15, L = Math.round(Math.max(s.min || 0, d + len[i] + .3 + (s.tail || 0)) * 24) / 24, { say, delay, tail, min, then, cap, ...cam } = s; if (then) lines.push({ t: +(t + .15).toFixed(2), say }); lines.push({ t: +(t + d).toFixed(2), say: then?.say || say, cap }); shots.push({ rate: 1, ...cam, min: s.cam === 'fixed' ? 9 : undefined, from: t, to: t + L }); t += L; });
writeFileSync(`${dir}/${name}.json`, JSON.stringify({ kind: 'showcase', music: { shuttle: 'afterburner' }[name] || 'departure', voice: process.env.VOICE, scenario: sc, log: b.log, shots, lines })); console.log(k, 'film', t.toFixed(1), 's'); for (const s of shots) console.log(s.cam, s.from.toFixed(1), s.to.toFixed(1), 'flight', s.at.toFixed(1));

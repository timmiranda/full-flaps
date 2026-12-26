// What the voice says in the daily films. Each line has a few versions, so the days don't all sound the same.
// Change the words here. Times are seconds into the film. cap: '' means no spoken captions, for screens already full of text.
import { daily, FLEET, SITES, WEATHER } from '../src/data.js';
const n = (x) => x.toLocaleString('en-US').replace(/,/g, '');   // the voice reads 1200 better than 1,200
const O = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), T = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), two = (x) => x < 20 ? O[x] : T[x / 10 | 0] + (x % 10 ? ' ' + O[x % 10] : '');
export const spoken = (x) => x >= 1000 ? 'a perfect one thousand' : x < 100 ? two(x) : O[x / 100 | 0] + ' hundred' + (x % 100 ? ' and ' + two(x % 100) : '');   // written out, because the voice slurs digits
const plane = (id) => FLEET[id].name, clean = (s) => s.replace(/[^\p{L}\p{N} .'-]/gu, ' ').replace(/[_-]+/g, ' ').trim();
export const both = (f, score) => ({ say: f(spoken(score)), cap: f(String(score)) });   // words for the voice, digits for the captions
// The narrator changes every week. Reorder, add or remove voices here.
export const VOICES = ['af_heart', 'am_michael', 'am_fenrir', 'bm_george'], voiceFor = (day) => VOICES[Math.floor((day - 1) / 7) % VOICES.length];
export function script(D, film = {}) {
  const sc = daily(D.day), f = FLEET[sc.plane], S = SITES[sc.site], car = !!S.carrier, pick = (...a) => a[D.day % a.length], w = WEATHER[sc.weather];
  if (D.kind === 'challenge') return [
    { t: .15, say: pick("Today, you're landing this.", "Here's today's plane.", "Think you can land this one?") + ` The ${f.name}.` },
    { t: 3.75, say: car ? 'And the runway is a ship.' : `The runway is ${S.name}. ${w.name}, wind ${sc.windKt} knots.` },
    { t: 7.0, say: 'Everyone in the world gets this exact landing.' },
    { t: 10.6, say: pick("One day only. Show me your score.", "You've got until midnight Eastern. Go beat it.", "New one tomorrow. How close can you get?") }];
  const pilots = D.pilots || film.count, total = D.total || film.count, crashes = D.crashes ?? 0, win = clean(film.winner || ''), score = D.top?.[0]?.score ?? Math.max(...D.flights.map(x => x.score)), next = daily(D.day + 1), T = car ? [0, 4.6, 9.6, 14, 19, 25] : [0, 4.8, 10, 15, 19.6, 25.6], perfect = D.perfect ?? score >= 1000, aces = (D.top || []).filter(x => x.score >= 1000).length, xmas = D.day === 4 ? 'On Christmas Day, ' : '', cap1 = (x) => x[0].toUpperCase() + x.slice(1); if (perfect) T[5] += 4;
  return [
    { t: .15, say: perfect ? cap1(`${xmas}${n(total)} attempts at this landing. ${aces > 1 ? 'Watch for the perfect ones.' : 'Only one was perfect.'}`) : pilots === total ? pick(`${n(pilots)} people tried to land this plane. Here they all are, at once.`, `This is ${n(pilots)} pilots, all landing at the same time.`) : pick(`${n(total)} attempts at one landing, all at the same time.`, `One landing. ${n(total)} attempts. Here they come.`) },
    { t: T[1] + .1, say: car ? pick('Four wires on the deck, and most of them are aiming for the third.', 'That deck is short. Miss the wires, and you go around.') : pick('Some of these are smooth. Some of these are really not.', 'Watch the touchdown. You can see who came in too fast.') },
    { t: T[2] + .1, say: crashes ? pick(`${n(crashes)} of them crashed. The rest are trying to stop in that turquoise zone.`, `${n(crashes)} crashes. Everyone else is braking for the zone.`).replace(/The rest.*|Everyone.*/, (m) => car ? '' : m) : 'And nobody crashed. Not one.' },
    { t: T[3] + .1, say: pick("Here's every flight path. The orange one won.", 'Every line is a real person. Orange is the winner.').replace('a real person', D.demo ? 'one pilot' : 'a real person') },
    perfect ? { t: T[4] + .1, say: `This is ${win}. ${car ? 'Third wire. ' : ''}Right on the centerline. Right on speed. A perfect one thousand.`, cap: '' } : { t: T[4] + .1, ...both((x) => `This is ${win}, with ${x} points. ${pick('Look how smooth that is.', "That's how you do it.")}`, score) },
    { t: T[5] + .1, say: `Next up, the ${plane(next.plane)} at ${SITES[next.site].name}. Come fly it.`, cap: '' }];
}

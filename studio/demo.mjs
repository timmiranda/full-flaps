// Demo data with simulated pilots: node studio/demo.mjs <day> <pilots> <folder>
import { writeFileSync } from 'node:fs'; import { daily } from '../src/data.js'; import { bot } from '../tests/bots.mjs';
const [day, n, dir] = [+process.argv[2] || 1, +process.argv[3] || 200, process.argv[4] || '.'], sc = daily(day), F = []; for (let i = 1; i <= n; i++) { const b = await bot(sc, i); F.push({ id: i, name: `Test pilot ${i}`, score: b.score, how: b.how, log: b.log }); }
writeFileSync(`${dir}/recap-${day}.json`, JSON.stringify({ kind: 'recap', demo: 1, day, pilots: n, total: n, crashes: F.filter(f => f.how === 'crash').length, flights: F })); F.sort((a, b) => b.score - a.score); writeFileSync(`${dir}/challenge-${day}.json`, JSON.stringify({ kind: 'challenge', day, demoLog: F[0].log }));

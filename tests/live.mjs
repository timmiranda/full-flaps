// Opens the live site in a real browser, checks every file loads, the menu appears and a flight starts.
//   SITE=https://... node tests/live.mjs
import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs';
const SITE = process.env.SITE.replace(/\/$/, ''), bad = []; mkdirSync('shots', { recursive: true });
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const [name, o] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const c = await br.newContext(o), p = await c.newPage(); p.setDefaultTimeout(120000);
  p.on('pageerror', e => { bad.push(`${name}: ${e.message}`); }); p.on('console', m => m.type() === 'error' && bad.push(`${name} console: ${m.text().slice(0, 300)}`)); p.on('requestfailed', r => bad.push(`${name} failed: ${r.url()} ${r.failure()?.errorText}`)); p.on('response', r => { if (r.status() >= 400) bad.push(`${name} ${r.status()}: ${r.url()}`); });
  await p.goto(`${SITE}/?q=low&test`); try { await p.waitForFunction(() => window.G && document.getElementById('load').classList.contains('off'), null, { timeout: 90000 }); } catch { bad.push(`${name}: stuck on "${await p.textContent('#loadT')}"`); }
  console.log(name, '|', await p.textContent('#hName'), '|', await p.textContent('#hSite'), '|', await p.evaluate(() => window.G?.state)); await p.evaluate(() => window.G?.step(2)); await p.screenshot({ path: `shots/${name}-menu.png` });
  await p.evaluate(() => { window.G?.begin(); window.G?.step(60); }); console.log(name, 'after take over:', await p.evaluate(() => [window.G?.state, window.G?.fl.pos.map(Math.round)])); await p.screenshot({ path: `shots/${name}-flight.png` }); await c.close(); }
const b = await fetch(`${SITE}/api/day/1`); console.log('leaderboard', b.status, (await b.text()).slice(0, 120)); if (!b.ok) bad.push('leaderboard ' + b.status);
await br.close(); if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); } console.log('All good');

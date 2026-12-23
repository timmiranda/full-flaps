// Publishes a release in two steps, so nobody can ever get a new page that asks for files a Cloudflare server hasn't received yet.
//   1. both the running release's files and the new ones, still behind the old page   2. the new page
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
const TAG = /src="(s-\w+)\/main\.js"/;
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(20000) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); } catch { } await new Promise(r => setTimeout(r, 1500 * (i + 1))); } return null; };
export async function release(url, publish, { dir = 'www', wait = 75 } = {}) {
  const page = readFileSync(`${dir}/index.html`, 'utf8'), sw = readFileSync(`${dir}/sw.js`, 'utf8'), now = page.match(TAG)?.[1], old = (await get(`${url}/?fresh=${Date.now()}`))?.toString('utf8'), was = old?.match(TAG)?.[1];
  if (!was || was === now) { console.log(was ? 'Same game code, publishing in one step' : 'No running release found, publishing in one step'); await publish(); return 1; }
  const oldSw = await get(`${url}/sw.js?fresh=${Date.now()}`), list = JSON.parse((await get(`${url}/${was}/files.json`)) || readFileSync(`${dir}/${now}/files.json`)), miss = [];
  await Promise.all(list.map(async f => { const b = await get(`${url}/${was}/${f}`); if (!b) return miss.push(f); mkdirSync(dirname(`${dir}/${was}/${f}`), { recursive: true }); writeFileSync(`${dir}/${was}/${f}`, b); }));
  if (!oldSw || miss.includes('main.js')) { console.log('The running release could not be read, publishing in one step'); await publish(); return 1; }
  writeFileSync(`${dir}/${was}/files.json`, JSON.stringify(list.filter(f => !miss.includes(f)))); console.log(`Step 1: ${now} joins ${was}`, miss.length ? `(not there: ${miss.join(', ')})` : '');
  writeFileSync(`${dir}/index.html`, old); writeFileSync(`${dir}/sw.js`, oldSw); try { await publish(); await new Promise(r => setTimeout(r, wait * 1000)); } finally { writeFileSync(`${dir}/index.html`, page); writeFileSync(`${dir}/sw.js`, sw); }
  console.log(`Step 2: the page moves to ${now}`); await publish(); return 2;
}

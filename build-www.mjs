// Copies just the game into www/, for the website and for the iOS and Android apps.
// Each release's code goes in a folder named after its contents, so a player can never get a mix of old and new files.
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
mkdirSync('www', { recursive: true }); for (const f of readdirSync('www')) if (/^(src|s-\w+|vendor|fonts|icons|photos|cards)$/.test(f)) rmSync(`www/${f}`, { recursive: true, force: true });   // keeps www/films
const h = createHash('sha256'); for (const f of ['index.html', 'style.css', 'sw.js', ...readdirSync('src', { recursive: true }).filter(f => /\.js$/.test(f)).sort().map(f => 'src/' + f)]) h.update(readFileSync(f)); const V = h.digest('hex').slice(0, 10);
for (const f of ['manifest.json', 'vendor', 'fonts', 'icons', 'photos', 'cards']) cpSync(f, `www/${f}`, { recursive: true }); cpSync('src', `www/s-${V}`, { recursive: true }); cpSync('style.css', `www/s-${V}/style.css`);
const put = (f, prs) => { let s = readFileSync(f, 'utf8'); for (const [a, b] of prs) { if (!s.includes(a)) throw new Error(`${f}: no ${a}`); s = s.replaceAll(a, b); } writeFileSync(`www/${f}`, s); };
put('index.html', [['src="src/main.js"', `src="s-${V}/main.js"`], ['href="style.css"', `href="s-${V}/style.css"`]]); put('sw.js', [["VERSION = 'dev'", `VERSION = 'ff-${V}'`], ['`src/', `\`s-${V}/`], ["'style.css'", `'s-${V}/style.css'`]]);
cpSync('style.css', 'www/style.css'); { let s = readFileSync(`www/s-${V}/style.css`, 'utf8'); writeFileSync(`www/s-${V}/style.css`, s.replace(/url\((["']?)(?!data:|https?:|\/|#)(\.\/)?/g, 'url($1../')); } console.log('release', V);

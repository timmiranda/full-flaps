// Copies just the game into www/ for the iOS and Android apps.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
for (const f of ['src', 'vendor', 'fonts', 'icons', 'photos']) rmSync(`www/${f}`, { recursive: true, force: true }); mkdirSync('www', { recursive: true });   // keeps www/films
for (const f of ['index.html', 'style.css', 'manifest.json', 'sw.js', 'src', 'vendor', 'fonts', 'icons', 'photos']) cpSync(f, `www/${f}`, { recursive: true });

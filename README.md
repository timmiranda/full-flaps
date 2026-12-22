# Full Flaps

A daily landing game. One aircraft, one runway and one weather every 24 hours, the same for everyone.
Plain JavaScript and three.js. There is no build step and nothing loads from another site.

## Put it online

See LAUNCH.md for the full setup with the leaderboard and daily videos.

For the game alone, with no leaderboard, run `npm run www` and upload the `www` folder to any static host over https.
Opening index.html by double-clicking does not work, because browsers block modules on file://.
When you change the game, raise `VERSION` in `sw.js` so returning players get it.

For the iPhone and Android apps, set `window.SF_API` to your site address in a small script tag
at the top of index.html, so the app can reach the leaderboard.

## Build the iPhone app

You need a Mac with Xcode, and an Apple Developer account to submit.

1. `npm install`
2. `npm run www && npx cap add ios`
3. `npm run ios` opens Xcode. Choose your team, then run it on your phone.
4. Use `icons/icon-1024.png` for the app icon.
5. For tilt steering, add `NSMotionUsageDescription` to Info.plist with a short reason.

Change `appId` in `capacitor.config.json` before your first upload. It cannot be changed afterwards.
Android is the same with `npx cap add android` and `npm run android`.

Apple can reject apps that are only a repackaged website (guideline 4.2). This build runs fully offline and uses
native vibration. The worldwide leaderboard helps too.

## Edit the game

| File | What it holds |
|---|---|
| `src/data.js` | Aircraft, airports, weather, daily schedule. Start here. |
| `src/physics.js` | Flight model and scoring |
| `src/aircraft.js` | Aircraft shapes and paint |
| `src/world.js` | Sky, terrain, airports, carrier, weather |
| `src/cockpit.js` | Cockpits and instruments |
| `src/main.js` | Controls, cameras, screens |
| `src/scores.js`, `src/online.js` | Logbook on the device, and the worldwide board |
| `src/flightlog.js` | Records flights and replays them exactly |
| `server/` | Leaderboard server and database |
| `studio/` | Daily videos and the score checker |

`npm test` flies every aircraft in every weather with an autopilot.

Try any combination by link: `?plane=super&site=vegas&wx=storm&time=night`, or a given day with `?day=5`.
Add `&q=low`, `medium` or `high` to force the graphics level.

## Credits

three.js (MIT). B612 and Barlow Condensed fonts (SIL Open Font License). Aerial photos of Cape Spaceport: USGS The National Map and USDA NAIP, public domain (fetch with the "Fetch aerial photos" action, pack with `tools/sat_pack.py`). Everything else is original and generated in code.
Airports are stylised. Aircraft names and liveries are invented.

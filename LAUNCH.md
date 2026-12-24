# Launch guide

The game, the leaderboard and the daily videos run on two free services:
Cloudflare (the website and database) and GitHub (keeps the code and makes the videos each night).
There is nothing to install and nothing to type in Terminal.

## 1. Your part (about 10 minutes, once)

1. **GitHub.** Make a free account at github.com, then a new empty repository. Name it anything.
   Public is the better fit: its video time is free and unlimited. The game's code reaches every
   player's browser anyway, so the only extra thing people can see is the leaderboard and video code.
   A private repository works too, but the nightly videos would probably use up its free monthly time.
2. **Cloudflare.** Make a free account at dash.cloudflare.com. No card is needed for the free plan.
3. **Make the token.** Signed in to Cloudflare, open this link. The permissions are already filled in:
   https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22workers_scripts%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22d1%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22account_settings%22%2C%22type%22%3A%22read%22%7D%5D&accountId=%2A&zoneId=all&name=landing-game
   Press Continue to summary, then Create Token, and keep that page open.
4. **Copy two values into GitHub.** In your repository: Settings, Secrets and variables, Actions, New repository secret.
   - `CLOUDFLARE_API_TOKEN`: the token from step 3
   - `CLOUDFLARE_ACCOUNT_ID`: in Cloudflare, open Workers & Pages. It's shown on the right as Account ID.

The token is a password. Paste it only into GitHub, never into a chat or a file.

## 2. The rest is automatic

Put this folder in the repository (Claude can do it once GitHub is connected in Claude's settings).
"Put the game online" then runs by itself: it makes the database, publishes the game and shows its address
on the run's page in the Actions tab. If the code went in before the two secrets, open Actions,
choose "Put the game online" and press Run workflow.

After that:
- Any change to the code goes live by itself.
- Just after midnight Eastern (1 a.m. in summer) "Daily films and leaderboard check" re-flies the top scores,
  removes any that don't check out, makes the two narrated videos and puts them at
  `your-address/films/latest.json` with captions. The recap needs at least 5 flights that day.

To use your own domain, add it in Cloudflare under Workers, full-flaps, Settings, Domains, then add a
repository variable called `SITE` with the full address, starting with https://

If you go private, watch Settings, Billing: the nightly videos can take one to two hours. To shorten them,
lower `CROWD` or `SCALE` in `.github/workflows/daily.yml`.

## 3. Social accounts

Create the accounts yourself (Instagram, TikTok, YouTube, Facebook page), then connect
Instagram and Facebook in PostZen, and TikTok and YouTube in Metricool.
After that, Claude can post the two daily videos from `latest.json` on a schedule.

## Moderation

Rude names are blocked, but no filter is perfect, so glance at the top five before a recap goes out.
To remove a flight, use the database page in Cloudflare.
Players choose a nickname and are told that it and their flight can appear in videos.
Flight recordings are deleted after 14 days. Put that in the privacy policy the App Store will ask for.

## Music and the ending

Every video has background music that `studio/music.py` writes and plays itself, so it is free to use and there is nothing to credit.
Departure and afterburner take turns, one each day. A third, golden, is there if you want something mellow. Change the list or the loudness
at `TRACKS` and `VOLUME` in `studio/finish.mjs`, or add `"music": "golden"` to one film's data.

Every video ends with "Play free now. Get your name on the leaderboard." The spoken line is at `END` in `studio/finish.mjs`,
and `studio/endcard.mjs` draws the picture and the app icons.

## The voice

The narrator is Kokoro, an open voice that runs inside the video job. It costs nothing and needs no account.
- Daily scripts: `studio/script.mjs`. Showcase scripts (shuttle, supersonic): `studio/showcase.mjs`.
- The narrator changes every week, cycling through four voices. Edit the list at `VOICES` in `studio/script.mjs`.
- One voice for a single film: add `"voice": "am_michael"` to the film's data, or set the `VOICE` variable.
  Good ones: af_heart, af_bella, am_michael, am_fenrir, am_puck, bm_george.
- Change words or voice without redrawing the picture:
  `node studio/finish.mjs film.picture.mp4 film.film.json film.mp4`

## Make videos on your own Mac

`npm install --no-save playwright-core`, then `node studio/demo.mjs 1 200 /tmp` and
`GPU=1 node studio/render.mjs /tmp/recap-1.json recap.mp4`. This needs Chrome, ffmpeg and,
for the voice, `pip install kokoro-onnx soundfile scipy`.
Free-flight films: `node studio/showcase.mjs shuttle .` and then `GPU=1 node studio/render.mjs shuttle.json shuttle.mp4`.

## Selling the Captain's Pass

The shop stays closed until two things are set in the repository under Settings, Secrets and variables, Actions:
- Secret `STRIPE_KEY`: a restricted key from Stripe with Checkout Sessions set to Write, and Payment Intents and Charges set to Read.
- Variable `CONTACT`: the support email shown on the privacy and terms pages.

Then run "Put the game online". The price is `cents` in `server/shop.js`. Refund in Stripe and the pass switches off within a day of the player's next visit.
`node tests/shop.mjs` checks buying, sharing between devices and refunds without touching real money.
The store apps never show the web checkout.

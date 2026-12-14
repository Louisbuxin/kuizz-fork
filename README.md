# Kuizz

Multiplayer trivia game to play with friends, built with Next.js (App Router; the only extra runtime dependency is `web-push`, for notifications).

- **Party mode** — a host creates a quiz (number of questions + per-question timeout), everyone joins with a room code on their phone, the big screen goes on the TV, and each player picks their own theme (or random). Questions are served turn by turn from each player's theme. The host can **pause/resume** the game at any time.
- **Live parties** — the home page lists every ongoing party (code, host, players, progress) with a one-tap join.
- **Duel mode** — challenge a registered player picked from a live autocomplete over existing accounts (`/api/players`
  feeds the search; the API answers 404 for a name that has no account, so no challenge can be sent into the void). 1v1,
  timed questions, Elo rating updates after every duel.
- **Blindtest** — `audio` questions play a 30-second Deezer preview on the TV screen; the phones only show the
  prompt and options, so nobody can read the track title. Music themes ask for the artist, movie themes for the film
  behind the score. The host can pause, which pauses the clip too.
- **Leaderboard** — global Elo rankings.
- **Room lifecycle** — ended rooms are cleaned up automatically, and stale lobbies/paused rooms are swept after 2h of inactivity.
- **Question gallery** (`/gallery`) — every question in the bank, grouped by type and filtered by theme, rendered with the
  same components as the game. Click an option to test the reveal, or reveal every answer at once. It shows the answer
  key, so it requires a signed-in account.
- **Accounts** — username + password sign-up and sign-in (scrypt hashes, 30-day HttpOnly cookie sessions). Every game
  action is attributed to the signed-in account, so a username in a request body no longer grants anything.
- **PWA + notifications** — installable app (manifest, generated icons, service worker with offline caching) and Web Push
  notifications when someone challenges you to a duel, delivered even when the app is closed.

## Architecture

```
questions/bank.json        # data-only question bank — easy to regenerate/extend
lib/auth.js                # accounts: scrypt password hashes + signed-in session helpers
lib/questions/types.js     # question TYPE registry (text, truefalse, flag, emoji, map, audio)
lib/questions/loader.js    # validates bank.json against the type registry
lib/questions/countries.js # generated silhouette paths (Natural Earth 50m)
scripts/build-country-paths.mjs # regenerates them — npm run countries
lib/questions/clips.js     # generated Deezer track catalogue for `audio` questions — npm run clips
scripts/build-audio-clips.mjs # resolves/validates them against the Deezer API
app/api/clip/[id]/route.js # turns a track id into a fresh preview stream, cached until the signed URL expires
lib/game/engine.js         # generic quiz flow: phases, timers, scoring, public state
lib/game/modes/            # MODE plugins (party.js, duel.js) registered in modes/index.js
lib/game/bus.js            # pub/sub interface (in-memory; swap for Redis later)
lib/game/rooms.js          # in-memory room registry
lib/store/sqlite.js        # opens data/kuizz.db, creates the tables, imports legacy players.json
lib/store/players.js       # player/Elo store + password hashes (SQLite or Postgres)
lib/store/sessions.js      # session tokens (hashed) for the sign-in cookie
app/api/*/route.js         # REST + SSE endpoints, dispatching to game modes
app/api/questions/route.js # full answer key for /gallery — signed-in accounts only
app/components/question/   # client visual registry: one component per question type (AudioVisual plays the clip)
app/components/Gallery.jsx # /gallery: all questions, grouped by type, click to reveal
```

Adding a question type: add an entry in `lib/questions/types.js`, a visual component in
`app/components/question/` (registered in its `index.jsx`), and questions in `questions/bank.json`.
Adding a game mode: create `lib/game/modes/<mode>.js` and register it in `lib/game/modes/index.js`.

Map silhouettes are generated rather than hand-drawn: `npm run countries` reads Natural Earth 50m TopoJSON
(`world-atlas`, a dev dependency) and writes `lib/questions/countries.js` for every country referenced by a `map`
question. Each country is squeezed by its mean latitude and normalised into its own 100×100 frame, keeping only
islands near the mainland, then simplified with Douglas–Peucker (`KUIZZ_MAP_TOLERANCE`, default `0.25`;
`KUIZZ_MAP_SOURCE` picks another resolution, e.g. `countries-110m.json`). A `map` question whose `visual` has no
silhouette fails the loader at startup, so re-run the script after adding one.

## Blindtest clips

`audio` questions store a Deezer track id in `visual` and a human-readable credit in `source`:

```json
{ "theme": "movies", "type": "audio", "prompt": "Which film is this music from?", "visual": "6524423",
  "source": "Inception (2010) — Time, Hans Zimmer",
  "options": ["Interstellar", "The Dark Knight", "Inception", "Blade Runner 2049"], "answer": 2 }
```

Deezer preview URLs are signed and expire, so the bank never stores a URL: the TV plays `/api/clip/<id>`, which asks
the Deezer API for a fresh 30-second preview and caches it until shortly before it expires. Only track ids listed in
`lib/questions/clips.js` are served, so the route is not an open proxy. Playback needs outbound HTTPS to
`api.deezer.com` and the Deezer CDN at runtime, but no API key — Deezer previews are free and keyless.

`npm run clips` regenerates `lib/questions/clips.js` from every `audio` question in the bank and fails loudly when a
track id is unknown, has no preview stream, or when the `answer` option does not appear in the `source` credit — that
last check is what keeps a blindtest answer from drifting away from the actual clip. `--force` writes anyway.

Audio questions credit the artist/label on screen at reveal; the previews still belong to their rights holders.

## Run

```bash
mise install       # or: proto install — Node 26 is pinned in .mise.toml / .prototools / .node-version
npm install
npm run dev        # http://localhost:3000
```

Open `/` for the host screen and lobby list, `/tv?code=CODE` on the TV for the shared screen, and `/play?code=CODE` on
each phone. Open `/gallery` to review every question type at once.

## Accounts

Players create an account with a username and a password (at least 4 characters) on `/`, `/play` or `/gallery`, then
stay signed in through an HttpOnly `kuizz_session` cookie for 30 days. Passwords are stored as scrypt hashes with a
per-account salt; session tokens are stored hashed, so nothing readable is kept server-side. Log out from the home page.

Host controls (start, pause, next) live on the TV screen and work when that browser is signed in as the host — the usual
"create a party, open the TV link" flow shares the same browser session.

Names that exist in the store from before accounts existed have no password yet: the first sign-up for such a name
claims it and sets the password.

## PWA & push notifications

The app is installable ("Add to home screen"): `app/manifest.js` serves the manifest, `app/icon.svg` the favicon and
`public/icons/*.png` the PWA icons (regenerate with `npm run icons` — `scripts/build-icons.mjs` draws them with a
hand-rolled PNG encoder, no deps). `public/sw.js` is registered by `app/components/PwaRegister.jsx` in production
builds only: it precaches the app shell, serves `/_next/static/` and `/icons/` cache-first, never touches `/api/`
(so SSE streams keep working), and handles `push` / `notificationclick` to show and open duel challenges.

When a duel challenge is created, `lib/game/modes/duel.js` fires `sendChallengePush()` (`lib/push.js`, best-effort)
alongside the usual SSE event. The browser subscribes through the 🔔 button on the home page
(`app/components/NotifyToggle.jsx`) and the subscription is stored per player in the `push_subscriptions` table via
`POST /api/push/subscribe` (`/api/push/vapid` exposes the public key, `/api/push/unsubscribe` removes it).

VAPID keys come from `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` when set (generate a pair with
`npx web-push generate-vapid-keys`); otherwise they are generated once and stored in `data/vapid.json`, so mount the
Railway volume at `/app/data` (or set the env vars) to keep push subscriptions valid across deploys. Push needs a
secure context: it works on the `*.railway.app` HTTPS URL and on `localhost` in dev.

## Storage

Accounts, sessions, Elo and push subscriptions live in a single SQLite database at `data/kuizz.db` (WAL mode), opened
through Node's built-in `node:sqlite` — no extra dependency, Node 26 on the pinned toolchain. `KUIZZ_DATA_DIR` moves
the folder (used by the smoke test). On first open, a legacy `data/players.json` is imported and renamed to
`players.json.migrated`.

Set `DATABASE_URL` and the stores switch to Postgres instead (`players`, `sessions` and `push_subscriptions` tables,
created on boot), which is the option that allows more than one replica.

## Test

```bash
npm run build
npm test           # end-to-end smoke test on loopback (spawns next start)
```

The smoke test runs on its own SQLite file (`KUIZZ_DATA_DIR=data/test`) and covers the account flow (sign-up, wrong
password, duplicate username, sign-out), the gallery catalogue being closed to anonymous requests, the PWA assets
(manifest, service worker, icons) and push subscription endpoints, the full party + duel
flows using per-player session cookies, and a server restart to prove accounts, Elo and sessions survive it.

## Deploy on Railway

1. Push this repo to GitHub and create a new Railway project from it — `railway.json` sets the build (`npm run build`) and start (`npm start`) commands, with `/api/leaderboard` as healthcheck.
2. Mount a **volume** at `/app/data` so the SQLite database (and `vapid.json`) survives deploys and restarts — without it every deploy wipes accounts, sessions, Elo and push keys. Alternatively add the **Postgres** plugin and let Railway inject `DATABASE_URL`; the stores then use Postgres and no volume is needed (see `.env.example`). For stable Web Push across deploys, also set `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (`npx web-push generate-vapid-keys`).
3. Open the generated `*.railway.app` URL on the TV (`/tv?code=...`) and on phones (`/play?code=...`).

Note: the game server keeps rooms in memory, so run a **single replica**.

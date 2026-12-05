# Jumpa Sini

Private mobile web app for our group chat to decide where to eat in KL / Klang Valley.
Everyone drops where they're coming from → the app finds cafes or restaurants that are **fair by real driving time** (traffic-aware) → the group votes → the winner gets shared back to WhatsApp.

Spec: [SPEC.md](SPEC.md) · Google key setup: [docs/google-maps-setup.md](docs/google-maps-setup.md)

## Run locally

Needs Node 20.19+ (Node 22 LTS recommended).

```bash
npm install
cp .env.example .env.local   # then fill GROUP_PASSCODE + SESSION_SECRET
npm run dev
```

- No Redis env vars → plans are kept in memory (lost on restart). Fine for local dev.
- No Google keys yet → set `GOOGLE_MOCK=1` in `.env.local` to get fake places so you can click through everything. Map and place search box appear once `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` is set.

```bash
npm test        # unit tests (fairness, halal filter, opening hours, sessions, budget, plan lifecycle)
npm run build
```

## Deploy to Vercel

1. Push this repo to GitHub (private).
2. <https://vercel.com/new> → import the repo → Framework: Next.js (auto) → **Deploy** (first deploy will error until env vars exist — that's fine).
3. Project → **Storage** → **Create Database** → **Upstash (Redis)** → free plan → connect to the project. This adds the `KV_REST_API_*` env vars.
4. Project → **Settings → Environment Variables**, add for Production (and Preview if you want):
   - `GROUP_PASSCODE`
   - `SESSION_SECRET` (`openssl rand -base64 32`)
   - `GOOGLE_MAPS_SERVER_KEY`
   - `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`
   - `NEXT_PUBLIC_GOOGLE_MAP_ID` (optional)
   - `WHATSAPP_GROUP_URL` (optional, mark as **Sensitive** — `https://chat.whatsapp.com/...` invite link for one-tap copy + open)
   - `WHATSAPP_GROUP_NAME` (optional — label shown on share buttons, e.g. `Kopi Gang`)
5. **Deployments → ⋯ → Redeploy**.
6. Add `https://<project>.vercel.app/*` to the browser key's website restrictions in Google Cloud.
7. Post the link + passcode in the group chat.

To kick everyone out: change `GROUP_PASSCODE` and redeploy.

## How it stays at $0

App-side monthly/daily caps under Google's free allowance (`src/lib/budget.ts`), 24 h search cache, photos only on tap, plus Google Cloud quotas and a budget alert (see the setup guide). `GET /api/usage` shows this month's usage.

## Layout

```
src/lib/          domain logic (pure, unit-tested) + Google/Redis adapters
  search.ts       midpoint → Places search (3/6/10 km) → filters → drive times → fairness
  plans.ts        plan lifecycle: people, votes, search, lock, auto-lock, expiry
  halal.ts        "obviously non-halal" name/type heuristic
  hours.ts        open-at-meal-time (handles past-midnight supper spots)
  session.ts      signed passcode cookie
  stage.ts        map-stage maths: projection fit, decorative route paths, person colours, drive-time rows
  theme.ts        light/dark preference and the no-flash head script
  share-text.ts   WhatsApp invite and winner messages
src/app/api/      route handlers
src/app/          screens: /login, / (plans), /new, /p/[id] (gathering → searching → results → locked)
src/components/   UI kit, icons, map stage, pins, routes, sheets
src/proxy.ts      redirects to /login without a valid session
docs/design/      decorative street-map SVGs (light/dark) and the script that generates them
```

The UI has no emoji (icons only); `src/lib/__tests__/no-emoji.test.ts` enforces it. The plan page always shows a Google map when a browser key is set; without one (local/mock) it falls back to the static street map with projected pins.

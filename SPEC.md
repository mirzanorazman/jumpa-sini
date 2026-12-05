# Jumpa Sini — v1 spec

Private mobile web app for one KL / Klang Valley group chat to decide **where to eat** (breakfast, lunch, dinner, supper): everyone drops where they're coming from, the app finds cafes or restaurants that are **fair by real driving time**, the group votes, and the winner is shared back to WhatsApp.

UI language: English. App name: Jumpa Sini.

---

## 1. Core flow

1. Someone opens the app → enters the **group passcode** + their **display name** (first time per device only).
2. Home: list of **active plans** + big **New plan** button.
3. **New plan**: meal (Breakfast / Lunch / Dinner / Supper), date, time (pre-filled per meal, editable), **Cafe or Restaurant**, optional **cuisine** (single choice), and — restaurants only, tucked under "More options" — "Include non-halal places".
4. Creator gets the **plan link** (`/p/<id>`) and a **Share to WhatsApp** button to drop it in the chat.
5. Each person opens the link and adds where they're coming from: **Use my GPS**, **search a place/area** (Google autocomplete), or **tap a pin** on a Google map. The creator can also add people on their behalf ("Ali — from Shah Alam").
6. Anyone taps **Find places** → shortlist of **8 places**, ranked by fairness.
7. Everyone 👍s any number of places. Live updates (5 s polling while the tab is visible).
8. Voting ends when the **creator taps "Lock it in"** or at the **deadline** (default 1 h before the meal), whichever is first. Winner = most votes; tie → fairer place.
9. **Share to WhatsApp**: place name, rating, meal + time, Google Maps link, plan link.
10. Plan auto-deletes **2 days after the meal time**.

## 2. Meals & times

| Meal | Default time |
|---|---|
| Breakfast | 8:30 am |
| Lunch | 12:30 pm |
| Dinner | 7:30 pm |
| Supper | 10:30 pm |

Timezone fixed to `Asia/Kuala_Lumpur`. Places must be **open at the planned time** (handles hours that cross midnight, e.g. mamak open 6 pm–3 am).

## 3. Search & fairness

1. **Midpoint** = mean of participants' coordinates.
2. **Places API (New) Text Search** within a rectangle around the midpoint, radius **3 km → widen to 6 km → 10 km** if fewer than 8 places survive filtering.
   - Query: restaurant → `halal <cuisine> restaurant` (drop `halal` if the plan overrides it); cafe → `<cuisine> cafe`.
   - `includedType`: `restaurant` or `cafe`.
3. **Filters** (pure functions, unit-tested):
   - `businessStatus == OPERATIONAL`
   - open at the planned time (from `regularOpeningHours.periods`)
   - ≥ 20 reviews (cuts junk listings)
   - **Non-halal blocklist** (restaurants *and* cafes, unless restaurant override is on): name contains pork / babi / bak kut teh / char siu / char siew / siew yoke / siu yuk / beer / brewery, or type is `bar` / `pub` / `wine_bar` / `night_club`. "Pork-free" and "no pork" do **not** trigger it.
4. Pre-rank survivors by rating × log(reviews) and closeness to midpoint; keep top **10** candidates.
5. **Routes API Compute Route Matrix**, DRIVE, **TRAFFIC_AWARE** at the planned departure time (participants × 10 candidates).
6. Rank by **worst-case travel time** (lowest wins) → tie: total time → tie: rating. Keep **8**.
7. Fallback when the route-matrix budget is exhausted: straight-line distance, labelled "est.".

Max **10 people per plan**. Max **5 searches ("Find places") per plan**.

## 4. Result card

Name · ★ rating (reviews) · price level · area · "Open at 7:30 pm ✓" · per-person drive time ("Ali 22m · Siti 25m · You 19m") · 👍 count + who · **Open in Google Maps**. Tap to expand → loads **one photo** (with author attribution).

Map: Google map (Maps JavaScript API) showing participants (rounded) + shortlist pins. Places content is only displayed on Google maps, per Google's terms.

## 5. Auth & identity

- `GROUP_PASSCODE` env var. Login sets an httpOnly, HMAC-signed cookie (`SESSION_SECRET`) for **90 days** containing device id, display name, and a hash of the current passcode → **changing the passcode logs everyone out**.
- Display name editable anytime; no uniqueness.
- Login rate limit: **5 attempts / minute / IP**.
- Everything except `/login` requires the cookie (Next.js middleware), including API routes and plan links.
- Only the plan creator (by device id) can Lock it in, delete the plan, or remove people they added. Anyone can add themselves, vote, and run Find places.

## 6. Privacy

- Participant locations snapped to a ~0.005° grid (~500 m) before storage.
- Plans (locations, shortlist snapshot, votes) expire via Redis TTL 2 days after the meal.
- Only place IDs are meant for long-term storage under Google's terms; the shortlist snapshot lives only for the plan's short lifetime.

## 7. Cost guardrails — target $0/month

Google free monthly usage (verified on Google's pricing page):

| What we call | SKU | Free / month |
|---|---|---|
| Find places (needs rating + hours) | Places Text Search **Enterprise** | 1,000 requests |
| Drive times (traffic-aware) | Route Matrix **Pro** | 5,000 elements |
| Expanded-card photo | Place Photos (Enterprise) | 1,000 |
| Map loads | Dynamic Maps (Essentials) | 10,000 |
| Location search box | Autocomplete + Place Details Essentials | 10,000 / unlimited sessions |

Three layers:
1. **App-side budget guard** in Redis — hard monthly caps under the free allowance (Text Search 900, matrix elements 4,500, photos 900) and a daily cap (1/10th of monthly) to stop a runaway bug. When exceeded: friendly message (or straight-line fallback for drive times).
2. **Google Cloud quotas** lowered per-minute / per-day where the console allows.
3. **Budget alert** at RM 5.

Search results are cached in Redis for 24 h keyed by (query, rectangle, type) so re-runs with the same inputs are free.

## 8. Stack

- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel.
- **Upstash Redis** (Vercel Marketplace) for plans, votes, rate limits, budget counters, cache. In-memory fallback for local dev when no Redis env vars are set.
- Server-side Google calls only via route handlers (server key never reaches the browser). Browser key is used only for the map + autocomplete and is referrer-restricted.
- Vitest unit tests for: fairness ranking, halal/non-halal filter, open-at-time (incl. past midnight), location rounding, session cookie sign/verify, budget guard.

### Environment variables

| Var | Where |
|---|---|
| `GROUP_PASSCODE` | the passcode you post in the chat |
| `SESSION_SECRET` | random 32+ chars (`openssl rand -base64 32`) |
| `GOOGLE_MAPS_SERVER_KEY` | server key (Places API (New) + Routes API) |
| `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` | browser key (Maps JavaScript API + Places API (New)), referrer-restricted |
| `NEXT_PUBLIC_GOOGLE_MAP_ID` | Map ID (for advanced markers); optional, falls back to `DEMO_MAP_ID` |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `_TOKEN`) | set automatically by the Upstash integration |

## 9. Out of scope for v1

Multiple groups, history of past plans, transit/walking modes, reviews text, Malay UI, push notifications, end-to-end test suite.

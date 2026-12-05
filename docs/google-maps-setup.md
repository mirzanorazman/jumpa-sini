# Getting the Google Maps API keys (≈15 min)

**Does Google AI Pro cover this?** No. AI Pro is a Gemini / Google One consumer subscription; Google Maps Platform is billed separately through Google Cloud. What keeps you at $0 is Maps Platform's **free monthly usage per API**, plus the caps below.

You will end up with:
- a **server key** → `GOOGLE_MAPS_SERVER_KEY`
- a **browser key** → `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`
- (optional) a **Map ID** → `NEXT_PUBLIC_GOOGLE_MAP_ID`

---

## 1. Project + billing

1. Go to <https://console.cloud.google.com/> and sign in with your Google account.
2. Top bar project picker → **New project** → name it `jumpa-sini` → Create. Make sure it's selected.
3. Go to <https://console.cloud.google.com/google/maps-apis/start>. Google will ask you to **set up a billing account** with a card. This is required even for free usage — you're only charged beyond the free allowance.
   - New Google Cloud accounts often also get a one-off trial credit. Nice bonus, but the app doesn't rely on it.
   - If the onboarding wizard auto-creates a key called "Maps Platform API Key", either restrict it as in step 3 or delete it later.

## 2. Enable exactly three APIs

**APIs & Services → Library**, search and **Enable** each:

- **Maps JavaScript API**
- **Places API (New)** — not the one just called "Places API" (that's legacy)
- **Routes API**

## 3. Create the two keys

**APIs & Services → Credentials → + Create credentials → API key.** Do this twice, then click each key to edit it.

**Key 1 — server** (name it `jumpa-sini-server`)
- Application restrictions: **None** (Vercel has no fixed IP to lock to — this key is only ever used server-side, never sent to the browser).
- API restrictions: **Restrict key** → tick **Places API (New)** and **Routes API**.
- Save.

**Key 2 — browser** (name it `jumpa-sini-browser`)
- Application restrictions: **Websites** → add:
  - `http://localhost:3000/*`
  - `https://<your-vercel-project>.vercel.app/*` (add this once you know the Vercel URL)
- API restrictions: **Restrict key** → tick **Maps JavaScript API** and **Places API (New)**.
- Save.

## 4. (Optional) Map ID

Needed for nicer map pins. **Google Maps Platform → Map management → Create Map ID** → name `jumpa-sini`, type **JavaScript**, **Vector** → Save. Copy the Map ID. If you skip this, the app uses Google's `DEMO_MAP_ID`.

### Map style (light and dark)

The plan page map is styled in the cloud, on the Map ID (the JSON `styles` prop is ignored once a Map ID is set). **Google Maps Platform → Map Styles → Create style** → JavaScript → start from the light (Standard) base, then set:

| Feature | Light | Dark variant |
|---|---|---|
| Background / landscape | `#FBE9D8` | `#1C0D07` |
| Roads (local, arterial) | `#FFFFFF` | `#3A2014` |
| Highways | `#FFD7B5` | `#6A3016` |
| Water | `#F3D3B5` | `#3A1A0C` |
| Points of interest: labels and icons | off | off |
| Transit | off | off |

Set the light values on the style's **light** mode and the dark column on its **dark** mode, then **Map management → your Map ID → associate the style** and save. The app passes `colorScheme` (light or dark) from its own theme toggle, and remounts the map when you switch, so both variants are used. Changes can take a few minutes to show.

`DEMO_MAP_ID` (used when `NEXT_PUBLIC_GOOGLE_MAP_ID` is empty) can't be styled, so local dev without a Map ID shows Google's default look. That's expected.

## 5. Safety caps (this is what keeps it at $0)

The app has its own hard monthly/daily caps, but add Google-side caps too:

1. **Quotas.** APIs & Services → **Places API (New)** → **Quotas & System Limits**. Find the Text Search requests-per-minute (and per-day, if listed) quota → Edit → set it low (e.g. **10/min**, **40/day**). Repeat for **Routes API** (route matrix elements per minute, e.g. **200/min**) and for Place Photo requests if listed. Exact quota names shift occasionally — look for "SearchText", "ComputeRouteMatrix", "Photo".
2. **Budget alert.** Billing → **Budgets & alerts** → Create budget → scope: project `jumpa-sini` → amount **RM 5** → alerts at 50 % / 90 % / 100 %. Note: a budget only **emails** you; it doesn't stop spending. The quotas and the app's caps are what stop it.

## 6. Plug them in

Local (`.env.local` in the project root — never committed):

```
GOOGLE_MAPS_SERVER_KEY=...
NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY=...
NEXT_PUBLIC_GOOGLE_MAP_ID=...        # optional
GROUP_PASSCODE=...                   # what you'll post in the chat
SESSION_SECRET=...                   # run: openssl rand -base64 32
```

Vercel: Project → **Settings → Environment Variables** → add the same five. Then **Storage → Upstash (Redis) → Create/Connect** — it sets the Redis variables for you. Redeploy.

After the first deploy, go back to the **browser key** and add the real `https://….vercel.app/*` referrer if you hadn't yet.

---

### What the free allowance buys (per month)

| Used for | Google SKU | Free | App cap |
|---|---|---|---|
| Find places (rating + opening hours) | Text Search Enterprise | 1,000 | 900 |
| Traffic-aware drive times | Route Matrix Pro (per person×place) | 5,000 | 4,500 |
| Photo when a card is expanded | Place Photos | 1,000 | 900 |
| Map loads | Dynamic Maps | 10,000 | — |

For a 6-person group that's roughly 70+ full plans a month before anything degrades — and when a cap is hit the app falls back (straight-line distance, no photo) instead of charging you.

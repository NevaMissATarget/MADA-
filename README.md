# BAHRI.AI — Al Mirfa Port Smart Community & Heritage Hub

**Tadweer Hackathon — Track 2: Community**
Next.js (App Router, TypeScript) + Tailwind CSS v4 + Supabase.

BAHRI.AI connects the Al Mirfa fish market — live catch boards, VIP majlis
reservations and a transparent Red Crescent ledger — in **Arabic and English**.

---

## Step 3 scope (this build — final modules)

- **VIP smart-routing & escrow** (`app/api/vip/reserve/route.ts`, protected,
  zod-validated, Supabase auth with demo fallback): triggering **VIP Alert**
  in `/vendor` opens a live **30-minute priority countdown** (terracotta chip
  on the stall page, map drawer and vendor console) and logs one priority
  notification per saved VIP/restaurant contact
  (`public.vip_notifications`) with ready-to-send **wa.me deep links**.
  Buyers reserve a VIP lot from the map drawer or `/stall/[code]` after
  reading the escrow terms — the lot is atomically flipped
  `available → reserved` and booked with a 30-minute pickup window. The
  lifecycle is vendor-settled: **complete** (full total to the fisherman,
  catch sold) or **no-show / late-cancel → 50% penalty** credited to the
  fisherman's payout balance (`reserved → completed | no_show_penalty`,
  shown live in the vendor console).
- **Emirates Red Crescent micro-donations**: every transaction state change
  auto-writes a ledger row (`lib/redcrescent.ts`) — **+0.50 AED per completed
  fish sale** (vendor "Mark sold" goes through `app/api/sale/complete`) and
  **+1.00 AED per collected VIP cancellation penalty**. `/impact` shows total
  AED raised, transaction counts and recent **anonymized** entries, streaming
  via Realtime; the home data strip carries a compact **live counter widget**.
- **AI Multi-Cuisine Recipe Studio** (`app/api/ai/recipes/route.ts`): Z.ai
  `glm-4.7-flash` (`https://api.z.ai/api/paas/v4/`, `process.env.ZAI_API_KEY`,
  temperature `0.4`, zod-validated, clean curated fallback when no key is
  set). **"Cook this fish"** on any catch listing (or visiting `/recipes`)
  renders **three side-by-side cultural columns** — Emirates Style
  (Machboos/Salona/Madrooba), Indian Style (coastal curries/fries), and
  Continental Style (herb-crusted/pan-seared/meunière) — with cooking
  duration, servings, step-by-step method, a **voice/text recipe search bar**
  (Arabic/Urdu/Malayalam/English) and an **interactive ingredient checklist**
  (ticks persisted per fish in localStorage).

## Step 2 scope

- **Live interactive harbor map on `/`**: custom SVG dock plan of the Al
  Mirfa fish market (quay, Piers A/B, moored dhows, compass) with every stall
  from Supabase placed by zone — Open (emerald), Closed (hairline), Auction
  (navy), **VIP Alert radar pulse** (terracotta, CSS-animated). Streamed via
  **Supabase Realtime** (`postgres_changes` on `stalls` + `catches`).
- **Filters**: Open now, VIP catch, and species chips (Hamour, Kingfish/Kanaad,
  Shaari, Safi, Prawns) with live counts; non-matching berths dim out.
- **Manifest drawer**: click a berth → slide-over (RTL-aware) with hours,
  phone/WhatsApp, live catch rows (bilingual notes, VIP flags) and a
  **"Navigate to stall"** Google Maps link to the berth's coordinates.
- **Vendor hub `/vendor`**: one-time stall setup (stall number, names EN/AR,
  phone/WhatsApp, VIP buyer contacts, opening hours) → daily console with the
  big Open/Closed toggle, **Trigger VIP Alert**, and **Voice/Text Catch Drop**
  in **العربية (ar-AE), اردو (ur-PK), മലയാളം (ml-IN)** and English via the Web
  Speech API.
- **AI catch parser** `app/api/ai/translate-catch/route.ts`: `openai` SDK →
  `https://api.z.ai/api/paas/v4/`, model `glm-4.7-flash`, temperature `0.3`,
  `ZAI_API_KEY` server-side only, `zod`-validated JSON
  (`fish_en/fish_ar/qty_kg/price_aed/notes_en/notes_ar`). Without a key it
  returns a structured 503 and the console offers an identical manual form.
- **Bilingual poster & menu board**: `components/board/menu-board.tsx` renders
  the EN+AR board with a locally generated **QR code** linking to
  `/stall/[code]`; **Download poster (PNG)** draws a 2480×3508 px print-ready
  poster on canvas (fonts awaited, Arabic shaped by the platform); **Print
  board** prints only the board subtree.

## Step 1 scope (previous build)

- Design system: Limestone / Gulf Navy / Terracotta / Sea-Emerald, sharp
  corners (`rounded-[2px]`), `1px` hairline borders (`#D6CFC2`), no gradients,
  no glassmorphism.
- Typography: **Instrument Serif** (EN headings), **IBM Plex Sans** (EN UI),
  **IBM Plex Sans Arabic** (AR UI), **IBM Plex Mono** (stall numbers, AED
  prices, coordinates, UTC+4 clock).
- Full **EN ↔ العربية** toggle: swaps the dictionary **and** `<html dir>`.
- Supabase Auth: **Google OAuth** + **Email/Password**, with the role picker
  (**Buyer / Visitor** or **Port Vendor**) written into `profiles` by a
  `handle_new_user()` trigger.
- `supabase/schema.sql`: `profiles`, `stalls`, `catches`,
  `vip_reservations`, `red_crescent_ledger` — tables, Row-Level Security,
  triggers and **seed data for 6 Al Mirfa stalls** (Hamour, Kanaad, Shaari,
  Safi, Prawns).

## File structure

```
mada/
├── middleware.ts                     # Supabase session refresh on every request
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tsconfig.json
├── .env.example                      # copy to .env.local, never commit
├── supabase/
│   ├── schema.sql                    # full schema (Steps 1–3): tables, RLS,
│   │                                 # triggers, realtime, 6-stall seed
│   ├── migration-002-step2.sql       # upgrade path: hours, VIP alert, notes
│   └── migration-003-step3.sql       # upgrade path: escrow + notifications
├── types/
│   └── database.ts                   # hand-written DB types for the client
├── app/
│   ├── globals.css                   # design tokens + map/board/escrow/recipe styles
│   ├── layout.tsx                    # fonts, metadata, pre-hydration dir script
│   ├── page.tsx                      # hero + live harbor map + impact counter
│   ├── login/page.tsx                # sign in (Google + email/password)
│   ├── signup/page.tsx               # join (role picker + Google + email)
│   ├── vendor/page.tsx               # vendor hub (auth gate → console)
│   ├── stall/[code]/page.tsx         # public stall page — QR target
│   ├── impact/page.tsx               # Emirates Red Crescent live ledger
│   ├── recipes/page.tsx              # AI recipe studio
│   ├── auth/callback/route.ts        # OAuth / email-confirm code exchange
│   └── api/
│       ├── ai/translate-catch/route.ts  # GLM catch parser (temp 0.3, zod)
│       ├── ai/recipes/route.ts          # GLM recipe studio (temp 0.4, zod)
│       ├── vip/reserve/route.ts         # escrow: POST reserve + PATCH lifecycle
│       ├── vip/alert/route.ts           # priority notifications + wa.me links
│       └── sale/complete/route.ts       # mark sold + +0.50 AED auto-donation
├── components/
│   ├── navbar.tsx                    # nav, coords, clock, lang toggle, auth state
│   ├── footer.tsx
│   ├── clock.tsx                     # UTC+4 (GST) clock, mono
│   ├── countdown.tsx                 # live 30-min escrow / priority-window chips
│   ├── language-toggle.tsx           # EN ↔ العربية
│   ├── home/home-client.tsx          # hero, map, impact widget, pillars, systems
│   ├── map/
│   │   ├── harbor-map.tsx            # SVG dock plan, filters, realtime sync
│   │   └── stall-drawer.tsx          # manifest slide-over + escrow + recipes
│   ├── escrow/reserve-panel.tsx      # VIP escrow booking (terms → countdown)
│   ├── impact/
│   │   ├── impact-stats.tsx          # /impact page client (realtime totals)
│   │   └── live-counter.tsx          # compact home widget
│   ├── recipes/recipe-studio.tsx     # 3 cultural columns + search + checklist
│   ├── board/                        # menu board + poster + actions (Step 2)
│   ├── stall/stall-page-client.tsx   # public stall page client
│   ├── vendor/vendor-console.tsx     # setup + console + escrow + payouts
│   └── auth/                         # AuthShell, GoogleButton, login/signup forms
└── lib/
    ├── i18n/
    │   ├── dictionary.ts             # every EN/AR string in the app
    │   └── language-context.tsx      # provider, persists to localStorage
    ├── market.ts                     # server-side snapshot fetchers
    ├── market-shared.ts              # client-safe types, species, fallback seed
    ├── escrow.ts                     # 30-min window, 50% penalty, zod contracts
    ├── redcrescent.ts                # auto-donation writer (+0.50 / +1.00)
    ├── impact.ts                     # /impact aggregate snapshot
    ├── recipes.ts                    # recipe contract + GLM system prompt
    ├── recipes-fallback.ts           # curated bilingual fallback recipe sets
    ├── catch-parser.ts               # GLM prompt, zod contract, JSON extractor
    ├── speech.ts                     # shared Web Speech API helper
    ├── qr.ts                         # QR matrix (no external image API)
    └── supabase/
        ├── client.ts                 # browser client (anon key)
        ├── server.ts                 # server component / route handler client
        ├── middleware.ts             # updateSession helper
        └── admin.ts                  # service-role client, server-only guarded
```

## Setup

### 1. Environment

```bash
cp .env.example .env.local   # then fill in the four values
npm install
npm run dev                  # http://localhost:3000
```

| Variable | Browser-safe | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Public key — RLS is the boundary |
| `SUPABASE_SERVICE_ROLE_KEY` | ❌ server only | Bypasses RLS; used only by `lib/supabase/admin.ts`, which is guarded by the `server-only` package |
| `ZAI_API_KEY` | ❌ server only | Powers the catch parser (`app/api/ai/translate-catch`) via `glm-4.7-flash` at `https://api.z.ai/api/paas/v4/` |

`lib/supabase/client.ts` falls back to placeholder credentials when
`.env.local` is missing so the app always builds; auth forms then show a
visible "Supabase is not connected yet" banner instead of failing silently.

### 2. Database

**Fresh install:** Supabase Dashboard → **SQL Editor** → paste
`supabase/schema.sql` → **Run**. It creates the seven tables, all RLS
policies, the signup + updated_at triggers, adds
`stalls`/`catches`/`vip_lot_reservations`/`vip_notifications` to the
`supabase_realtime` publication, and seeds six stalls (`ST-01` … `ST-06`)
with opening hours, a VIP catch and a lit VIP alert, plus today's catch
board and two opening Red Crescent ledger entries. Idempotent — safe to
re-run.

**Upgrading an existing database:**
- Step-1 database → run `supabase/migration-002-step2.sql` (hours, VIP alert
  columns, AI notes, realtime).
- Step-2 database → also run `supabase/migration-003-step3.sql` (escrow
  status enum, `vip_lot_reservations`, `vip_notifications`, their RLS
  policies and realtime).

Both migrations are idempotent.

### 3. Google Sign-In

1. Supabase Dashboard → Authentication → **Providers → Google**: enable it.
2. Create OAuth credentials at <https://console.cloud.google.com/apis/credentials>:
   - **Authorized JavaScript origin**: `http://localhost:3000` (and your
     production domain).
   - **Authorized redirect URI**:
     `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`.
3. Paste the client ID + secret into the Supabase Google provider settings.

### 4. Email confirmation

By default Supabase requires email confirmation. The signup flow handles both
modes: if a session comes back the user goes straight into the hub; otherwise
a "Confirm your email" panel is shown and the link lands on
`/auth/callback`.

## Design system reference

| Token | Value | Used for |
| --- | --- | --- |
| Limestone | `#F5F1E8` | Page background |
| Paper | `#FBF9F3` | Cards, panels, inputs |
| Hairline | `#D6CFC2` | All 1px borders |
| Gulf Navy | `#0B2D39` | Ink, headers, primary buttons |
| Terracotta | `#C85A32` | VIP accents, alerts, focus rings |
| Sea-Emerald | `#1A7F5A` | Live/open indicators only |

Corners are `rounded-none` / `rounded-[2px]`. Radius, shadow and gradient
utilities are deliberately absent from the component classes.

## Roadmap

| Milestone | System | Status |
| --- | --- | --- |
| M1 | Foundation, design system, auth | ✅ shipped |
| M2 | Fish Market board + live harbor map, vendor hub, AI catch drop, poster board | ✅ shipped |
| M3 | VIP smart-routing + escrow cancellation policy, priority countdown | ✅ this build |
| M4 | Emirates Red Crescent micro-donations (/impact + live widget) | ✅ this build |
| M5 | AI multi-cuisine recipe studio (/recipes + Cook this fish) | ✅ this build |
| M6 | Live Auctions | planned |

## How the money flows (Step 3 escrow + donations)

1. Vendor fires **VIP Alert** → 30-minute priority window opens on the map,
   stall page and console; every saved VIP/restaurant contact gets a logged
   notification with a one-tap WhatsApp link.
2. Buyer reserves the VIP lot (escrow terms shown first) → catch flips to
   `reserved`, pickup deadline = now + 30 min, reference `VLR-XXXXXX`.
3. Vendor settles: **picked up** → `completed`, fisherman's payout balance
   += full total, catch sold, **+0.50 AED** auto-donated; **no-show or late
   cancel** → `no_show_penalty`, payout += 50% of the total, lot re-listed,
   **+1.00 AED** auto-donated.
4. Every donation row lands in the public ledger; `/impact` and the home
   widget stream the totals live.

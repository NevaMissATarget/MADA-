# BAHRI.AI — Al Mirfa Port Smart Community & Heritage Hub

**Tadweer Hackathon — Track 2: Community**
Next.js (App Router, TypeScript) + Tailwind CSS v4 + Supabase.

BAHRI.AI is a bilingual seafood seller directory for Al Mirfa Port. The
current demonstration focuses on finding a seller, opening the stall profile,
viewing the general market location, and contacting a vendor only after their
contact number is approved. Sample vendors and seafood listings are labelled
as demonstration data, not live market inventory.

---

## Future proposals (not operational in this demonstration)

The following capabilities are prototypes or future concepts. They are not
advertised as working services in this demonstration:

- Automatic live catch updates.
- Live morning auctions and bidding.
- VIP majlis reservations, escrow, and cancellation penalties.
- AI voice-note translation into seafood listings.
- AI-generated seafood recipes and the recipe studio.
- A community contribution programme. The old Red Crescent ledger is retained
  only as historical database data; it is not displayed as a live counter and
  no donations, payment processing or official Emirates Red Crescent
  partnership operate in this demonstration.

These proposals require separate validation, operational approvals and, where
relevant, formal agreements before they can be offered.

## Current demonstration scope

- **Seafood seller directory on the homepage**: search the seller list, select
  a stall, and open its business information.
- **Stall profile**: bilingual business name, stall/market zone, general market
  coordinates, vendor-maintained opening hours, seafood categories derived
  from published listings, and supervisor-approved contact information.
- **Contact verification**: vendors request review in Settings; the Port
  Supervisor approves or rejects the submitted number. Unapproved contact
  numbers are hidden from public visitors. A blue verified mark appears only
  after approval.
- **Operating hours confirmation**: vendors confirm the hours currently saved
  on their stall profile. Changing the hours withdraws the previous
  confirmation.
- **Photographs with permission**: vendors can upload up to five JPG, PNG or
  WebP images after confirming that they own the image or have permission to
  publish it.
- **Demonstration records**: three sample sellers and six sample seafood
  listings are labelled as sample information. Their shared market-centre
  coordinates are illustrative and are not exact stall pins. No invented
  contact numbers, real vendor identities or photographs are supplied.
- **Bilingual EN / AR experience**: the directory and verification controls
  retain the existing language and RTL support.
- **Manual seafood listings**: a vendor can add fish type, quantity and price
  through the manual listing form. Automatic catch feeds, AI voice-note
  translation and AI recipe generation are future proposals. The old `/recipes`
  page redirects to the roadmap, and its API returns HTTP 410.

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
  `vip_reservations`, `red_crescent_ledger` — legacy prototype tables, Row-Level
  Security and auth triggers. The current sample data consists of three
  clearly-labelled demonstration stalls and six illustrative seafood listings.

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
│   │                                 # core schema and 3 demo stalls / 6 listings
│   ├── migration-002-step2.sql       # legacy prototype upgrade (VIP/realtime)
│   └── migration-003-step3.sql       # upgrade path: escrow + notifications
├── types/
│   └── database.ts                   # hand-written DB types for the client
├── app/
│   ├── globals.css                   # design tokens + directory / board styles
│   ├── layout.tsx                    # fonts, metadata, pre-hydration dir script
│   ├── page.tsx                      # hero + seafood seller directory
│   ├── login/page.tsx                # sign in (Google + email/password)
│   ├── signup/page.tsx               # join (role picker + Google + email)
│   ├── vendor/page.tsx               # vendor hub (auth gate → console)
│   ├── stall/[code]/page.tsx         # public stall page — QR target
│   ├── impact/page.tsx               # redirects to future proposals
│   ├── recipes/page.tsx              # redirects to future proposals
│   ├── auth/callback/route.ts        # OAuth / email-confirm code exchange
│   └── api/
│       ├── ai/translate-catch/route.ts  # disabled: future proposal
│       ├── ai/recipes/route.ts          # disabled: future proposal
│       ├── vip/reserve/route.ts         # disabled: future proposal
│       ├── vip/alert/route.ts           # disabled: future proposal
│       └── sale/complete/route.ts       # mark a vendor-owned listing sold
├── components/
│   ├── navbar.tsx                    # nav, coords, clock, lang toggle, auth state
│   ├── footer.tsx
│   ├── clock.tsx                     # UTC+4 (GST) clock, mono
│   ├── countdown.tsx                 # retained prototype component; not in visitor flow
│   ├── language-toggle.tsx           # EN ↔ العربية
│   ├── home/home-client.tsx          # hero, map, impact widget, pillars, systems
│   ├── map/
│   │   ├── harbor-map.tsx            # SVG dock plan and seller directory
│   │   └── stall-drawer.tsx          # stall profile, categories, location and contact
│   ├── escrow/reserve-panel.tsx      # retained prototype; not in visitor flow
│   ├── impact/
│   │   ├── impact-stats.tsx          # retained prototype; not in visitor flow
│   │   └── live-counter.tsx          # retained prototype; not in visitor flow
│   ├── recipes/recipe-studio.tsx     # retained, inactive recipe prototype
│   ├── board/                        # menu board + poster + actions (Step 2)
│   ├── stall/stall-page-client.tsx   # public stall page client
│   ├── vendor/vendor-console.tsx     # vendor profile and manual seafood listings
│   └── auth/                         # AuthShell, GoogleButton, login/signup forms
└── lib/
    ├── i18n/
    │   ├── dictionary.ts             # every EN/AR string in the app
    │   └── language-context.tsx      # provider, persists to localStorage
    ├── market.ts                     # server-side snapshot fetchers
    ├── market-shared.ts              # client-safe types, species, fallback seed
    ├── escrow.ts                     # retained future-proposal prototype
    ├── redcrescent.ts                # retained legacy code; not called
    ├── impact.ts                     # retained legacy code; not called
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
| `ZAI_API_KEY` | ❌ server only | Reserved for future AI proposals; no AI generation endpoint is active in this demonstration |

`lib/supabase/client.ts` falls back to placeholder credentials when
`.env.local` is missing so the app always builds; auth forms then show a
visible "Supabase is not connected yet" banner instead of failing silently.

### 2. Database

**Fresh install:** Supabase Dashboard → **SQL Editor** → paste
`supabase/schema.sql` → **Run**. It creates the core tables, RLS
policies and three clearly-labelled DEMO stalls with six sample seafood
listings. It does not seed real vendor accounts, phone numbers, custom stall
pins or Red Crescent donations.

**Upgrading an existing database:** the existing Step-2 / Step-3 migrations
remain part of the historical prototype. They do not activate the future
proposal features in this demonstration.

The profile verification and photo workflow additionally requires
`supabase/migration-006-vendor-approval-photos.sql`. This migration is
included in the repository but is **not automatically applied** to a live
Supabase project. Review it and apply it only after explicit approval.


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
| Terracotta | `#C85A32` | Proposal labels, alerts, focus rings |
| Sea-Emerald | `#1A7F5A` | Live/open indicators only |

Corners are `rounded-none` / `rounded-[2px]`. Radius, shadow and gradient
utilities are deliberately absent from the component classes.

## Roadmap

| Area | Status |
| --- | --- |
| Seafood seller directory, stall details, general market location | Current demonstration |
| Contact verification and confirmed operating hours | Implemented in branch; requires migration 006 |
| Consented stall photographs | Implemented in branch; requires migration 006 and vendor uploads |
| Three sample sellers and six labelled seafood listings | Added to current database |
| Automatic live catch updates | Future proposal — not active |
| Live morning auctions | Future proposal — not active |
| VIP majlis reservations, escrow and penalties | Future proposal — not active |
| AI voice-note translation | Future proposal — not active |
| Automatic community contributions / Red Crescent arrangements | Future proposal — not active; no partnership is claimed |

## Community contributions

No automatic donations or cancellation-penalty contributions are made by this
demonstration. Any future contribution programme would require separate
approvals and a formal written agreement with a participating organization.

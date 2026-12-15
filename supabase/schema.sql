-- ══════════════════════════════════════════════════════════════════════════════
-- BAHRI.AI — Al Mirfa Port Smart Community & Heritage Hub
-- Complete schema: tables, Row-Level Security, triggers and seed data.
--
-- How to run: Supabase Dashboard → SQL Editor → paste this file → Run.
-- (Or `supabase db push` after placing it in supabase/migrations/.)
--
-- Security model:
--   * The anon/public key can read the public market data (stalls, available
--     catches, the Red Crescent ledger) — the app is a public community hub.
--   * Writes are limited by RLS to owners: vendors manage their own stalls
--     and catches, guests manage their own VIP reservations.
--   * The service_role key bypasses RLS and is only ever used server-side
--     (lib/supabase/admin.ts).
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Extensions ────────────────────────────────────────────────────────────────
create extension if not exists pgcrypto; -- gen_random_uuid()

-- ══════════════════════════════════════════════════════════════════════════════
-- ENUMS
-- ══════════════════════════════════════════════════════════════════════════════

-- Idempotent enum creation — safe to re-run the whole file.
do $$ begin
  create type public.user_role as enum ('buyer', 'vendor', 'admin');
exception when duplicate_object then null; end $$;
-- UI presents 'buyer' as "Buyer / Visitor" and 'vendor' as "Port Vendor".

do $$ begin
  create type public.stall_status as enum ('open', 'closed', 'auction');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.catch_status as enum ('available', 'reserved', 'sold');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.reservation_status as
    enum ('pending', 'confirmed', 'seated', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.reservation_slot as enum ('sunrise', 'noon', 'sunset');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ledger_entry_type as enum ('donation', 'distribution', 'purchase');
exception when duplicate_object then null; end $$;

-- Escrow lifecycle for VIP catch lots (Step 3):
--   reserved → completed            (picked up in time; fisherman paid in full)
--   reserved → cancelled            (cancelled inside the window; no penalty)
--   reserved → no_show_penalty      (late cancel or no-show; 50% charged)
do $$ begin
  create type public.escrow_status as enum
    ('reserved', 'completed', 'cancelled', 'no_show_penalty');
exception when duplicate_object then null; end $$;

-- ══════════════════════════════════════════════════════════════════════════════
-- HELPERS
-- ══════════════════════════════════════════════════════════════════════════════

-- Keeps updated_at honest on every row change.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ══════════════════════════════════════════════════════════════════════════════
-- PROFILES — one row per auth user, created automatically at signup
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text,
  role       public.user_role not null default 'buyer',
  phone      text,
  locale     text not null default 'en' check (locale in ('en', 'ar')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Public profile for every auth user. Roles: buyer (Buyer/Visitor), vendor (Port Vendor), admin (hub staff).';

-- Auto-create the profile when a user signs up (email/password or Google).
-- Reads full_name + role from the metadata the signup form sends in
-- `options.data` (see components/auth/signup-form.tsx).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, locale)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'buyer'),
    coalesce(new.raw_user_meta_data ->> 'locale', 'en')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may edit their own profile but must never be able to promote
-- themselves: the `role` column is not updatable via the API.
revoke update on table public.profiles from authenticated;
grant update (full_name, phone, locale, avatar_url) on table public.profiles to authenticated;

-- True when the calling user holds the given role in public.profiles.
-- (Defined after the table it reads.)
create or replace function public.has_role(target_role public.user_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = target_role
  );
$$;

-- ══════════════════════════════════════════════════════════════════════════════
-- STALLS — the six (and future) Al Mirfa fish-market stalls
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.stalls (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,           -- mono stall number, e.g. "ST-01"
  name_en          text not null,
  name_ar          text not null,
  zone             text not null,                  -- market zone, e.g. "A1"
  vendor_id        uuid references public.profiles (id) on delete set null,
  latitude         numeric(9, 6) not null,         -- around 24.1014 N
  longitude        numeric(9, 6) not null,         -- around 53.4856 E
  maps_url         text,                           -- vendor-selected public Google Maps share link
  is_demonstration boolean not null default false,
  photos           jsonb not null default '[]'::jsonb,
  photo_consent_at timestamptz,
  photo_consent_by uuid references public.profiles (id) on delete set null,
  hours_confirmed_at timestamptz,
  hours_confirmed_by uuid references public.profiles (id) on delete set null,
  contact_verification_status text not null default 'unsubmitted'
    check (contact_verification_status in ('unsubmitted', 'pending', 'approved', 'rejected')),
  contact_verification_requested_at timestamptz,
  contact_verified_at timestamptz,
  contact_review_note text,
  status           public.stall_status not null default 'open',
  quota_kg_daily   integer check (quota_kg_daily >= 0),
  phone            text,
  hours_en         text not null default '06:00–14:00 · Sat–Thu',
  hours_ar         text not null default '06:00–14:00 · السبت–الخميس',
  vip_contacts     text,                           -- private VIP buyer list (vendor hub setup)
  vip_alert_active boolean not null default false, -- terracotta radar pulse on the harbor map
  vip_alert_at     timestamptz,
  services         jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- The selected stall destination is public to buyers; only authenticated
-- stall owners may change it through the existing owner-scoped UPDATE policy.
grant select (maps_url) on public.stalls to anon, authenticated;
grant update (maps_url) on public.stalls to authenticated;

create index if not exists stalls_vendor_idx on public.stalls (vendor_id);
create index if not exists stalls_status_idx on public.stalls (status);

drop trigger if exists stalls_set_updated_at on public.stalls;
create trigger stalls_set_updated_at
  before update on public.stalls
  for each row execute function public.set_updated_at();

-- ══════════════════════════════════════════════════════════════════════════════
-- CATCHES — today's landings published by each stall
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.catches (
  id                uuid primary key default gen_random_uuid(),
  stall_id          uuid not null references public.stalls (id) on delete cascade,
  species_en        text not null,   -- "Hamour", "Kingfish (Kanaad)", "Shaari", "Safi", "Prawns"
  species_ar        text not null,   -- "هامور", "كنعد", "شعري", "صافي", "روبيان"
  quantity_kg       numeric(10, 2) not null check (quantity_kg >= 0),
  price_per_kg_aed  numeric(10, 2) not null check (price_per_kg_aed >= 0),
  grade             text not null default 'A' check (grade in ('A', 'B', 'C')),
  caught_on         date not null default current_date,
  auction_slot      text,            -- free-form note, e.g. "sunrise auction"
  photo_url         text,
  notes_en          text,            -- AI-parsed vendor note (EN)
  notes_ar          text,            -- AI-parsed vendor note (AR)
  is_vip            boolean not null default false, -- surfaced by the "VIP catch" filter
  status            public.catch_status not null default 'available',
  created_at        timestamptz not null default now()
);

create index if not exists catches_stall_idx on public.catches (stall_id);
create index if not exists catches_status_idx on public.catches (status);
create index if not exists catches_caught_on_idx on public.catches (caught_on);
create index if not exists catches_vip_idx on public.catches (is_vip) where is_vip;

-- ══════════════════════════════════════════════════════════════════════════════
-- VIP RESERVATIONS — the VIP majlis hosted at market stalls
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.vip_reservations (
  id               uuid primary key default gen_random_uuid(),
  stall_id         uuid not null references public.stalls (id) on delete cascade,
  guest_id         uuid references public.profiles (id) on delete set null,
  guest_name       text not null,
  guest_phone      text,
  reservation_date date not null,
  time_slot        public.reservation_slot not null,
  party_size       integer not null default 2 check (party_size between 1 and 20),
  status           public.reservation_status not null default 'pending',
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- One active majlis booking per stall / date / slot (historical
-- 'completed' / 'cancelled' rows are allowed to repeat).
create unique index if not exists vip_no_double_booking
  on public.vip_reservations (stall_id, reservation_date, time_slot)
  where status in ('pending', 'confirmed', 'seated');

create index if not exists vip_reservations_stall_date_idx
  on public.vip_reservations (stall_id, reservation_date);

drop trigger if exists vip_reservations_set_updated_at on public.vip_reservations;
create trigger vip_reservations_set_updated_at
  before update on public.vip_reservations
  for each row execute function public.set_updated_at();

-- ══════════════════════════════════════════════════════════════════════════════
-- RED CRESCENT LEDGER — public, auditable record of donations & distributions
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.red_crescent_ledger (
  id           uuid primary key default gen_random_uuid(),
  entry_type   public.ledger_entry_type not null,
  donor_id     uuid references public.profiles (id) on delete set null, -- null = anonymous
  beneficiary  text,             -- who received the goods (distributions)
  amount_aed   numeric(12, 2) check (amount_aed is null or amount_aed >= 0),
  weight_kg    numeric(10, 2) check (weight_kg is null or weight_kg >= 0),
  species      text,             -- e.g. "Hamour" / "هامور"
  reference    text not null unique, -- human-readable, e.g. "RC-2026-00042"
  occurred_at  timestamptz not null default now(),
  notes        text,
  created_at   timestamptz not null default now()
);

create index if not exists ledger_occurred_at_idx on public.red_crescent_ledger (occurred_at desc);

-- Entries are append-only for the API: no update/delete policy is granted to
-- anon/authenticated. Corrections go through the service-role admin client
-- (lib/supabase/admin.ts) or an admin-role policy below.

-- ══════════════════════════════════════════════════════════════════════════════
-- VIP LOT RESERVATIONS (ESCROW) — a reserved VIP catch lot with a 30-minute
-- pickup window. Late cancel or no-show charges 50% of the total price and
-- credits it to the fisherman's payout balance.
-- ══════════════════════════════════════════════════════════════════════════════

create table if not exists public.vip_lot_reservations (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null unique,     -- human-readable, e.g. "VLR-7F3A2C"
  catch_id         uuid not null references public.catches (id) on delete cascade,
  stall_id         uuid not null references public.stalls (id) on delete cascade,
  buyer_id         uuid references public.profiles (id) on delete set null,
  buyer_name       text not null,
  buyer_phone      text,
  total_price_aed  numeric(10, 2) not null check (total_price_aed >= 0),
  penalty_aed      numeric(10, 2) not null default 0 check (penalty_aed >= 0),
  pickup_deadline  timestamptz not null,     -- reserved_at + 30 minutes
  status           public.escrow_status not null default 'reserved',
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists vip_lot_catch_idx on public.vip_lot_reservations (catch_id);
create index if not exists vip_lot_stall_status_idx
  on public.vip_lot_reservations (stall_id, status);

-- PRIORITY NOTIFICATIONS — logged the moment a vendor fires a VIP alert;
-- each row is one contact from the stall's saved VIP buyer list.
create table if not exists public.vip_notifications (
  id         uuid primary key default gen_random_uuid(),
  stall_id   uuid not null references public.stalls (id) on delete cascade,
  contact    text not null,          -- phone/WhatsApp from the stall's VIP list
  channel    text not null default 'whatsapp' check (channel in ('whatsapp', 'sms', 'log')),
  message    text not null,
  created_at timestamptz not null default now()
);

create index if not exists vip_notifications_stall_idx
  on public.vip_notifications (stall_id, created_at desc);

-- ── VENDOR REVIEWS — one editable buyer review per stall ───────────────────────
create table if not exists public.vendor_reviews (
  id         uuid primary key default gen_random_uuid(),
  stall_id   uuid not null references public.stalls (id) on delete cascade,
  buyer_id   uuid not null references public.profiles (id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  comment    text not null check (char_length(btrim(comment)) between 10 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vendor_reviews_one_per_buyer_per_stall unique (stall_id, buyer_id)
);

create index if not exists vendor_reviews_stall_created_idx
  on public.vendor_reviews (stall_id, created_at desc);

drop trigger if exists vendor_reviews_set_updated_at on public.vendor_reviews;
create trigger vendor_reviews_set_updated_at
  before update on public.vendor_reviews
  for each row execute function public.set_updated_at();

drop trigger if exists vip_lot_reservations_set_updated_at on public.vip_lot_reservations;
create trigger vip_lot_reservations_set_updated_at
  before update on public.vip_lot_reservations
  for each row execute function public.set_updated_at();

-- ══════════════════════════════════════════════════════════════════════════════
-- ROW-LEVEL SECURITY
-- ══════════════════════════════════════════════════════════════════════════════

alter table public.profiles            enable row level security;
alter table public.stalls              enable row level security;
alter table public.catches             enable row level security;
alter table public.vip_reservations    enable row level security;
alter table public.red_crescent_ledger enable row level security;
alter table public.vip_lot_reservations enable row level security;
alter table public.vip_notifications    enable row level security;
alter table public.vendor_reviews       enable row level security;

-- Drop any policies from a previous run so this file can be re-run safely.
do $$ declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles','stalls','catches','vip_reservations','red_crescent_ledger','vip_lot_reservations','vip_notifications','vendor_reviews')
  loop
    execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- ── profiles ──────────────────────────────────────────────────────────────────
-- Profiles are publicly readable (vendor names appear on stall cards);
-- users can read and edit their own row (role excluded via column grants above).
create policy "profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "users can read own profile"
  on public.profiles for select
  using (id = auth.uid());

create policy "users can insert own profile"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "users can update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- ── vendor_reviews ────────────────────────────────────────────────────────────
-- Reviews are public, but only authenticated buyer accounts may create or
-- edit one review per stall. Column grants keep the review owner and stall
-- immutable after insertion.
grant select on public.vendor_reviews to anon, authenticated;
grant insert (stall_id, buyer_id, rating, comment) on public.vendor_reviews to authenticated;
grant update (rating, comment) on public.vendor_reviews to authenticated;

create policy "vendor reviews are publicly readable"
  on public.vendor_reviews for select
  to anon, authenticated
  using (true);

create policy "buyers can add vendor reviews"
  on public.vendor_reviews for insert
  to authenticated
  with check (
    buyer_id = (select auth.uid())
    and public.has_role('buyer')
  );

create policy "buyers can edit their own vendor reviews"
  on public.vendor_reviews for update
  to authenticated
  using (
    buyer_id = (select auth.uid())
    and public.has_role('buyer')
  )
  with check (
    buyer_id = (select auth.uid())
    and public.has_role('buyer')
  );

-- ── stalls ────────────────────────────────────────────────────────────────────
create policy "stalls are viewable by everyone"
  on public.stalls for select
  using (true);

create policy "vendors can create their own stalls"
  on public.stalls for insert
  with check (
    vendor_id = auth.uid()
    and public.has_role('vendor')
  );

create policy "vendors can update their own stalls"
  on public.stalls for update
  using (vendor_id = auth.uid())
  with check (vendor_id = auth.uid());

create policy "vendors can delete their own stalls"
  on public.stalls for delete
  using (vendor_id = auth.uid());

-- ── catches ───────────────────────────────────────────────────────────────────
create policy "anyone can browse available catches"
  on public.catches for select
  using (status = 'available');

create policy "vendors can view all catches of their stalls"
  on public.catches for select
  using (
    exists (
      select 1
      from public.stalls s
      where s.id = catches.stall_id
        and s.vendor_id = auth.uid()
    )
  );

create policy "vendors can publish catches for their stalls"
  on public.catches for insert
  with check (
    public.has_role('vendor')
    and exists (
      select 1
      from public.stalls s
      where s.id = catches.stall_id
        and s.vendor_id = auth.uid()
    )
  );

create policy "vendors can update catches of their stalls"
  on public.catches for update
  using (
    exists (
      select 1
      from public.stalls s
      where s.id = catches.stall_id
        and s.vendor_id = auth.uid()
    )
  );

create policy "vendors can delete catches of their stalls"
  on public.catches for delete
  using (
    exists (
      select 1
      from public.stalls s
      where s.id = catches.stall_id
        and s.vendor_id = auth.uid()
    )
  );

-- ── vip_reservations ──────────────────────────────────────────────────────────
create policy "guests can read their own reservations"
  on public.vip_reservations for select
  using (guest_id = auth.uid());

create policy "vendors can read reservations for their stalls"
  on public.vip_reservations for select
  using (
    exists (
      select 1
      from public.stalls s
      where s.id = vip_reservations.stall_id
        and s.vendor_id = auth.uid()
    )
  );

create policy "guests can reserve at any stall"
  on public.vip_reservations for insert
  with check (guest_id = auth.uid());

create policy "vendors can record walk-in reservations"
  on public.vip_reservations for insert
  with check (
    public.has_role('vendor')
    and exists (
      select 1
      from public.stalls s
      where s.id = vip_reservations.stall_id
        and s.vendor_id = auth.uid()
    )
  );

-- Guests cancel their own booking; vendors manage the status of bookings
-- at their stalls (confirm / seat / complete).
create policy "guests can update their own reservations"
  on public.vip_reservations for update
  using (guest_id = auth.uid())
  with check (guest_id = auth.uid());

create policy "vendors can update reservations at their stalls"
  on public.vip_reservations for update
  using (
    exists (
      select 1
      from public.stalls s
      where s.id = vip_reservations.stall_id
        and s.vendor_id = auth.uid()
    )
  );

create policy "guests can cancel their own reservations"
  on public.vip_reservations for delete
  using (
    guest_id = auth.uid()
    and status in ('pending', 'confirmed')
  );

-- ── red_crescent_ledger ───────────────────────────────────────────────────────
create policy "ledger is publicly readable"
  on public.red_crescent_ledger for select
  using (true);

create policy "authenticated users can record donations"
  on public.red_crescent_ledger for insert
  with check (donor_id is null or donor_id = auth.uid());

create policy "admins can correct ledger entries"
  on public.red_crescent_ledger for update
  using (public.has_role('admin'))
  with check (public.has_role('admin'));

-- ── vip_lot_reservations (Step 3 escrow) ─────────────────────────────────────
create policy "escrow reservations are viewable by parties"
  on public.vip_lot_reservations for select
  using (
    buyer_id = auth.uid()
    or exists (
      select 1 from public.stalls s
      where s.id = vip_lot_reservations.stall_id
        and s.vendor_id = auth.uid()
    )
    or public.has_role('admin')
  );

create policy "authenticated buyers can reserve vip lots"
  on public.vip_lot_reservations for insert
  with check (
    buyer_id = auth.uid()
    or (buyer_id is null and public.has_role('vendor'))
  );

create policy "stall vendors manage escrow lifecycle"
  on public.vip_lot_reservations for update
  using (
    exists (
      select 1 from public.stalls s
      where s.id = vip_lot_reservations.stall_id
        and s.vendor_id = auth.uid()
    )
    or public.has_role('admin')
  );

create policy "buyers can cancel their own escrow"
  on public.vip_lot_reservations for update
  using (
    buyer_id = auth.uid()
    and status = 'reserved'
  );

-- ── vip_notifications (Step 3 priority alert log) ────────────────────────────
create policy "vendors read their stall notifications"
  on public.vip_notifications for select
  using (
    exists (
      select 1 from public.stalls s
      where s.id = vip_notifications.stall_id
        and s.vendor_id = auth.uid()
    )
    or public.has_role('admin')
  );

create policy "vendors log their stall notifications"
  on public.vip_notifications for insert
  with check (
    exists (
      select 1 from public.stalls s
      where s.id = vip_notifications.stall_id
        and s.vendor_id = auth.uid()
    )
  );

-- ══════════════════════════════════════════════════════════════════════════════
-- SEED — clearly labelled demonstration sellers and sample seafood listings
-- These records are fictional demonstration data, not live market inventory.
-- No vendor logins, real phone numbers, custom stall pins or donations are seeded.
-- ══════════════════════════════════════════════════════════════════════════════

insert into public.stalls (
  code, name_en, name_ar, zone, vendor_id, latitude, longitude,
  status, quota_kg_daily, phone, maps_url, hours_en, hours_ar,
  is_demonstration, contact_verification_status
)
values
  ('DEMO-01', 'Sample Vendor #1', 'بائع تجريبي رقم ١', 'A1', null,
   24.101400, 53.485600, 'open', null, null, null,
   'DEMO HOURS · 06:00–14:00 (unconfirmed)',
   'ساعات تجريبية · 06:00–14:00 (غير مؤكدة)', true, 'unsubmitted'),
  ('DEMO-02', 'Sample Vendor #2', 'بائع تجريبي رقم ٢', 'B2', null,
   24.101400, 53.485600, 'open', null, null, null,
   'DEMO HOURS · 07:00–15:00 (unconfirmed)',
   'ساعات تجريبية · 07:00–15:00 (غير مؤكدة)', true, 'unsubmitted'),
  ('DEMO-03', 'Sample Vendor #3', 'بائع تجريبي رقم ٣', 'C3', null,
   24.101400, 53.485600, 'open', null, null, null,
   'DEMO HOURS · 06:30–14:30 (unconfirmed)',
   'ساعات تجريبية · 06:30–14:30 (غير مؤكدة)', true, 'unsubmitted')
on conflict (code) do nothing;

-- Sample seafood rows: 2 for sample vendor 1, 1 for sample vendor 2,
-- and 3 for sample vendor 3. Every note identifies the data as fictional.
insert into public.catches (
  stall_id, species_en, species_ar, quantity_kg, price_per_kg_aed,
  grade, auction_slot, notes_en, notes_ar, is_vip, status
)
select
  s.id, c.species_en, c.species_ar, c.quantity_kg, c.price_per_kg_aed,
  'A', null,
  'DEMONSTRATION DATA ONLY — not live market inventory.',
  'بيانات تجريبية فقط — ليست مخزونًا فعليًا في السوق.',
  false, 'available'::public.catch_status
from public.stalls s
join (values
  ('DEMO-01', 'Hamour', 'هامور', 42.00::numeric, 54.00::numeric),
  ('DEMO-01', 'Kingfish (Kanaad)', 'كنعد', 28.00::numeric, 39.00::numeric),
  ('DEMO-02', 'Prawns / Shrimp', 'روبيان', 18.00::numeric, 36.00::numeric),
  ('DEMO-03', 'Safi (Rabbitfish)', 'صافي', 31.00::numeric, 27.00::numeric),
  ('DEMO-03', 'Shaari (Emperor)', 'شعري', 24.00::numeric, 32.00::numeric),
  ('DEMO-03', 'Red Snapper (Hamra)', 'حمراء', 16.00::numeric, 46.00::numeric)
) as c (code, species_en, species_ar, quantity_kg, price_per_kg_aed)
  on c.code = s.code
where not exists (select 1 from public.catches);

-- No Red Crescent donation or distribution rows are seeded. The current
-- demonstration makes no claim of an official partnership and collects no funds.

-- Realtime catch/stall feeds, VIP notifications and reservations are future
-- proposals and are not configured as live services by this schema.

-- Automatic realtime publishing for the market and future VIP workflows is
-- intentionally not enabled in this demonstration.

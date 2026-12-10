-- ══════════════════════════════════════════════════════════════════════════════
-- MADA (مدى) — Migration 003: Step 3 (VIP escrow · auto-donations · recipes)
--
-- For databases that already ran schema.sql + migration-002. Fresh installs
-- can run supabase/schema.sql alone — it contains everything below.
-- Idempotent: safe to re-run.
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Escrow lifecycle: reserved → completed | cancelled | no_show_penalty ─────
do $$ begin
  create type public.escrow_status as enum
    ('reserved', 'completed', 'cancelled', 'no_show_penalty');
exception when duplicate_object then null; end $$;

-- ── VIP lot reservations (escrow): one reserved catch lot, 30-min pickup ─────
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

-- ── Priority notifications logged when a vendor fires a VIP alert ────────────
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

-- ── updated_at trigger for the escrow table ──────────────────────────────────
drop trigger if exists vip_lot_reservations_set_updated_at on public.vip_lot_reservations;
create trigger vip_lot_reservations_set_updated_at
  before update on public.vip_lot_reservations
  for each row execute function public.set_updated_at();

-- ── Row-Level Security ───────────────────────────────────────────────────────
alter table public.vip_lot_reservations enable row level security;
alter table public.vip_notifications    enable row level security;

drop policy if exists "escrow reservations are viewable by parties" on public.vip_lot_reservations;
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

drop policy if exists "authenticated buyers can reserve vip lots" on public.vip_lot_reservations;
create policy "authenticated buyers can reserve vip lots"
  on public.vip_lot_reservations for insert
  with check (
    buyer_id = auth.uid()
    or (buyer_id is null and public.has_role('vendor'))
  );

drop policy if exists "stall vendors manage escrow lifecycle" on public.vip_lot_reservations;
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

drop policy if exists "buyers can cancel their own escrow" on public.vip_lot_reservations;
create policy "buyers can cancel their own escrow"
  on public.vip_lot_reservations for update
  using (
    buyer_id = auth.uid()
    and status = 'reserved'
  );

drop policy if exists "vendors read their stall notifications" on public.vip_notifications;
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

drop policy if exists "vendors log their stall notifications" on public.vip_notifications;
create policy "vendors log their stall notifications"
  on public.vip_notifications for insert
  with check (
    exists (
      select 1 from public.stalls s
      where s.id = vip_notifications.stall_id
        and s.vendor_id = auth.uid()
    )
  );

-- ── Realtime: escrow reservations stream to the vendor console ───────────────
do $$
begin
  alter publication supabase_realtime add table public.vip_lot_reservations;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.vip_notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

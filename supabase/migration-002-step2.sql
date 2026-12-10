-- ══════════════════════════════════════════════════════════════════════════════
-- MADA (مدى) — Migration 002: Step 2 (Live harbor map · Vendor hub · Menu board)
--
-- For databases that already ran schema.sql (Step 1). Fresh installs can run
-- supabase/schema.sql alone — it already contains everything below.
-- Idempotent: safe to re-run.
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Stalls: opening hours, private VIP buyer contacts, VIP alert radar ───────
alter table public.stalls add column if not exists hours_en text not null default '06:00–14:00 · Sat–Thu';
alter table public.stalls add column if not exists hours_ar  text not null default '06:00–14:00 · السبت–الخميس';
alter table public.stalls add column if not exists vip_contacts text;
alter table public.stalls add column if not exists vip_alert_active boolean not null default false;
alter table public.stalls add column if not exists vip_alert_at timestamptz;

-- ── Catches: bilingual AI-parsed notes + VIP catch flag ──────────────────────
alter table public.catches add column if not exists notes_en text;
alter table public.catches add column if not exists notes_ar text;
alter table public.catches add column if not exists is_vip boolean not null default false;

create index if not exists catches_vip_idx on public.catches (is_vip) where is_vip;

-- ── Backfill the six seeded stalls (no-op on fresh installs) ─────────────────
update public.stalls set
  hours_en = v.hours_en,
  hours_ar = v.hours_ar,
  vip_alert_active = v.vip_alert_active
from (values
  ('ST-01', '06:00–14:00 · Sat–Thu', '06:00–14:00 · السبت–الخميس', false),
  ('ST-02', '05:30–13:00 · Daily',   '05:30–13:00 · يوميًا',        true),  -- seeded so the VIP radar is visible immediately
  ('ST-03', '06:00–15:00 · Sat–Thu', '06:00–15:00 · السبت–الخميس', false),
  ('ST-04', '05:00–09:00 · Sunrise auction', '05:00–09:00 · مزاد الفجر', false),
  ('ST-05', '07:00–14:00 · Sat–Thu', '07:00–14:00 · السبت–الخميس', false),
  ('ST-06', 'Reopens with prawn season', 'يُفتتح مع موسم الروبيان', false)
) as v (code, hours_en, hours_ar, vip_alert_active)
where stalls.code = v.code;

-- Flag the reef hamour at Hamour House as the seeded VIP catch.
update public.catches set is_vip = true
where species_en like 'Hamour (reef%'
  and exists (select 1 from public.stalls s where s.id = catches.stall_id and s.code = 'ST-03');

-- ── Realtime: stream stall/catch changes to the harbor map ───────────────────
do $$
begin
  alter publication supabase_realtime add table public.stalls;
exception
  when duplicate_object then null;  -- already streaming
  when undefined_object then null;  -- no supabase_realtime publication (local postgres)
end $$;

do $$
begin
  alter publication supabase_realtime add table public.catches;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

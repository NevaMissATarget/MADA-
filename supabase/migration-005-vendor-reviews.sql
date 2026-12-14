-- BAHRI.AI — Vendor reviews (one editable review per buyer per stall)
-- Apply once in Supabase SQL Editor after reviewing this migration.
-- This file is safe to re-run.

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

alter table public.vendor_reviews enable row level security;

grant select on public.vendor_reviews to anon, authenticated;
grant insert (stall_id, buyer_id, rating, comment) on public.vendor_reviews to authenticated;
grant update (rating, comment) on public.vendor_reviews to authenticated;

drop policy if exists "vendor reviews are publicly readable" on public.vendor_reviews;
create policy "vendor reviews are publicly readable"
  on public.vendor_reviews for select
  to anon, authenticated
  using (true);

drop policy if exists "buyers can add vendor reviews" on public.vendor_reviews;
create policy "buyers can add vendor reviews"
  on public.vendor_reviews for insert
  to authenticated
  with check (
    buyer_id = (select auth.uid())
    and public.has_role('buyer')
  );

drop policy if exists "buyers can edit their own vendor reviews" on public.vendor_reviews;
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

drop trigger if exists vendor_reviews_set_updated_at on public.vendor_reviews;
create trigger vendor_reviews_set_updated_at
  before update on public.vendor_reviews
  for each row execute function public.set_updated_at();

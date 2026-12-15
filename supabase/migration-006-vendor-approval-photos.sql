-- BAHRI.AI — vendor profile verification and consented stall photos.
-- Apply this migration before enabling the new Settings / supervisor controls.

alter table public.stalls
  add column if not exists is_demonstration boolean not null default false,
  add column if not exists photos jsonb not null default '[]'::jsonb,
  add column if not exists photo_consent_at timestamptz,
  add column if not exists photo_consent_by uuid references public.profiles (id) on delete set null,
  add column if not exists hours_confirmed_at timestamptz,
  add column if not exists hours_confirmed_by uuid references public.profiles (id) on delete set null,
  add column if not exists contact_verification_status text not null default 'unsubmitted',
  add column if not exists contact_verification_requested_at timestamptz,
  add column if not exists contact_verified_at timestamptz,
  add column if not exists contact_review_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stalls_contact_verification_status_check'
      and conrelid = 'public.stalls'::regclass
  ) then
    alter table public.stalls
      add constraint stalls_contact_verification_status_check
      check (contact_verification_status in ('unsubmitted', 'pending', 'approved', 'rejected'));
  end if;
end $$;

create index if not exists stalls_contact_verification_pending_idx
  on public.stalls (contact_verification_status, contact_verification_requested_at desc)
  where contact_verification_status = 'pending';

-- Mark the seeded sample records as demonstration data as well as using
-- DEMO-* codes, so the public UI can label them independently of live vendors.
update public.stalls
set is_demonstration = true
where code like 'DEMO-%';

-- Only public, non-sensitive profile fields are readable from the market.
grant select (
  is_demonstration,
  photos,
  hours_confirmed_at,
  contact_verification_status,
  contact_verified_at
) on public.stalls to anon, authenticated;

-- Public images can be viewed by market visitors. Uploads and metadata updates
-- go through authenticated, ownership-checked server routes using the
-- server-only service client; the service-role key is never sent to browsers.
insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'stall-photos',
  'stall-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

comment on column public.stalls.photos is
  'Public stall photo metadata. Uploads are accepted only after a vendor confirms they own or have permission to publish each image.';
comment on column public.stalls.contact_verification_status is
  'Supervisor review state for the vendor public contact number: unsubmitted, pending, approved, or rejected.';
comment on column public.stalls.hours_confirmed_at is
  'Timestamp when the authenticated stall vendor last confirmed the displayed opening hours.';

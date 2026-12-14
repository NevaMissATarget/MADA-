-- Save a vendor-selected Google Maps link for each stall.
-- The link is public market information. Vendors may update only their own
-- stall row through the existing stalls RLS policy.

alter table public.stalls
  add column if not exists maps_url text;

comment on column public.stalls.maps_url is
  'Vendor-selected Google Maps share URL, visible to public buyers.';

grant select (maps_url) on public.stalls to anon, authenticated;
grant update (maps_url) on public.stalls to authenticated;

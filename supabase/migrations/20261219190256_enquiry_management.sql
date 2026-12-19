-- BAHRI.AI enquiry management
-- Buyers must be signed in. Vendors can only access enquiries addressed to stalls they own.
-- No contact details are copied into enquiries; communication stays in the authenticated app.

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  reference_number bigint generated always as identity unique,
  buyer_id uuid not null references public.profiles(id) on delete restrict,
  vendor_id uuid not null references public.profiles(id) on delete restrict,
  stall_id uuid not null references public.stalls(id) on delete restrict,
  catch_id uuid references public.catches(id) on delete set null,
  listing_snapshot jsonb not null default '{}'::jsonb,
  initial_message text not null
    check (char_length(btrim(initial_message)) between 10 and 2000),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'responded', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists enquiries_buyer_created_idx
  on public.enquiries (buyer_id, created_at desc);
create index if not exists enquiries_vendor_created_idx
  on public.enquiries (vendor_id, created_at desc);
create index if not exists enquiries_stall_created_idx
  on public.enquiries (stall_id, created_at desc);

create table if not exists public.enquiry_messages (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  author_role text not null check (author_role in ('buyer', 'vendor')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists enquiry_messages_thread_idx
  on public.enquiry_messages (enquiry_id, created_at asc);

create or replace function public.set_enquiry_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists enquiries_set_updated_at on public.enquiries;
create trigger enquiries_set_updated_at
  before update on public.enquiries
  for each row execute function public.set_enquiry_updated_at();

-- The first buyer message is inserted in the same database transaction as the enquiry.
create or replace function public.add_initial_enquiry_message()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  insert into public.enquiry_messages (enquiry_id, author_id, author_role, body)
  values (new.id, new.buyer_id, 'buyer', new.initial_message);
  return new;
end;
$$;

drop trigger if exists enquiries_create_initial_message on public.enquiries;
create trigger enquiries_create_initial_message
  after insert on public.enquiries
  for each row execute function public.add_initial_enquiry_message();

-- Insert a conversation message and transition the enquiry status atomically.
-- The API calls this through the server-only service role after checking the
-- signed-in session; this function repeats participant/role checks as defense
-- in depth and locks the enquiry row to avoid reply/close races.
create or replace function public.create_enquiry_message(
  p_enquiry_id uuid,
  p_author_id uuid,
  p_author_role text,
  p_body text
)
returns public.enquiry_messages
language plpgsql
set search_path = public
as $$
declare
  v_enquiry public.enquiries%rowtype;
  v_message public.enquiry_messages%rowtype;
begin
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(btrim(p_body)) > 2000 then
    raise exception 'invalid_message' using errcode = '22023';
  end if;

  select * into v_enquiry
  from public.enquiries
  where id = p_enquiry_id
  for update;

  if not found then
    raise exception 'enquiry_not_found' using errcode = 'P0002';
  end if;
  if v_enquiry.status = 'closed' then
    raise exception 'enquiry_closed' using errcode = '55000';
  end if;

  if p_author_role = 'buyer' then
    if v_enquiry.buyer_id <> p_author_id
      or not exists (
        select 1 from public.profiles
        where id = p_author_id and role = 'buyer'
      ) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  elsif p_author_role = 'vendor' then
    if v_enquiry.vendor_id <> p_author_id
      or not exists (
        select 1 from public.profiles
        where id = p_author_id and role = 'vendor'
      ) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  else
    raise exception 'invalid_author_role' using errcode = '22023';
  end if;

  insert into public.enquiry_messages (enquiry_id, author_id, author_role, body)
  values (p_enquiry_id, p_author_id, p_author_role, btrim(p_body))
  returning * into v_message;

  if p_author_role = 'vendor' then
    update public.enquiries set status = 'responded' where id = p_enquiry_id;
  elsif v_enquiry.status = 'responded' then
    update public.enquiries set status = 'in_progress' where id = p_enquiry_id;
  end if;

  return v_message;
end;
$$;

revoke all on function public.create_enquiry_message(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_enquiry_message(uuid, uuid, text, text) to service_role;

alter table public.enquiries enable row level security;
alter table public.enquiry_messages enable row level security;

-- Remove broad default grants on newly-created public tables, then grant only the
-- operations required by signed-in app users. Anonymous users receive no access.
revoke all on table public.enquiries from anon, authenticated;
revoke all on table public.enquiry_messages from anon, authenticated;
grant select on table public.enquiries to authenticated;
grant insert (buyer_id, vendor_id, stall_id, catch_id, listing_snapshot, initial_message)
  on table public.enquiries to authenticated;
grant update (status) on table public.enquiries to authenticated;
grant select on table public.enquiry_messages to authenticated;
grant insert (enquiry_id, author_id, author_role, body)
  on table public.enquiry_messages to authenticated;
grant usage, select on sequence public.enquiries_reference_number_seq to authenticated;

-- An enquiry is visible only to its buyer and the vendor assigned to its stall.
drop policy if exists "enquiry participants can read enquiries" on public.enquiries;
create policy "enquiry participants can read enquiries"
  on public.enquiries for select
  to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = vendor_id
  );

-- A buyer may create an enquiry only for an open, claimed, non-demonstration stall
-- and a currently available catch belonging to that same stall.
drop policy if exists "buyers create enquiries for available vendor catches" on public.enquiries;
create policy "buyers create enquiries for available vendor catches"
  on public.enquiries for insert
  to authenticated
  with check (
    buyer_id = (select auth.uid())
    and public.has_role('buyer')
    and exists (
      select 1
      from public.stalls s
      join public.profiles v on v.id = s.vendor_id
      where s.id = enquiries.stall_id
        and s.vendor_id = enquiries.vendor_id
        and s.vendor_id is not null
        and v.role = 'vendor'
        and s.status = 'open'
        and coalesce(s.is_demonstration, false) = false
    )
    and exists (
      select 1
      from public.catches c
      where c.id = enquiries.catch_id
        and c.stall_id = enquiries.stall_id
        and c.status = 'available'
        and c.quantity_kg > 0
    )
  );

-- Vendors can move their own active enquiries to in-progress or closed.
drop policy if exists "vendors update their own enquiry status" on public.enquiries;
create policy "vendors update their own enquiry status"
  on public.enquiries for update
  to authenticated
  using (
    vendor_id = (select auth.uid())
    and status <> 'closed'
    and public.has_role('vendor')
  )
  with check (
    vendor_id = (select auth.uid())
    and status in ('in_progress', 'responded', 'closed')
    and public.has_role('vendor')
  );

-- Buyers may close their own enquiry, but cannot change its recipient or other fields.
drop policy if exists "buyers close their own enquiries" on public.enquiries;
create policy "buyers close their own enquiries"
  on public.enquiries for update
  to authenticated
  using (
    buyer_id = (select auth.uid())
    and status <> 'closed'
    and public.has_role('buyer')
  )
  with check (
    buyer_id = (select auth.uid())
    and status = 'closed'
    and public.has_role('buyer')
  );

drop policy if exists "enquiry participants read their messages" on public.enquiry_messages;
create policy "enquiry participants read their messages"
  on public.enquiry_messages for select
  to authenticated
  using (
    exists (
      select 1
      from public.enquiries e
      where e.id = enquiry_messages.enquiry_id
        and (
          e.buyer_id = (select auth.uid())
          or e.vendor_id = (select auth.uid())
        )
    )
  );

-- A message author must match their real profile role and be a participant in
-- the parent enquiry. Closed enquiries are read-only.
drop policy if exists "buyers and vendors reply to their own enquiries" on public.enquiry_messages;
create policy "buyers and vendors reply to their own enquiries"
  on public.enquiry_messages for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.enquiries e
      where e.id = enquiry_messages.enquiry_id
        and e.status <> 'closed'
        and (
          (
            enquiry_messages.author_role = 'buyer'
            and e.buyer_id = (select auth.uid())
            and public.has_role('buyer')
          )
          or
          (
            enquiry_messages.author_role = 'vendor'
            and e.vendor_id = (select auth.uid())
            and public.has_role('vendor')
          )
        )
    )
  );

comment on table public.enquiries is
  'Private buyer-to-vendor enquiry threads. Access is limited to the buyer and the vendor assigned to the stall.';
comment on column public.enquiries.reference_number is
  'Monotonic identity used to format public-facing references as ENQ-YYYY-000001.';
comment on table public.enquiry_messages is
  'Append-only messages belonging to a private enquiry thread.';

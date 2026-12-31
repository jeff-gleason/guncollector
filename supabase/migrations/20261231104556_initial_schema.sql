-- Collections, guns, photos and value history.
-- Every row belongs to the signed-in user who owns the collection.

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  belongs_to text check (char_length(belongs_to) <= 120),
  notes text check (char_length(notes) <= 10000),
  created_at timestamptz not null default now()
);
create index collections_owner_id_idx on public.collections (owner_id);

create table public.guns (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  make text not null check (char_length(btrim(make)) between 1 and 120),
  model text not null check (char_length(btrim(model)) between 1 and 160),
  serial_number text check (char_length(serial_number) <= 120),
  gun_type text check (gun_type in ('Handgun', 'Rifle', 'Shotgun', 'Muzzleloader', 'Other')),
  caliber text check (char_length(caliber) <= 80),
  condition text check (condition in ('New', 'Excellent', 'Very good', 'Good', 'Fair', 'Poor')),
  year_made smallint check (year_made between 1500 and 2200),
  barrel_length text check (char_length(barrel_length) <= 40),
  finish text check (char_length(finish) <= 120),
  acquired_on date,
  acquired_from text check (char_length(acquired_from) <= 160),
  purchase_price numeric(12, 2) check (purchase_price >= 0),
  storage_location text check (char_length(storage_location) <= 160),
  notes text check (char_length(notes) <= 10000),
  track_value boolean not null default true,
  last_scanned_at timestamptz,
  last_scan_status text check (last_scan_status in ('running', 'ok', 'no_estimate', 'error')),
  last_scan_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index guns_collection_id_idx on public.guns (collection_id);
create index guns_last_scanned_at_idx on public.guns (last_scanned_at nulls first) where track_value;

create table public.gun_photos (
  id uuid primary key default gen_random_uuid(),
  gun_id uuid not null references public.guns (id) on delete cascade,
  path text not null unique,
  thumb_path text not null unique,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);
create index gun_photos_gun_id_idx on public.gun_photos (gun_id);
create unique index gun_photos_one_cover_idx on public.gun_photos (gun_id) where is_cover;

-- Append-only history: entries can be added or removed, never rewritten.
create table public.gun_valuations (
  id uuid primary key default gen_random_uuid(),
  gun_id uuid not null references public.guns (id) on delete cascade,
  source text not null check (char_length(source) between 1 and 60),
  source_label text check (char_length(source_label) <= 160),
  basis text not null check (basis in ('manual', 'sold', 'asking')),
  low numeric(12, 2) check (low >= 0),
  mid numeric(12, 2) not null check (mid >= 0),
  high numeric(12, 2) check (high >= 0),
  condition text,
  sample_size integer check (sample_size >= 0),
  source_urls text[] not null default '{}',
  note text check (char_length(note) <= 2000),
  observed_on date not null default current_date,
  created_at timestamptz not null default now(),
  check (low is null or low <= mid),
  check (high is null or high >= mid)
);
create index gun_valuations_gun_date_idx
  on public.gun_valuations (gun_id, observed_on desc, created_at desc);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger guns_touch_updated_at before update on public.guns
  for each row execute function public.touch_updated_at();

-- Row level security ---------------------------------------------------------

alter table public.collections enable row level security;
alter table public.guns enable row level security;
alter table public.gun_photos enable row level security;
alter table public.gun_valuations enable row level security;

create policy "Owners manage their collections" on public.collections
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners manage guns in their collections" on public.guns
  for all to authenticated
  using (collection_id in (select id from public.collections where owner_id = (select auth.uid())))
  with check (collection_id in (select id from public.collections where owner_id = (select auth.uid())));

-- Reading public.guns here applies its own policy, so only owned guns match.
create policy "Owners manage photos of their guns" on public.gun_photos
  for all to authenticated
  using (gun_id in (select id from public.guns))
  with check (
    gun_id in (select id from public.guns)
    and path like (select auth.uid())::text || '/' || gun_id::text || '/%'
    and thumb_path like (select auth.uid())::text || '/' || gun_id::text || '/%'
  );

create policy "Owners read values of their guns" on public.gun_valuations
  for select to authenticated using (gun_id in (select id from public.guns));
create policy "Owners add values to their guns" on public.gun_valuations
  for insert to authenticated with check (gun_id in (select id from public.guns));
create policy "Owners remove values from their guns" on public.gun_valuations
  for delete to authenticated using (gun_id in (select id from public.guns));

revoke all on public.collections, public.guns, public.gun_photos, public.gun_valuations
  from anon, authenticated;
grant select, insert, update, delete on public.collections, public.guns, public.gun_photos
  to authenticated;
grant select, insert, delete on public.gun_valuations to authenticated;
grant all on public.collections, public.guns, public.gun_photos, public.gun_valuations
  to service_role;

-- Values ---------------------------------------------------------------------

-- The newest entry for each gun, whichever source it came from.
create view public.gun_current_values with (security_invoker = true) as
  select distinct on (gun_id) gun_id, low, mid, high, basis, source, source_label, observed_on
  from public.gun_valuations
  order by gun_id, observed_on desc, created_at desc;

-- Total value on each date something was valued, carrying each gun's latest
-- known value forward. Pass null for every collection the caller owns.
create function public.collection_value_history(p_collection_id uuid default null)
returns table (observed_on date, total numeric, guns_valued bigint)
language sql stable security invoker set search_path = '' as $$
  with entries as (
    select v.gun_id, v.mid, v.observed_on, v.created_at
    from public.gun_valuations v
    join public.guns g on g.id = v.gun_id
    where p_collection_id is null or g.collection_id = p_collection_id
  ),
  days as (select distinct e.observed_on from entries e)
  select d.observed_on, sum(latest.mid), count(*)
  from days d
  cross join lateral (
    select distinct on (e.gun_id) e.mid
    from entries e
    where e.observed_on <= d.observed_on
    order by e.gun_id, e.observed_on desc, e.created_at desc
  ) latest
  group by d.observed_on
  order by d.observed_on;
$$;

revoke all on public.gun_current_values from anon, authenticated;
grant select on public.gun_current_values to authenticated, service_role;
revoke execute on function public.collection_value_history(uuid) from public, anon;
grant execute on function public.collection_value_history(uuid) to authenticated, service_role;

-- Photos ---------------------------------------------------------------------
-- Private bucket. Files live at <user id>/<gun id>/<file>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gun-photos', 'gun-photos', false, 10485760, array['image/jpeg']);

create policy "Owners read their photo files" on storage.objects
  for select to authenticated
  using (bucket_id = 'gun-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners upload their photo files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gun-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Owners delete their photo files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'gun-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Sign-up allowlist ----------------------------------------------------------
-- The app's address is public, so only listed emails can create an account.
-- Add one with: insert into private.allowed_emails values ('name@example.com');

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.allowed_emails (
  email text primary key check (email = lower(btrim(email)))
);
alter table private.allowed_emails enable row level security;

create function private.enforce_signup_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null
    or not exists (select 1 from private.allowed_emails a where a.email = lower(new.email)) then
    raise exception 'This email is not allowed to create an account';
  end if;
  return new;
end;
$$;
revoke execute on function private.enforce_signup_allowlist() from public, anon, authenticated;

create trigger enforce_signup_allowlist before insert or update of email on auth.users
  for each row execute function private.enforce_signup_allowlist();

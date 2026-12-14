-- Relationship Status — Supabase schema
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run.
-- Before running, put your two e-mails into the INSERT at the bottom.

-- 1. Who is allowed in (exactly the two of you)
create table if not exists public.couple_members (
  email text primary key check (email = lower(email)),
  slot  smallint not null unique check (slot in (1, 2))   -- 1 = left column, 2 = right column
);
alter table public.couple_members enable row level security;
-- no policies: nobody can read or change this list from the app

create or replace function public.is_couple_member()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.couple_members
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.my_slot()
returns smallint
language sql stable security definer set search_path = public
as $$
  select slot from public.couple_members
  where email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

revoke all on function public.is_couple_member() from public, anon;
revoke all on function public.my_slot() from public, anon;
grant execute on function public.is_couple_member() to authenticated;
grant execute on function public.my_slot() to authenticated;

-- 2. One row per person
create table if not exists public.relationship_users (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  avatar_url   text,           -- storage path: avatars/<user id>/avatar.jpg
  slot         smallint unique check (slot in (1, 2)),   -- set from couple_members on insert
  status       smallint not null default 1 check (status between 1 and 4),
  updated_at   timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;

drop trigger if exists relationship_users_touch on public.relationship_users;
create trigger relationship_users_touch
  before update on public.relationship_users
  for each row execute function public.touch_updated_at();

create or replace function public.assign_slot()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select slot into new.slot from public.couple_members
  where email = lower(coalesce(auth.jwt() ->> 'email', ''));
  return new;
end; $$;

drop trigger if exists relationship_users_slot on public.relationship_users;
create trigger relationship_users_slot
  before insert on public.relationship_users
  for each row execute function public.assign_slot();

alter table public.relationship_users enable row level security;

-- Newer projects do not auto-grant table access; RLS below still limits rows
grant usage on schema public to authenticated;
grant select, insert, update on public.relationship_users to authenticated;

drop policy if exists "members read both" on public.relationship_users;
create policy "members read both" on public.relationship_users
  for select to authenticated
  using (public.is_couple_member());

drop policy if exists "member creates own row" on public.relationship_users;
create policy "member creates own row" on public.relationship_users
  for insert to authenticated
  with check (id = auth.uid() and public.is_couple_member());

drop policy if exists "member updates own row" on public.relationship_users;
create policy "member updates own row" on public.relationship_users
  for update to authenticated
  using (id = auth.uid() and public.is_couple_member())
  with check (id = auth.uid() and slot is not distinct from public.my_slot());

-- no delete policy: rows are never deleted from the app

-- 3. Realtime
do $$ begin
  alter publication supabase_realtime add table public.relationship_users;
exception when duplicate_object then null; end $$;

-- 4. Avatars: private bucket, each person writes only into their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "members read avatars" on storage.objects;
create policy "members read avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and public.is_couple_member());

drop policy if exists "member uploads own avatar" on storage.objects;
create policy "member uploads own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and public.is_couple_member());

drop policy if exists "member replaces own avatar" on storage.objects;
create policy "member replaces own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "member deletes own avatar" on storage.objects;
create policy "member deletes own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 5. The two of you (lower-case e-mails): slot 1 = left column, slot 2 = right column.
-- insert into public.couple_members (email, slot) values
--   ('left@example.com', 1),
--   ('right@example.com', 2)
-- on conflict do nothing;

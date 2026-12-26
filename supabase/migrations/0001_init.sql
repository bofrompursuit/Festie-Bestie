-- Festie Bestie v0.2 schema. Run in Supabase SQL editor (or `supabase db push`).
-- Requires: Authentication > Providers > Anonymous sign-ins ENABLED.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Festie' check (char_length(display_name) between 1 and 40),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.artists (
  id text primary key default gen_random_uuid()::text,
  name text not null check (char_length(name) between 1 and 120),
  genre text not null default '',
  image text not null default '',
  stage text,
  start_time text check (start_time ~ '^\d{2}:\d{2}$'),
  end_time text check (end_time ~ '^\d{2}:\d{2}$'),
  created_by uuid references auth.users on delete cascade, -- null = official lineup
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references auth.users on delete cascade,
  artist_id text not null references public.artists on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_id)
);

create table if not exists public.squads (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  name text not null default 'My Squad' check (char_length(name) between 1 and 60),
  meetup_lat double precision,
  meetup_lng double precision,
  meetup_set_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.squad_members (
  squad_id uuid not null references public.squads on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (squad_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 40),
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists messages_squad_created on public.messages (squad_id, created_at desc);

-- Membership helper (security definer avoids RLS recursion)
create or replace function public.is_squad_member(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from squad_members where squad_id = sid and user_id = auth.uid());
$$;

-- Create / join by code
create or replace function public.create_squad(squad_name text) returns public.squads
language plpgsql security definer set search_path = public as $$
declare s squads;
begin
  insert into squads (name, created_by) values (coalesce(nullif(trim(squad_name), ''), 'My Squad'), auth.uid()) returning * into s;
  insert into squad_members (squad_id, user_id) values (s.id, auth.uid());
  return s;
end $$;

create or replace function public.join_squad(squad_code text) returns public.squads
language plpgsql security definer set search_path = public as $$
declare s squads;
begin
  select * into s from squads where code = upper(trim(squad_code));
  if s.id is null then raise exception 'Squad not found'; end if;
  insert into squad_members (squad_id, user_id) values (s.id, auth.uid()) on conflict do nothing;
  return s;
end $$;

revoke all on function public.create_squad(text), public.join_squad(text) from anon;
grant execute on function public.create_squad(text), public.join_squad(text), public.is_squad_member(uuid) to authenticated;

-- RLS
alter table public.profiles enable row level security;
alter table public.artists enable row level security;
alter table public.favorites enable row level security;
alter table public.squads enable row level security;
alter table public.squad_members enable row level security;
alter table public.messages enable row level security;

create policy "profiles readable by signed-in" on public.profiles for select to authenticated using (true);
create policy "own profile upsert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid());

create policy "official or own artists" on public.artists for select using (created_by is null or created_by = auth.uid());
create policy "insert own artists" on public.artists for insert to authenticated with check (created_by = auth.uid());
create policy "delete own artists" on public.artists for delete to authenticated using (created_by = auth.uid());

create policy "own favorites" on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members read squad" on public.squads for select to authenticated using (public.is_squad_member(id));
create policy "members update squad" on public.squads for update to authenticated using (public.is_squad_member(id));

create policy "members read membership" on public.squad_members for select to authenticated using (public.is_squad_member(squad_id));
create policy "leave squad" on public.squad_members for delete to authenticated using (user_id = auth.uid());

create policy "members read messages" on public.messages for select to authenticated using (public.is_squad_member(squad_id));
create policy "members send messages" on public.messages for insert to authenticated with check (user_id = auth.uid() and public.is_squad_member(squad_id));

-- Realtime: chat + meetup via postgres_changes; live locations via private presence channels "squad:<id>"
alter publication supabase_realtime add table public.messages, public.squads;

create policy "members use squad channel (read)" on realtime.messages for select to authenticated
  using (realtime.topic() like 'squad:%' and public.is_squad_member(split_part(realtime.topic(), ':', 2)::uuid));
create policy "members use squad channel (write)" on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'squad:%' and public.is_squad_member(split_part(realtime.topic(), ':', 2)::uuid));

-- Official lineup seed (ids match the app's demo seed so local favorites carry over)
insert into public.artists (id, name, genre, image, stage, start_time, end_time) values
  ('a1','The Strokes','Indie Rock','https://images.unsplash.com/photo-1598387993441-a364f854c3e1?auto=format&fit=crop&w=600&q=70','Main Stage','20:00','21:30'),
  ('a2','SZA','R&B','https://images.unsplash.com/photo-1493225255756-d9584f8606e9?auto=format&fit=crop&w=600&q=70','Main Stage','21:00','22:30'),
  ('a3','Kendrick Lamar','Hip Hop','https://images.unsplash.com/photo-1621360841013-c768371e93cf?auto=format&fit=crop&w=600&q=70','Main Stage','18:00','19:00'),
  ('a4','Tame Impala','Psychedelic','https://images.unsplash.com/photo-1514525253440-b39345208668?auto=format&fit=crop&w=600&q=70','Bacardi Stage','19:30','21:00'),
  ('a5','Lizzo','Pop','https://images.unsplash.com/photo-1516280440614-6697288d5d38?auto=format&fit=crop&w=600&q=70','Bacardi Stage','16:00','17:30')
on conflict (id) do nothing;

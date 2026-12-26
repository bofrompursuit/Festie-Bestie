-- v0.5: membership tier (VIP themes) + social feed

alter table public.profiles add column if not exists tier text not null default 'free'
  check (tier in ('free', 'vip', 'mod', 'official', 'artist'));

-- Users may edit their own profile but never their tier (set it from the dashboard / service role / payment webhook).
create or replace function public.protect_profile_tier() returns trigger
language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.tier := case when tg_op = 'INSERT' then 'free' else old.tier end;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile_tier on public.profiles;
create trigger protect_profile_tier before insert or update on public.profiles
  for each row execute function public.protect_profile_tier();

-- Everyone feed: what the festival world is saving (anonymous, official lineup only)
create or replace function public.feed_everyone(max_rows int default 30)
returns table (artist_id text, artist_name text, genre text, saves bigint, last_saved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select a.id, a.name, a.genre, count(*) as saves, max(f.created_at)
  from favorites f join artists a on a.id = f.artist_id
  where a.created_by is null and f.created_at > now() - interval '7 days'
  group by a.id, a.name, a.genre
  order by max(f.created_at) desc
  limit least(max_rows, 100);
$$;

-- Friends feed: saves by people who share a group with me
create or replace function public.feed_friends(max_rows int default 50)
returns table (user_id uuid, display_name text, artist_id text, artist_name text, genre text, saved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select f.user_id, coalesce(p.display_name, 'Festie'), a.id, a.name, a.genre, f.created_at
  from favorites f
  join artists a on a.id = f.artist_id and a.created_by is null
  left join profiles p on p.id = f.user_id
  where f.user_id <> auth.uid()
    and exists (
      select 1 from squad_members me join squad_members them on them.squad_id = me.squad_id
      where me.user_id = auth.uid() and them.user_id = f.user_id
    )
  order by f.created_at desc
  limit least(max_rows, 100);
$$;

revoke all on function public.feed_everyone(int), public.feed_friends(int) from anon;
grant execute on function public.feed_everyone(int), public.feed_friends(int) to authenticated;

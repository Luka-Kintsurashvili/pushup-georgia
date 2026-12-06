-- Real 1v1 matchmaking between players from DIFFERENT regions.
--
-- Flow: a player calls find_match() every ~2s while searching. It either
-- joins the oldest live waiting match from another region, or keeps the
-- player's own waiting row fresh. When two players pair up, the match gets a
-- shared start time a few seconds ahead so both phones count down together.
-- During the 30s battle each client reports its own rep count
-- (report_match_reps), which the server caps by elapsed time. finish_match()
-- records the final score and saves it to the region leaderboard.
-- Clients read the row via get_match() (and realtime) to see the opponent.

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'waiting'
    check (status in ('waiting', 'matched', 'finished', 'cancelled')),
  a_user uuid not null references public.profiles (id) on delete cascade,
  a_region text not null,
  a_name text not null,
  b_user uuid references public.profiles (id) on delete cascade,
  b_region text,
  b_name text,
  a_reps int not null default 0,
  b_reps int not null default 0,
  a_done boolean not null default false,
  b_done boolean not null default false,
  starts_at timestamptz,
  last_seen timestamptz not null default now(),
  winner uuid,
  created_at timestamptz not null default now()
);

create index matches_waiting_idx on public.matches (created_at) where status = 'waiting';
create index matches_a_user_idx on public.matches (a_user, created_at desc);
create index matches_b_user_idx on public.matches (b_user, created_at desc);

alter table public.matches enable row level security;

-- Players can see their own matches (needed for realtime updates). All writes go through the functions below.
create policy "Players can read their own matches" on public.matches
  for select using (auth.uid() = a_user or auth.uid() = b_user);

alter publication supabase_realtime add table public.matches;

-- Battle length and timing constants live here so the server is the source of truth.
create or replace function public.match_json(m public.matches, uid uuid)
returns jsonb
language sql
stable
set search_path = public
as $$
  select to_jsonb(m) || jsonb_build_object(
    'server_now', now(),
    'side', case when m.a_user = uid then 'a' else 'b' end,
    'duration_s', 30
  );
$$;

-- Most reps a player could plausibly have this far into the battle.
create or replace function public.match_rep_cap(m public.matches)
returns int
language sql
stable
set search_path = public
as $$
  select least(300, greatest(0,
    floor(least(30, extract(epoch from (now() - m.starts_at))) * 1.5)::int + 1
  ));
$$;

-- Close a match: pick the winner (null = tie).
create or replace function public.match_finalize(p_id uuid)
returns public.matches
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.matches;
begin
  update public.matches
  set status = 'finished',
      winner = case
        when a_reps > b_reps then a_user
        when b_reps > a_reps then b_user
        else null
      end
  where id = p_id and status = 'matched'
  returning * into m;
  if not found then
    select * into m from public.matches where id = p_id;
  end if;
  return m;
end;
$$;

create or replace function public.find_match()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  me public.profiles;
  mine public.matches;
  other public.matches;
  live public.matches;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  select * into me from public.profiles where id = uid;
  if not found then
    raise exception 'no profile found';
  end if;

  -- Lock my own waiting row first, so nobody can join it while we decide.
  select * into mine from public.matches
  where status = 'waiting' and a_user = uid
  order by created_at desc
  limit 1
  for update;

  -- Someone already paired with me (or I'm in a battle I haven't finished)?
  select * into live from public.matches
  where status = 'matched'
    and (a_user = uid or b_user = uid)
    and not (case when a_user = uid then a_done else b_done end)
    and starts_at > now() - interval '45 seconds'
  order by starts_at desc
  limit 1;
  if found then
    return public.match_json(live, uid);
  end if;

  -- Join the longest-waiting live player from a different region.
  select * into other from public.matches
  where status = 'waiting'
    and a_user <> uid
    and a_region <> me.region
    and last_seen > now() - interval '12 seconds'
  order by created_at
  limit 1
  for update skip locked;

  if found then
    update public.matches
    set status = 'matched',
        b_user = uid,
        b_region = me.region,
        b_name = me.username,
        starts_at = now() + interval '7 seconds'
    where id = other.id
    returning * into other;

    if mine.id is not null then
      update public.matches set status = 'cancelled' where id = mine.id;
    end if;
    return public.match_json(other, uid);
  end if;

  -- Nobody to fight yet: wait in the queue (and stay visible as "live").
  if mine.id is null then
    insert into public.matches (a_user, a_region, a_name)
    values (uid, me.region, me.username)
    returning * into mine;
  else
    update public.matches set last_seen = now() where id = mine.id returning * into mine;
  end if;
  return public.match_json(mine, uid);
end;
$$;

create or replace function public.cancel_queue()
returns void
language sql
security definer
set search_path = public
as $$
  update public.matches set status = 'cancelled'
  where a_user = auth.uid() and status = 'waiting';
$$;

create or replace function public.get_match(p_match uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
begin
  select * into m from public.matches where id = p_match;
  if not found or uid is null or uid not in (m.a_user, coalesce(m.b_user, m.a_user)) then
    raise exception 'match not found';
  end if;
  -- Opponent vanished? Close it out once the battle is well over.
  if m.status = 'matched' and (
       (m.a_done and m.b_done) or now() > m.starts_at + interval '50 seconds'
     ) then
    m := public.match_finalize(m.id);
  end if;
  return public.match_json(m, uid);
end;
$$;

create or replace function public.report_match_reps(p_match uuid, p_reps int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
  v int;
begin
  select * into m from public.matches where id = p_match for update;
  if not found or uid is null or uid not in (m.a_user, coalesce(m.b_user, m.a_user)) then
    raise exception 'match not found';
  end if;
  if m.status <> 'matched' or now() < m.starts_at - interval '1 second'
     or now() > m.starts_at + interval '34 seconds' then
    return public.match_json(m, uid);
  end if;

  v := least(greatest(p_reps, 0), public.match_rep_cap(m));
  if uid = m.a_user then
    update public.matches set a_reps = greatest(a_reps, v) where id = m.id returning * into m;
  else
    update public.matches set b_reps = greatest(b_reps, v) where id = m.id returning * into m;
  end if;
  return public.match_json(m, uid);
end;
$$;

create or replace function public.finish_match(p_match uuid, p_reps int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
  v int;
  is_a boolean;
begin
  select * into m from public.matches where id = p_match for update;
  if not found or uid is null or uid not in (m.a_user, coalesce(m.b_user, m.a_user)) then
    raise exception 'match not found';
  end if;
  is_a := uid = m.a_user;

  if m.status = 'matched' and not (case when is_a then m.a_done else m.b_done end) then
    v := least(greatest(p_reps, 0), public.match_rep_cap(m));
    if is_a then
      update public.matches set a_reps = greatest(a_reps, v), a_done = true where id = m.id returning * into m;
      v := m.a_reps;
    else
      update public.matches set b_reps = greatest(b_reps, v), b_done = true where id = m.id returning * into m;
      v := m.b_reps;
    end if;

    -- Count it for the region leaderboard, with the usual anti-cheat flags.
    perform public.submit_session(
      v, 30,
      jsonb_build_object(
        'source', 'match',
        'match_id', m.id,
        'opponent_region', case when is_a then m.b_region else m.a_region end
      )
    );

    if m.a_done and m.b_done then
      m := public.match_finalize(m.id);
    end if;
  end if;
  return public.match_json(m, uid);
end;
$$;

-- How many players are searching right now (for the lobby screen).
create or replace function public.queue_size()
returns int
language sql
security definer
stable
set search_path = public
as $$
  select count(*)::int from public.matches
  where status = 'waiting' and last_seen > now() - interval '12 seconds';
$$;

revoke all on function public.match_json(public.matches, uuid) from public, anon, authenticated;
revoke all on function public.match_rep_cap(public.matches) from public, anon, authenticated;
revoke all on function public.match_finalize(uuid) from public, anon, authenticated;
revoke all on function public.find_match() from public, anon;
revoke all on function public.cancel_queue() from public, anon;
revoke all on function public.get_match(uuid) from public, anon;
revoke all on function public.report_match_reps(uuid, int) from public, anon;
revoke all on function public.finish_match(uuid, int) from public, anon;
revoke all on function public.queue_size() from public, anon;
grant execute on function public.find_match() to authenticated;
grant execute on function public.cancel_queue() to authenticated;
grant execute on function public.get_match(uuid) to authenticated;
grant execute on function public.report_match_reps(uuid, int) to authenticated;
grant execute on function public.finish_match(uuid, int) to authenticated;
grant execute on function public.queue_size() to authenticated;

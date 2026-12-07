-- Anti-cheat, step 1: the server times every battle itself.
--
-- Before this, submit_session() believed any score it was sent: one direct
-- call could add 300 push-ups. Now a bot battle has to be opened with
-- start_battle() and closed with finish_battle(), and both bot battles and
-- matches send the time of every push-up. Scores that can't be real are still
-- stored, but flagged, which keeps them off the leaderboard.
--
-- The old functions keep working until step 2, so nobody loses a score while
-- the new version of the site goes out.

create table public.battles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  session_id bigint references public.sessions (id) on delete set null,
  finished_at timestamptz
);
create index battles_user_idx on public.battles (user_id, started_at desc);
create index sessions_user_created_idx on public.sessions (user_id, created_at desc);

-- No policies: only the functions below can touch it.
alter table public.battles enable row level security;
revoke all on public.battles from anon, authenticated;

-- Save one battle's score. p_rep_ms is when each push-up was counted, in ms after the start.
create or replace function public.save_battle_score(
  p_user uuid, p_reps int, p_rep_ms int[], p_started_at timestamptz, p_meta jsonb
)
returns public.sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_region text;
  v_elapsed_ms numeric := extract(epoch from (now() - p_started_at)) * 1000;
  v_duration int := least(30, greatest(5, floor(extract(epoch from (now() - p_started_at)))))::int;
  v_why text[] := '{}';
  v_min_gap int;
  v_spread numeric;
  v_row public.sessions;
begin
  select region into v_region from public.profiles where id = p_user;
  if v_region is null then
    raise exception 'no profile found';
  end if;
  if p_reps is null or p_reps < 0 or p_reps > 300 then
    raise exception 'invalid reps';
  end if;
  if cardinality(p_rep_ms) > 300 then
    raise exception 'invalid rep times';
  end if;

  -- One save at a time per player, so parallel calls can't slip past the checks below.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  if p_reps > 1.5 * v_duration then
    v_why := v_why || 'too_fast'::text;
  end if;

  if p_reps > 0 then
    if p_rep_ms is null or cardinality(p_rep_ms) <> p_reps or array_position(p_rep_ms, null) is not null then
      v_why := v_why || 'times_missing'::text;
    else
      select min(gap), stddev_pop(gap) into v_min_gap, v_spread
      from (select ms - lag(ms) over (order by n) as gap from unnest(p_rep_ms) with ordinality as t (ms, n)) g;

      -- The counter never counts two push-ups within 350 ms.
      if v_min_gap < 340 then
        v_why := v_why || 'times_impossible'::text;
      end if;
      -- Push-ups from before the start, or that haven't happened yet (2 s of slack for slow phones).
      if p_rep_ms[1] < 0 or p_rep_ms[p_reps] > least(v_elapsed_ms, 30000) + 2000 then
        v_why := v_why || 'times_outside_battle'::text;
      end if;
      -- Nobody does ten push-ups with gaps equal to a hundredth of a second.
      if p_reps >= 10 and v_spread < 12 then
        v_why := v_why || 'robotic'::text;
      end if;
      -- The exact same battle sent twice.
      if p_reps >= 5 and exists (
        select 1 from public.sessions s where s.reps = p_reps and s.client_meta -> 'rep_ms' = to_jsonb(p_rep_ms)
      ) then
        v_why := v_why || 'copied'::text;
      end if;
    end if;
  end if;

  -- Another score was saved while this battle was running: two battles at once.
  if exists (select 1 from public.sessions s where s.user_id = p_user and s.created_at > p_started_at) then
    v_why := v_why || 'overlapping'::text;
  end if;

  if p_reps + coalesce((
    select sum(s.reps) from public.sessions s
    where s.user_id = p_user and s.created_at > now() - interval '1 day'
  ), 0) > 1000 then
    v_why := v_why || 'daily_limit'::text;
  end if;

  insert into public.sessions (user_id, region, reps, duration_s, flagged, client_meta)
  values (
    p_user, v_region, p_reps, v_duration, cardinality(v_why) > 0,
    coalesce(p_meta, '{}'::jsonb)
      || jsonb_build_object('rep_ms', to_jsonb(p_rep_ms), 'flag_reasons', to_jsonb(v_why))
  )
  returning * into v_row;
  return v_row;
end;
$$;

-- Open a bot battle. A player can only have one open at a time.
create or replace function public.start_battle()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  delete from public.battles where user_id = uid and finished_at is null;
  insert into public.battles (user_id) values (uid) returning id into v_id;
  return v_id;
end;
$$;

-- Close it and save the score. Calling it again (a retry) returns the same result without saving twice.
create or replace function public.finish_battle(
  p_battle uuid, p_reps int, p_rep_ms int[],
  p_opponent text, p_opponent_reps int, p_opponent_name text, p_opponent_region text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  b public.battles;
  s public.sessions;
begin
  select * into b from public.battles where id = p_battle and user_id = uid for update;
  if not found then
    raise exception 'battle not found';
  end if;
  if b.finished_at is not null then
    select * into s from public.sessions where id = b.session_id;
  else
    s := public.save_battle_score(
      uid, p_reps, p_rep_ms, b.started_at,
      jsonb_build_object(
        'source', 'bot',
        'opponent', left(p_opponent, 20),
        'opponent_reps', p_opponent_reps,
        'opponent_name', left(p_opponent_name, 40),
        'opponent_region', left(p_opponent_region, 40)
      )
    );
    update public.battles set finished_at = now(), session_id = s.id where id = b.id;
  end if;
  return jsonb_build_object('counted', not coalesce(s.flagged, false));
end;
$$;

-- Same as finish_match(uuid, int), plus the push-up times.
create or replace function public.finish_match(p_match uuid, p_reps int, p_rep_ms int[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  m public.matches;
  s public.sessions;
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

    s := public.save_battle_score(
      uid, v, p_rep_ms, m.starts_at,
      jsonb_build_object(
        'source', 'match',
        'match_id', m.id,
        'opponent_region', case when is_a then m.b_region else m.a_region end
      )
    );

    if m.a_done and m.b_done then
      m := public.match_finalize(m.id);
    end if;
  else
    select * into s from public.sessions
    where user_id = uid and client_meta ->> 'match_id' = m.id::text
    limit 1;
  end if;
  return public.match_json(m, uid) || jsonb_build_object('counted', not coalesce(s.flagged, false));
end;
$$;

revoke all on function public.save_battle_score(uuid, int, int[], timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.start_battle() from public, anon;
revoke all on function public.finish_battle(uuid, int, int[], text, int, text, text) from public, anon;
revoke all on function public.finish_match(uuid, int, int[]) from public, anon;
grant execute on function public.start_battle() to authenticated;
grant execute on function public.finish_battle(uuid, int, int[], text, int, text, text) to authenticated;
grant execute on function public.finish_match(uuid, int, int[]) to authenticated;

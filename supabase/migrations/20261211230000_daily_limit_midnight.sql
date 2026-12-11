-- Daily limit: 2000 counted push-ups per day, reset at 00:00 Georgian time (was any 24 hours).
-- A battle that goes over now counts up to the limit instead of not at all, and the app is told
-- (finish_battle / finish_match return day_limit: what was done, what counted, the limit).
-- my_stats judges wins by what was done in the battle, not by the cut count.
-- Same functions as before otherwise; CREATE OR REPLACE keeps their rights.

CREATE OR REPLACE FUNCTION public.save_battle_score(p_user uuid, p_reps integer, p_rep_ms integer[], p_started_at timestamp with time zone, p_meta jsonb)
 RETURNS sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_region text;
  v_elapsed_ms numeric := extract(epoch from (now() - p_started_at)) * 1000;
  v_duration int := least(30, greatest(5, floor(extract(epoch from (now() - p_started_at)))))::int;
  v_why text[] := '{}';
  v_min_gap int;
  v_spread numeric;
  v_same jsonb;
  v_room int;
  v_keep int;
  v_limit jsonb;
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

  if p_reps > 2 * v_duration then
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

  -- At most 2000 counted push-ups a day; the day starts at 00:00 Georgian time.
  -- A battle that goes over still counts up to the limit (the rest is dropped).
  select greatest(0, 2000 - coalesce(sum(s.reps), 0)) into v_room
  from public.sessions s
  where s.user_id = p_user and not s.flagged
    and s.created_at >= (date_trunc('day', now() at time zone 'Asia/Tbilisi') at time zone 'Asia/Tbilisi');
  if p_reps > v_room then
    if v_room > 0 and cardinality(v_why) = 0 then
      v_keep := v_room;
      v_limit := jsonb_build_object('did', p_reps, 'counted', v_room, 'limit', 2000);
    else
      v_why := v_why || 'daily_limit'::text;
      if v_room = 0 then
        v_limit := jsonb_build_object('did', p_reps, 'counted', 0, 'limit', 2000);
      end if;
    end if;
  end if;

  -- Silent for now: the match is only written down, the score still counts.
  if p_reps >= 10 and cardinality(v_why) = 0 then
    v_same := public.find_same_pushups(p_user, p_rep_ms);
  end if;

  insert into public.sessions (user_id, region, reps, duration_s, flagged, client_meta)
  values (
    p_user, v_region, coalesce(v_keep, p_reps), v_duration, cardinality(v_why) > 0,
    coalesce(p_meta, '{}'::jsonb)
      || jsonb_build_object('rep_ms', to_jsonb(case when v_keep is null then p_rep_ms else p_rep_ms[1:v_keep] end), 'flag_reasons', to_jsonb(v_why))
      || case when v_limit is null then '{}'::jsonb else jsonb_build_object('day_limit', v_limit) end
      || case when v_same is null then '{}'::jsonb else jsonb_build_object('same_pushups', v_same) end
  )
  returning * into v_row;
  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.finish_battle(p_battle uuid, p_reps integer, p_rep_ms integer[], p_opponent text, p_opponent_reps integer, p_opponent_name text, p_opponent_region text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  return jsonb_build_object('counted', not coalesce(s.flagged, false), 'day_limit', s.client_meta -> 'day_limit');
end;
$function$;

CREATE OR REPLACE FUNCTION public.finish_match(p_match uuid, p_reps integer, p_rep_ms integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  return public.match_json(m, uid) || jsonb_build_object('counted', not coalesce(s.flagged, false), 'day_limit', s.client_meta -> 'day_limit');
end;
$function$;

CREATE OR REPLACE FUNCTION public.my_stats()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with today as (
    select (now() at time zone 'Asia/Tbilisi')::date as d
  ),
  -- Every counted battle, with the opponent's result where we know it.
  b as (
    select
      s.id, s.reps, s.created_at,
      -- What was done in the battle: more than counted when the daily limit cut it.
      coalesce((s.client_meta #>> '{day_limit,did}')::int, s.reps) as did, s.region, s.client_meta ->> 'opponent' as opponent,
      (s.created_at at time zone 'Asia/Tbilisi')::date as day,
      case
        when m.id is not null then 'player'
        when s.client_meta ->> 'opponent' = 'ghost' then 'player'
        else 'bot'
      end as kind,
      case
        when m.id is not null then case when m.a_user = auth.uid() then m.b_reps else m.a_reps end
        when jsonb_typeof(s.client_meta -> 'opponent_reps') = 'number' then (s.client_meta ->> 'opponent_reps')::numeric
      end as their_reps,
      case when m.id is not null then case when m.a_user = auth.uid() then m.b_name else m.a_name end
        else s.client_meta ->> 'opponent_name' end as their_name,
      case when m.id is not null then case when m.a_user = auth.uid() then m.b_region else m.a_region end
        else s.client_meta ->> 'opponent_region' end as their_region
    from public.sessions s
    left join public.matches m
      on m.id::text = s.client_meta ->> 'match_id' and auth.uid() in (m.a_user, m.b_user)
    where s.user_id = auth.uid() and s.flagged = false
  ),
  per_day as (
    select day, sum(reps) as reps from b group by day having sum(reps) > 0
  ),
  -- Days in a row: consecutive days share the same (day - row number).
  runs as (
    select max(day) as last_day, count(*) as days
    from (select day, day - (row_number() over (order by day))::int as run from per_day) r
    group by run
  )
  select jsonb_build_object(
    'today', coalesce(sum(b.reps) filter (where b.day = t.d), 0),
    'week', coalesce(sum(b.reps) filter (where b.day >= date_trunc('week', t.d)::date), 0),
    'month', coalesce(sum(b.reps) filter (where b.day >= date_trunc('month', t.d)::date), 0),
    'total', coalesce(sum(b.reps), 0),
    'best', coalesce(max(b.reps), 0),
    'battles', count(b.id),
    -- Bots you pick yourself are practice, so they don't count as wins or losses.
    'wins', count(*) filter (where b.kind = 'player' and b.did > b.their_reps),
    'losses', count(*) filter (where b.kind = 'player' and b.did < b.their_reps),
    'ties', count(*) filter (where b.kind = 'player' and b.did = b.their_reps),
    'bot_wins', jsonb_build_object(
      'easy', count(*) filter (where b.kind = 'bot' and b.opponent = 'easy' and b.did > 10),
      'medium', count(*) filter (where b.kind = 'bot' and b.opponent = 'medium' and b.did > 25),
      'hard', count(*) filter (where b.kind = 'bot' and b.opponent = 'hard' and b.did > 40)
    ),
    'best_day', (select coalesce(max(reps), 0) from per_day),
    -- Still alive if the last day was yesterday: today isn't over.
    'streak', coalesce((select days from runs where last_day >= t.d - 1), 0),
    'region_total', (
      select coalesce(sum(s.reps), 0) from public.sessions s
      where s.flagged = false and s.region = (select region from public.profiles where id = auth.uid())
    ),
    'region_mine', coalesce(sum(b.reps) filter (
      where b.region = (select region from public.profiles where id = auth.uid())
    ), 0),
    'days', (
      select jsonb_agg(jsonb_build_object('day', g::date, 'reps', coalesce(p.reps, 0)) order by g)
      from generate_series(t.d - 29, t.d, interval '1 day') g
      left join per_day p on p.day = g::date
    ),
    'recent', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'day', r.day, 'reps', r.did, 'kind', r.kind,
        'their_reps', r.their_reps, 'their_name', r.their_name, 'their_region', r.their_region
      ) order by r.created_at desc), '[]'::jsonb)
      from (select * from b order by created_at desc limit 10) r
    )
  )
  from today t left join b on true
  group by t.d;
$function$;

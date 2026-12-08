-- Anti-cheat, step 3: spot one person's push-ups being counted on two accounts.
--
-- Two phones filming the same person save two battles with the same push-ups
-- at the same moments. This compares a battle with the ones other players
-- saved in the last 10 seconds. SILENT: a match is only noted in
-- client_meta.same_pushups (players can't read that table); no score changes.

create index sessions_created_idx on public.sessions (created_at desc);

-- Share (0-1) of the shorter battle's push-ups that the other battle has too, within 80 ms.
-- p_b_later_ms: how much later b was saved. Phones and networks differ, so it tries 350 ms either way.
create function public.same_pushup_share(p_a int[], p_b int[], p_b_later_ms int)
returns numeric
language plpgsql
immutable
set search_path = public
as $$
declare
  a int[] := p_a;
  b int[] := p_b;
  v_shift int := -p_b_later_ms;
  na int := cardinality(p_a);
  nb int := cardinality(p_b);
  j int;
  x int;
  hits int;
  best int := 0;
begin
  if na > nb then
    a := p_b; b := p_a; v_shift := p_b_later_ms;
    na := cardinality(a); nb := cardinality(b);
  end if;
  if coalesce(na, 0) = 0 then
    return 0;
  end if;
  for o in -14..14 loop
    j := 1;
    hits := 0;
    for i in 1..na loop
      x := a[i] + v_shift + o * 25;
      while j <= nb and b[j] <= x - 80 loop
        j := j + 1;
      end loop;
      exit when j > nb;
      if b[j] < x + 80 then
        hits := hits + 1;
      end if;
    end loop;
    best := greatest(best, hits);
  end loop;
  return round(best::numeric / na, 3);
end;
$$;

-- The battle another player just saved with the same push-ups, or null.
create function public.find_same_pushups(p_user uuid, p_rep_ms int[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_share numeric;
  v_again boolean;
begin
  -- Both phones often save within a few hundredths of a second. One at a time, so the second sees the first.
  perform pg_advisory_xact_lock(hashtextextended('find_same_pushups', 0));

  for r in
    select s.id, s.user_id, t.ms,
      (extract(epoch from (now() - s.created_at)) * 1000)::int as ago_ms
    from public.sessions s
    cross join lateral (
      select array_agg(e::int order by n) as ms
      from jsonb_array_elements_text(s.client_meta -> 'rep_ms') with ordinality as x (e, n)
    ) t
    where s.created_at > now() - interval '10 seconds'
      and s.user_id <> p_user and not s.flagged and s.reps between 10 and 60
    order by s.created_at desc
    limit 40
  loop
    v_share := public.same_pushup_share(r.ms, p_rep_ms, r.ago_ms);
    if v_share >= 0.7 then
      -- 0.85 the first time; 0.7 for two accounts already caught together in the last day.
      v_again := exists (
        select 1 from public.sessions s
        where s.created_at > now() - interval '1 day'
          and ((s.user_id = p_user and s.client_meta #>> '{same_pushups,user}' = r.user_id::text)
            or (s.user_id = r.user_id and s.client_meta #>> '{same_pushups,user}' = p_user::text))
      );
      if v_share >= 0.85 or v_again then
        return jsonb_build_object('session', r.id, 'user', r.user_id, 'share', v_share);
      end if;
    end if;
  end loop;
  return null;
exception when others then
  -- A problem here must never cost anyone their score.
  raise warning 'find_same_pushups: %', sqlerrm;
  return null;
end;
$$;

-- Same as before, plus the check above.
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
  v_same jsonb;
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

  -- Silent for now: the match is only written down, the score still counts.
  if p_reps >= 10 and cardinality(v_why) = 0 then
    v_same := public.find_same_pushups(p_user, p_rep_ms);
  end if;

  insert into public.sessions (user_id, region, reps, duration_s, flagged, client_meta)
  values (
    p_user, v_region, p_reps, v_duration, cardinality(v_why) > 0,
    coalesce(p_meta, '{}'::jsonb)
      || jsonb_build_object('rep_ms', to_jsonb(p_rep_ms), 'flag_reasons', to_jsonb(v_why))
      || case when v_same is null then '{}'::jsonb else jsonb_build_object('same_pushups', v_same) end
  )
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.same_pushup_share(int[], int[], int) from public, anon, authenticated;
revoke all on function public.find_same_pushups(uuid, int[]) from public, anon, authenticated;

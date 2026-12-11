-- Up to 60 push-ups in a 30-second battle (was 45): 2 a second instead of 1.5.
-- The same functions as before with only that number changed. Their rights stay as they are.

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

  if p_reps + coalesce((
    select sum(s.reps) from public.sessions s
    where s.user_id = p_user and s.created_at > now() - interval '1 day' and not s.flagged
  ), 0) > 2000 then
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
$function$

;
CREATE OR REPLACE FUNCTION public.match_rep_cap(m matches)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select least(300, greatest(0,
    floor(least(30, extract(epoch from (now() - m.starts_at))) * 2)::int + 1
  ));
$function$

;

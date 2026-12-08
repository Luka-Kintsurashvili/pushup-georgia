-- my_stats() also says how often the player beat each practice bot, for the capes. Nothing else changes.
-- It compares the push-ups the server checked with the bot's full score (src/lib/bot.ts), not with what the phone sent.
create or replace function public.my_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with today as (
    select (now() at time zone 'Asia/Tbilisi')::date as d
  ),
  -- Every counted battle, with the opponent's result where we know it.
  b as (
    select
      s.id, s.reps, s.created_at, s.region, s.client_meta ->> 'opponent' as opponent,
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
    'wins', count(*) filter (where b.kind = 'player' and b.reps > b.their_reps),
    'losses', count(*) filter (where b.kind = 'player' and b.reps < b.their_reps),
    'ties', count(*) filter (where b.kind = 'player' and b.reps = b.their_reps),
    'bot_wins', jsonb_build_object(
      'easy', count(*) filter (where b.kind = 'bot' and b.opponent = 'easy' and b.reps > 10),
      'medium', count(*) filter (where b.kind = 'bot' and b.opponent = 'medium' and b.reps > 25),
      'hard', count(*) filter (where b.kind = 'bot' and b.opponent = 'hard' and b.reps > 40)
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
        'id', r.id, 'day', r.day, 'reps', r.reps, 'kind', r.kind,
        'their_reps', r.their_reps, 'their_name', r.their_name, 'their_region', r.their_region
      ) order by r.created_at desc), '[]'::jsonb)
      from (select * from b order by created_at desc limit 10) r
    )
  )
  from today t left join b on true
  group by t.d;
$$;

revoke all on function public.my_stats() from public, anon;
grant execute on function public.my_stats() to authenticated;

-- The challenge for the fire cape: 200 push-ups a day, 7 days in a row, between the two dates.
-- Days are Georgian days, and only counted battles matter.
create table public.challenges (
  key text primary key,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on)
);

-- No policies: players only see what my_challenges() returns.
alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;

insert into public.challenges (key, starts_on, ends_on) values ('fire', '2026-12-14', '2026-12-31');

-- The caller's own progress. Only reads.
create function public.my_challenges()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with today as (
    select (now() at time zone 'Asia/Tbilisi')::date as d
  ),
  fire_days as (
    select (s.created_at at time zone 'Asia/Tbilisi')::date as day, sum(s.reps) as reps
    from public.sessions s
    join public.challenges c on c.key = 'fire'
    where s.user_id = auth.uid() and s.flagged = false
      and s.created_at >= c.starts_on::timestamp at time zone 'Asia/Tbilisi'
      and s.created_at < (c.ends_on + 1)::timestamp at time zone 'Asia/Tbilisi'
    group by 1
  ),
  -- Days in a row: consecutive days share the same (day - row number).
  fire_runs as (
    select max(day) as last_day, count(*) as days
    from (select day, day - (row_number() over (order by day))::int as run from fire_days where reps >= 200) r
    group by run
  )
  select jsonb_build_object(
    'day', t.d,
    'fire', (
      select jsonb_build_object(
        'starts_on', c.starts_on, 'ends_on', c.ends_on,
        'today', coalesce((select reps from fire_days where day = t.d), 0),
        -- Still alive if the last day was yesterday: today isn't over.
        'run', coalesce((select days from fire_runs where last_day >= t.d - 1), 0),
        'won', exists (select 1 from fire_runs where days >= 7)
      )
      from public.challenges c where c.key = 'fire'
    )
  )
  from today t;
$$;

revoke all on function public.my_challenges() from public, anon;
grant execute on function public.my_challenges() to authenticated;

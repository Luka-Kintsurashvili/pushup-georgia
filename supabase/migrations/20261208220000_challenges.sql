-- Challenges for the two rarest capes. Days are Georgian days, and only counted battles matter.
--   fire:   50 push-ups a day, 7 days in a row
--   cosmos: the most push-ups in your region between the two dates, one winner per region
create table public.challenges (
  key text primary key check (key in ('fire', 'cosmos')),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  -- Cosmos capes are given only after the winners were checked by hand.
  confirmed boolean not null default false
);

-- No policies: players only see what my_challenges() returns.
alter table public.challenges enable row level security;
revoke all on public.challenges from anon, authenticated;

insert into public.challenges (key, starts_on, ends_on) values
  ('fire', '2026-12-14', '2026-12-31'),
  ('cosmos', '2026-12-21', '2026-12-27');

-- The caller's progress in both challenges, and who leads each region. Only reads.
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
    from (select day, day - (row_number() over (order by day))::int as run from fire_days where reps >= 50) r
    group by run
  ),
  cosmos as (
    select s.region, s.user_id, sum(s.reps) as reps,
      -- Same number: whoever got there first is ahead.
      row_number() over (partition by s.region order by sum(s.reps) desc, max(s.created_at), s.user_id) as place
    from public.sessions s
    join public.challenges c on c.key = 'cosmos'
    where s.flagged = false and s.reps > 0
      and s.created_at >= c.starts_on::timestamp at time zone 'Asia/Tbilisi'
      and s.created_at < (c.ends_on + 1)::timestamp at time zone 'Asia/Tbilisi'
    group by s.region, s.user_id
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
    ),
    'cosmos', (
      select jsonb_build_object(
        'starts_on', c.starts_on, 'ends_on', c.ends_on, 'confirmed', c.confirmed,
        'mine', coalesce((select reps from cosmos where user_id = auth.uid()), 0),
        'place', (select place from cosmos where user_id = auth.uid()),
        'won', c.confirmed and t.d > c.ends_on
          and exists (select 1 from cosmos where user_id = auth.uid() and place = 1),
        'leaders', (
          select coalesce(jsonb_agg(jsonb_build_object('region', x.region, 'name', p.username, 'reps', x.reps) order by x.reps desc), '[]'::jsonb)
          from cosmos x join public.profiles p on p.id = x.user_id
          where x.place = 1
        )
      )
      from public.challenges c where c.key = 'cosmos'
    )
  )
  from today t;
$$;

revoke all on function public.my_challenges() from public, anon;
grant execute on function public.my_challenges() to authenticated;

-- Player ranking: the 10 players with the most counted push-ups of all time, and the signed-in player's own place.
-- Only push-ups the anti-cheat counted (flagged = false), the same as the region ranking.
-- Usernames and regions are already public (privacy page); nothing else about a player is returned.

create or replace function public.player_top10()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', place, 'username', username, 'region', region, 'reps', reps) order by place, username), '[]'::jsonb)
  from (
    select rank() over (order by sum(s.reps) desc) as place, p.username, p.region, sum(s.reps)::int as reps
    from public.sessions s
    join public.profiles p on p.id = s.user_id
    where s.flagged = false
    group by p.id, p.username, p.region
    having sum(s.reps) > 0
    order by sum(s.reps) desc
    limit 10
  ) t;
$$;

-- place: 1 + how many players have more (players level on push-ups share a place). null until the first counted push-up.
-- to_next: push-ups the player still needs to move up one place. null when first.
create or replace function public.my_player_rank()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with totals as (
    select user_id, sum(reps)::int as reps
    from public.sessions
    where flagged = false
    group by user_id
    having sum(reps) > 0
  ),
  me as (
    select coalesce((select reps from totals where user_id = auth.uid()), 0) as reps
  )
  select jsonb_build_object(
    'reps', me.reps,
    'place', case when me.reps > 0 then (select count(*) from totals where totals.reps > me.reps) + 1 end,
    'players', (select count(*) from totals),
    'to_next', (select min(totals.reps) from totals where totals.reps > me.reps) - me.reps + 1
  )
  from me
  where auth.uid() is not null;
$$;

revoke all on function public.player_top10() from public, anon;
grant execute on function public.player_top10() to authenticated;
revoke all on function public.my_player_rank() from public, anon;
grant execute on function public.my_player_rank() to authenticated;

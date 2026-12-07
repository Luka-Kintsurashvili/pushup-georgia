-- A player's own numbers for the main tab. Only reads, and only the caller's own scores.
-- "Today" starts when the region leaderboard's day does.
create or replace function public.my_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'today', coalesce(sum(reps) filter (where created_at >= date_trunc('day', now())), 0),
    'total', coalesce(sum(reps), 0),
    'best', coalesce(max(reps), 0)
  )
  from public.sessions
  where user_id = auth.uid() and flagged = false;
$$;

revoke all on function public.my_stats() from public, anon;
grant execute on function public.my_stats() to authenticated;

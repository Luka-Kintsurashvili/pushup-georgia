-- Lets players flag a moment where the live detector looked wrong (counted a
-- rep that wasn't one, or missed one), so we can review real failure cases
-- over time instead of only guessing from anecdotal video reports.
create table public.rep_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reps_at_report integer not null,
  elapsed_s integer not null,
  elbow_angle_deg numeric,
  depth numeric,
  in_push_up_posture boolean not null default false,
  bot_difficulty text,
  created_at timestamptz not null default now()
);

alter table public.rep_reports enable row level security;
-- No direct table policies: all access goes through the SECURITY DEFINER
-- function below, same pattern as submit_session.

create or replace function public.report_rep_issue(
  p_reps integer,
  p_elapsed_s integer,
  p_elbow_angle_deg numeric default null,
  p_depth numeric default null,
  p_in_push_up_posture boolean default null,
  p_bot_difficulty text default null
)
returns void
language plpgsql
security definer
set search_path = 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  if p_reps < 0 or p_reps > 300 then
    raise exception 'invalid reps';
  end if;
  if p_elapsed_s < 0 or p_elapsed_s > 600 then
    raise exception 'invalid elapsed_s';
  end if;

  insert into rep_reports (
    user_id, reps_at_report, elapsed_s, elbow_angle_deg, depth, in_push_up_posture, bot_difficulty
  )
  values (
    v_user_id, p_reps, p_elapsed_s, p_elbow_angle_deg, p_depth, coalesce(p_in_push_up_posture, false), p_bot_difficulty
  );
end;
$function$;

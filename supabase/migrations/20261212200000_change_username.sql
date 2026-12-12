-- Players can change their own username, once every 7 days, with the sign-up rules (3-24 letters,
-- numbers, spaces, _ . -; not taken). Nothing existing changes: profiles stays insert-only for
-- players, and this function is the only way to rename. Each change is kept in username_changes
-- (old name, new name, time) for the weekly limit and in case someone renames to pose as another player.

create table public.username_changes (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  old_name text not null,
  new_name text not null,
  changed_at timestamptz not null default now()
);
create index username_changes_user_time on public.username_changes (user_id, changed_at desc);
alter table public.username_changes enable row level security;
revoke all on public.username_changes from anon, authenticated;

-- Returns {"ok": true, "username": ...} or {"ok": false, "error": "not_signed_in" | "no_profile" |
-- "invalid" | "same" | "taken" | "too_soon", "next": time of the next allowed change (too_soon only)}.
create or replace function public.change_username(new_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  clean text := btrim(regexp_replace(coalesce(new_name, ''), '\s+', ' ', 'g'));
  old text;
  last_change timestamptz;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if clean !~ '^[[:alnum:]_. -]{3,24}$' then return jsonb_build_object('ok', false, 'error', 'invalid'); end if;

  -- Lock the player's row so two taps at once can't both pass the weekly check.
  select username into old from profiles where id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_profile'); end if;
  if old = clean then return jsonb_build_object('ok', false, 'error', 'same'); end if;

  select max(changed_at) into last_change from username_changes where user_id = uid;
  if last_change is not null and last_change > now() - interval '7 days' then
    return jsonb_build_object('ok', false, 'error', 'too_soon', 'next', last_change + interval '7 days');
  end if;

  begin
    update profiles set username = clean where id = uid;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'taken');
  end;
  insert into username_changes (user_id, old_name, new_name) values (uid, old, clean);
  return jsonb_build_object('ok', true, 'username', clean);
end;
$$;

revoke all on function public.change_username(text) from public, anon;
grant execute on function public.change_username(text) to authenticated;

-- When the player may rename next (null = now). Only their own.
create or replace function public.my_next_username_change()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case when max(changed_at) > now() - interval '7 days' then max(changed_at) + interval '7 days' end
  from username_changes where user_id = auth.uid();
$$;

revoke all on function public.my_next_username_change() from public, anon;
grant execute on function public.my_next_username_change() to authenticated;

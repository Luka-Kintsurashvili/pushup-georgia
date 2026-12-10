-- Region capes bought by bank transfer. The player asks for a code, sends 5 lari with the code in the
-- transfer's comment, and the admin marks the order paid after seeing the money arrive.
-- Who owns which cape is public (opponents must be able to check it); everything else goes through these functions.
create table public.cape_orders (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  cape text not null check (cape in ('imereti', 'adjara', 'tbilisi')),
  code text not null,
  price_gel int not null default 5,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
-- A code points at one waiting order, and a player has at most one live order per cape.
create unique index cape_orders_open_code on public.cape_orders (code) where status = 'pending';
create unique index cape_orders_one_live on public.cape_orders (user_id, cape) where status in ('pending', 'paid');

-- No policies: players only see what the functions below return.
alter table public.cape_orders enable row level security;
revoke all on public.cape_orders from anon, authenticated;

-- The admin is the tester account (the same id as in src/lib/testers.ts).
create function public.is_cape_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.uid() = '6b8d4749-3e14-4553-acc8-c3768b76b4c3'::uuid, false);
$$;

-- The three regions with the most counted push-ups in the last 7 days. Only their players may buy.
create function public.cape_top_regions()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(region order by n desc), '{}')
  from (
    select region, sum(reps) as n
    from public.sessions
    where flagged = false and created_at >= now() - interval '7 days'
    group by region
    order by n desc
    limit 3
  ) t;
$$;

-- The caller's region, the top 3, and the caller's own orders (waiting and paid).
create function public.my_capes()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'region', p.region,
    'top', public.cape_top_regions(),
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object('cape', o.cape, 'code', o.code, 'status', o.status, 'created_at', o.created_at) order by o.created_at)
      from public.cape_orders o
      where o.user_id = p.id and o.status <> 'cancelled'
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.id = auth.uid();
$$;

-- Ask for a cape: only your own region's, only while your region is in the top 3, and once.
-- Asking again returns the same order and code.
create function public.order_cape(p_cape text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_region text;
  v_order public.cape_orders;
  v_code text;
  v_tries int := 0;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select region into v_region from public.profiles where id = auth.uid();
  if p_cape is distinct from v_region then
    raise exception 'only your own region''s cape';
  end if;
  if p_cape not in ('imereti', 'adjara', 'tbilisi') then
    raise exception 'no cape for this region yet';
  end if;

  select * into v_order from public.cape_orders where user_id = auth.uid() and cape = p_cape and status in ('pending', 'paid');
  if found then
    return jsonb_build_object('cape', v_order.cape, 'code', v_order.code, 'status', v_order.status);
  end if;

  if not (p_cape = any (public.cape_top_regions())) then
    raise exception 'region not in the top 3';
  end if;

  -- Four letters and digits that can't be mixed up (no 0/O, 1/I/L).
  loop
    v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 4));
    begin
      insert into public.cape_orders (user_id, cape, code) values (auth.uid(), p_cape, v_code) returning * into v_order;
      exit;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries > 20 then
        raise;
      end if;
    end;
  end loop;
  return jsonb_build_object('cape', v_order.cape, 'code', v_order.code, 'status', v_order.status);
end;
$$;

-- Capes a player has paid for. Anyone signed in may ask: opponents check it before showing a region cape.
create function public.owned_capes(p_user uuid)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(cape order by paid_at), '{}')
  from public.cape_orders
  where user_id = p_user and status = 'paid';
$$;

-- For the admin page: waiting orders first, then the latest ones.
create function public.admin_cape_orders()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_cape_admin() then
    raise exception 'not allowed';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.status <> 'pending', t.created_at desc)
    from (
      select o.id, o.code, o.cape, o.status, o.price_gel, o.created_at, o.paid_at, p.username, p.region
      from public.cape_orders o
      join public.profiles p on p.id = o.user_id
      order by o.created_at desc
      limit 300
    ) t
  ), '[]'::jsonb);
end;
$$;

-- The admin saw the money (paid), or gives up on an order (cancelled). A paid order can be cancelled again.
create function public.admin_set_cape_order(p_id bigint, p_status text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_order public.cape_orders;
begin
  if not public.is_cape_admin() then
    raise exception 'not allowed';
  end if;
  if p_status not in ('paid', 'cancelled') then
    raise exception 'unknown status';
  end if;
  update public.cape_orders
  set status = p_status, paid_at = case when p_status = 'paid' then now() else null end
  where id = p_id and (status = 'pending' or (status = 'paid' and p_status = 'cancelled'))
  returning * into v_order;
  if not found then
    raise exception 'no such open order';
  end if;
  return jsonb_build_object('id', v_order.id, 'status', v_order.status);
end;
$$;

revoke all on function public.is_cape_admin() from public, anon;
revoke all on function public.cape_top_regions() from public, anon;
revoke all on function public.my_capes() from public, anon;
revoke all on function public.order_cape(text) from public, anon;
revoke all on function public.owned_capes(uuid) from public, anon;
revoke all on function public.admin_cape_orders() from public, anon;
revoke all on function public.admin_set_cape_order(bigint, text) from public, anon;
grant execute on function public.is_cape_admin() to authenticated;
grant execute on function public.cape_top_regions() to authenticated;
grant execute on function public.my_capes() to authenticated;
grant execute on function public.order_cape(text) to authenticated;
grant execute on function public.owned_capes(uuid) to authenticated;
grant execute on function public.admin_cape_orders() to authenticated;
grant execute on function public.admin_set_cape_order(bigint, text) to authenticated;

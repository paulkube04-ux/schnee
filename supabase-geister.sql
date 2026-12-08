
-- ===== Geister für den Rennmodus: pro Strecke und Konto die beste Runde mit Fahrspur =====
create table if not exists public.ghosts (
  track text not null check (length(track) between 1 and 40),
  name  text not null references public.saves(name) on delete cascade,
  t     numeric not null check (t > 3 and t < 1000),
  car   text not null check (length(car) <= 20),
  path  jsonb not null,
  at    timestamptz not null default now(),
  primary key (track, name)
);
alter table public.ghosts enable row level security;
revoke all on public.ghosts from anon, authenticated;

-- Eigene Runde hochladen: zählt nur, wenn sie schneller ist als deine bisherige auf dieser Strecke
create or replace function public.schnee_ghost_put(p_name text, p_pin text, p_track text, p_t numeric, p_car text, p_path jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare st text; nm text; old numeric;
begin
  if p_track is null or length(p_track) not between 1 and 40 or p_t is null or p_t <= 3 or p_t >= 1000 or coalesce(length(p_car), 99) > 20 then return jsonb_build_object('err', 'format'); end if;
  if jsonb_typeof(p_path) <> 'array' or octet_length(p_path::text) > 90000 or jsonb_array_length(p_path) < 30 then return jsonb_build_object('err', 'format'); end if;
  st := public.schnee_check(p_name, p_pin);
  if st <> 'ok' then return jsonb_build_object('err', st); end if;
  select name into nm from public.saves where lower(name) = lower(trim(p_name));
  select t into old from public.ghosts where track = p_track and name = nm;
  if old is not null and old <= p_t then return jsonb_build_object('ok', true, 'better', false, 'old', old); end if;
  insert into public.ghosts (track, name, t, car, path) values (p_track, nm, p_t, p_car, p_path)
    on conflict (track, name) do update set t = excluded.t, car = excluded.car, path = excluded.path, at = now();
  return jsonb_build_object('ok', true, 'better', true, 'old', old);
end $$;

-- Die schnellste Runde einer Strecke (mit Fahrspur) und die besten 5 Zeiten
create or replace function public.schnee_ghost_get(p_track text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'best', (select jsonb_build_object('name', name, 't', t, 'car', car, 'path', path) from public.ghosts where track = p_track order by t, at limit 1),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', name, 't', t, 'car', car) order by t, at) from (select * from public.ghosts where track = p_track order by t, at limit 5) x), '[]'::jsonb))
$$;
revoke all on function public.schnee_ghost_put(text, text, text, numeric, text, jsonb), public.schnee_ghost_get(text) from public;
grant execute on function public.schnee_ghost_put(text, text, text, numeric, text, jsonb), public.schnee_ghost_get(text) to anon, authenticated;

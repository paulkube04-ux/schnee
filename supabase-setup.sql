-- Schneetreiben: Spielstände mit Name + PIN zentral speichern
-- Einmal komplett in Supabase einfügen: SQL Editor → New query → einfügen → Run
-- Danach supabase-abgleich.sql ausführen: ohne sie speichert das Spiel nicht online.

create extension if not exists pgcrypto;

-- Die App darf das Schema sehen (die Tabelle selbst bleibt unten gesperrt)
grant usage on schema public to anon, authenticated;

create table if not exists public.saves (
  name       text primary key check (name ~ '^[A-Za-z0-9ÄÖÜäöüß _-]{3,20}$'),
  pin_hash   text not null,
  data       jsonb not null default '{}'::jsonb,
  fails      int not null default 0,
  locked_til timestamptz,
  updated_at timestamptz not null default now()
);

-- Niemand darf die Tabelle direkt lesen oder schreiben, auch nicht mit dem öffentlichen Schlüssel.
-- Alles läuft über die drei Funktionen unten, die die PIN prüfen.
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;

-- Prüft Name + PIN und gibt 'ok' oder einen Fehlergrund zurück. Nach 5 falschen PINs ist der Name 15 Minuten gesperrt.
-- (Kein raise: ein Fehler würde auch das Hochzählen der Fehlversuche zurückrollen.)
create or replace function public.schnee_check(p_name text, p_pin text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r public.saves;
begin
  select * into r from public.saves where lower(name) = lower(trim(p_name));
  if not found then return 'unbekannt'; end if;
  if r.locked_til is not null and r.locked_til > now() then return 'gesperrt'; end if;
  if r.pin_hash <> crypt(coalesce(p_pin, ''), r.pin_hash) then
    update public.saves set fails = r.fails + 1, locked_til = case when r.fails + 1 >= 5 then now() + interval '15 minutes' else null end where name = r.name;
    return 'falsche_pin';
  end if;
  if r.fails > 0 then update public.saves set fails = 0, locked_til = null where name = r.name; end if;
  return 'ok';
end $$;
revoke all on function public.schnee_check(text, text) from public, anon, authenticated;

-- Neues Konto anlegen
create or replace function public.schnee_register(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if trim(coalesce(p_name, '')) !~ '^[A-Za-z0-9ÄÖÜäöüß _-]{3,20}$' then return jsonb_build_object('err', 'name_format'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return jsonb_build_object('err', 'pin_format'); end if;
  if exists (select 1 from public.saves where lower(name) = lower(trim(p_name))) then return jsonb_build_object('err', 'vergeben'); end if;
  insert into public.saves (name, pin_hash) values (trim(p_name), crypt(p_pin, gen_salt('bf', 8)));
  return jsonb_build_object('ok', true, 'name', trim(p_name));
end $$;

-- Spielstände laden
create or replace function public.schnee_load(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare st text; r public.saves;
begin
  st := public.schnee_check(p_name, p_pin);
  if st <> 'ok' then return jsonb_build_object('err', st); end if;
  select * into r from public.saves where lower(name) = lower(trim(p_name));
  return jsonb_build_object('ok', true, 'name', r.name, 'data', r.data, 'at', r.updated_at);
end $$;

-- Spielstände speichern (höchstens 200 KB)
create or replace function public.schnee_save(p_name text, p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare st text; t timestamptz := now();
begin
  if octet_length(p_data::text) > 200000 then return jsonb_build_object('err', 'zu_gross'); end if;
  st := public.schnee_check(p_name, p_pin);
  if st <> 'ok' then return jsonb_build_object('err', st); end if;
  update public.saves set data = p_data, updated_at = t where lower(name) = lower(trim(p_name));
  return jsonb_build_object('ok', true, 'at', t);
end $$;

revoke all on function public.schnee_register(text, text), public.schnee_load(text, text), public.schnee_save(text, text, jsonb) from public;
grant execute on function public.schnee_register(text, text), public.schnee_load(text, text), public.schnee_save(text, text, jsonb) to anon, authenticated;

-- Bestenliste: die besten 10 Konten, jeweils mit ihrem besten Spielstand. Braucht keine PIN, zeigt nur Namen und Zahlen.
create or replace function public.schnee_num(j jsonb)
returns numeric language sql immutable as $$
  select case when jsonb_typeof(j) = 'number' then least(greatest((j #>> '{}')::numeric, 0), 1e12) else 0 end
$$;

create or replace function public.schnee_top(p_by text default 'xp')
returns jsonb language sql stable security definer set search_path = public as $$
  with s as (
    select a.name, v,
      case p_by when 'best' then schnee_num(v->'best') when 'eur' then schnee_num(v->'life'->'eur') when 'ums' then schnee_num(v->'life'->'ums') else schnee_num(v->'xp') end as m
    from public.saves a,
      jsonb_each(case when jsonb_typeof(a.data->'slots') = 'object' then a.data->'slots' else '{}'::jsonb end) e(k, v)
    where jsonb_typeof(v) = 'object'
  ), b as (
    select distinct on (name) name, m, schnee_num(v->'xp') as xp, schnee_num(v->'night') as night, schnee_num(v->'best') as best, schnee_num(v->'life'->'eur') as eur, schnee_num(v->'life'->'ums') as ums
    from s order by name, m desc
  )
  select coalesce(jsonb_agg(to_jsonb(t) - 'm' order by t.m desc, t.name), '[]'::jsonb)
  from (select * from b where m > 0 order by m desc, name limit 10) t
$$;
revoke all on function public.schnee_num(jsonb), public.schnee_top(text) from public;
grant execute on function public.schnee_top(text) to anon, authenticated;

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

-- Schneetreiben: Spielstände mit Name + PIN zentral speichern
-- Einmal komplett in Supabase einfügen: SQL Editor → New query → einfügen → Run

create extension if not exists pgcrypto;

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

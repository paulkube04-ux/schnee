-- Schneetreiben: Revierkampf. Runden unter Freunden, die sich den Kiez in Ecken teilen.
-- Braucht supabase-setup.sql (Konten mit Name + PIN).
-- Einmal komplett in Supabase einfügen: SQL Editor → New query → einfügen → Run. Erneutes Ausführen schadet nicht.
--
-- Wie beim Spielstand darf niemand die Tabellen direkt lesen oder schreiben. Alles läuft über die Funktionen unten,
-- die Name + PIN prüfen und die Regeln durchsetzen: Schutzzeiten, die Frist einer wackelnden Ecke, Obergrenzen.

create table if not exists public.rk_runden (
  code     text primary key check (code ~ '^[A-HJ-NP-Z2-9]{5}$'),
  titel    text not null check (length(titel) between 1 and 30),
  chef     text references public.saves(name) on delete set null,
  karte    jsonb not null,                    -- die Ecken, mit denen die Runde gegründet wurde: [{e: Ecke, v: Viertel}]
  regeln   jsonb not null,                    -- die Zahlen dieser Runde (siehe rk_regeln), lassen sich pro Runde ändern
  woche    timestamptz not null,              -- Beginn der laufenden Wertungswoche (Sonntag 20 Uhr, Berliner Zeit)
  pate     text,
  pate_bis timestamptz,
  at       timestamptz not null default now()
);
create table if not exists public.rk_spieler (
  code       text not null references public.rk_runden(code) on delete cascade,
  name       text not null references public.saves(name) on delete cascade,
  farbe      int not null check (farbe between 0 and 7),
  car        text not null default 'taxi',
  home       text not null,
  naechte    int not null default 0,          -- gespielte Online-Nächte: die ersten sind geschützt
  punkte     numeric not null default 0,      -- Punkte dieser Woche aus Ecken, die man nicht mehr hält
  profil     jsonb,                           -- der Online-Spielstand dieser Runde
  bei        timestamptz not null default now(),
  gesehen    timestamptz not null default now(),
  nacht_at   timestamptz,
  tat_at     timestamptz,
  tat_start  timestamptz,
  tat_summe  int not null default 0,
  verfall_at timestamptz,
  primary key (code, name)
);
create table if not exists public.rk_ecken (
  code      text not null references public.rk_runden(code) on delete cascade,
  ecke      text not null,
  viertel   text not null,
  wem       text references public.saves(name) on delete set null,      -- leer = gehört der Bande des Viertels
  zuhause   boolean not null default false,
  halt      int not null default 100 check (halt between 0 and 100),
  wackelt   timestamptz,                      -- seit wann sie wackelt; nach der Frist fällt sie an den Angreifer
  angreifer text,
  schutz    timestamptz,                      -- bis wann sie nach einer Übernahme nicht angegriffen werden kann
  seit      timestamptz not null default now(),
  laeufer   boolean not null default false,
  aufpasser int not null default 0,
  kasse_at  timestamptz,
  primary key (code, ecke)
);
create table if not exists public.rk_log (
  id   bigserial primary key,
  code text not null references public.rk_runden(code) on delete cascade,
  at   timestamptz not null default now(),
  wer  text, art text not null, ecke text, ziel text, wert int
);
create table if not exists public.rk_versuche (
  name text primary key references public.saves(name) on delete cascade,
  n    int not null default 0,
  seit timestamptz not null default now()
);
create index if not exists rk_log_code on public.rk_log (code, id);
create index if not exists rk_spieler_name on public.rk_spieler (name);

alter table public.rk_runden enable row level security;
alter table public.rk_spieler enable row level security;
alter table public.rk_ecken enable row level security;
alter table public.rk_log enable row level security;
alter table public.rk_versuche enable row level security;
revoke all on public.rk_runden, public.rk_spieler, public.rk_ecken, public.rk_log, public.rk_versuche from anon, authenticated;

-- Die Zahlen einer neuen Runde. Eine bestehende Runde behält ihre, bis man sie in rk_runden.regeln ändert.
create or replace function public.rk_regeln()
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'max', 8,             -- Spieler je Runde
    'fall_h', 24,         -- so lange wackelt eine Ecke, bevor sie fällt
    'schutz_h', 24,       -- Schutz einer frisch übernommenen Ecke
    'welpen', 3,          -- so viele Online-Nächte ist ein neuer Spieler geschützt
    'halten', 50,         -- Stärke nach einer erfolgreichen Verteidigung
    'erwischt', 25,       -- so viel erholt sich eine Ecke, wenn der Angreifer erwischt wird
    'treffer', 8,         -- höchstens so viel Stärke kostet ein einzelner Treffer
    'treffer_10min', 80,  -- und so viel insgesamt in zehn Minuten
    'inaktiv_t', 7)       -- nach so vielen Tagen ohne Spiel fallen Ecken nach und nach an die Banden zurück
$$;
create or replace function public.rk_zahl(j jsonb, k text)
returns numeric language sql immutable as $$
  select case when jsonb_typeof(j->k) = 'number' then (j->>k)::numeric else (public.rk_regeln()->>k)::numeric end
$$;
-- Der letzte Sonntag 20 Uhr (Berliner Zeit) vor einem Zeitpunkt
create or replace function public.rk_woche(t timestamptz)
returns timestamptz language sql stable as $$
  select (date_trunc('week', (t at time zone 'Europe/Berlin') - interval '6 days 20 hours') + interval '6 days 20 hours') at time zone 'Europe/Berlin'
$$;
create or replace function public.rk_sek(t timestamptz)
returns bigint language sql immutable as $$ select extract(epoch from t)::bigint $$;

-- Name + PIN prüfen, zurück kommt der Name in seiner gespeicherten Schreibweise
create or replace function public.rk_wer(p_name text, p_pin text, out st text, out nm text)
language plpgsql security definer set search_path = public, extensions as $$
begin
  st := public.schnee_check(p_name, p_pin);
  if st = 'ok' then select name into nm from public.saves where lower(name) = lower(trim(p_name)); end if;
end $$;

-- Wechselt eine Ecke den Besitzer, bekommt der alte seine Stunden dieser Woche gutgeschrieben
create or replace function public.rk_gutschrift(p_code text, p_ecke text, p_t timestamptz)
returns void language sql security definer set search_path = public as $$
  update public.rk_spieler s set punkte = s.punkte + greatest(0, extract(epoch from (p_t - greatest(e.seit, r.woche))) / 3600)
  from public.rk_ecken e, public.rk_runden r
  where e.code = p_code and e.ecke = p_ecke and r.code = p_code and s.code = p_code and s.name = e.wem
$$;

-- Holt nach, was seit dem letzten Aufruf fällig wurde: gefallene Ecken, Wochenwertung, Verfall bei langer Pause
create or replace function public.rk_abgleich(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.rk_runden; e public.rk_ecken; s record; t timestamptz := now(); f timestamptz; b timestamptz; n int := 0; v_pate text; v_p numeric; x text;
begin
  select * into r from public.rk_runden where code = p_code for update;
  if not found then return; end if;
  loop
    n := n + 1; exit when n > 300;
    b := public.rk_woche(r.woche + interval '7 days 12 hours');
    select * into e from public.rk_ecken where code = p_code and wackelt is not null order by wackelt limit 1;
    f := case when found then e.wackelt + make_interval(hours => public.rk_zahl(r.regeln, 'fall_h')::int) end;
    if f is not null and f <= t and f <= b then
      if exists (select 1 from public.rk_spieler where code = p_code and name = e.angreifer) then
        perform public.rk_gutschrift(p_code, e.ecke, f);
        update public.rk_ecken set wem = e.angreifer, halt = 100, wackelt = null, angreifer = null, seit = f, laeufer = false, aufpasser = 0, kasse_at = null,
          schutz = f + make_interval(hours => public.rk_zahl(r.regeln, 'schutz_h')::int) where code = p_code and ecke = e.ecke;
        insert into public.rk_log (code, at, wer, art, ecke, ziel) values (p_code, f, e.angreifer, 'faellt', e.ecke, e.wem);
      else
        update public.rk_ecken set wackelt = null, angreifer = null, halt = public.rk_zahl(r.regeln, 'halten')::int where code = p_code and ecke = e.ecke;
      end if;
    elsif b <= t then
      select q.name, q.p into v_pate, v_p from (
        select sp.name, sp.bei, sp.punkte + coalesce((select sum(greatest(0, extract(epoch from (b - greatest(k.seit, r.woche))) / 3600)) from public.rk_ecken k where k.code = p_code and k.wem = sp.name), 0) as p
        from public.rk_spieler sp where sp.code = p_code) q order by q.p desc, q.bei limit 1;
      update public.rk_runden set pate = v_pate, pate_bis = b + interval '7 days', woche = b where code = p_code;
      update public.rk_spieler set punkte = 0 where code = p_code;
      if v_pate is not null then insert into public.rk_log (code, at, wer, art, wert) values (p_code, b, v_pate, 'pate', round(v_p)::int); end if;
      r.woche := b;
    else exit;
    end if;
  end loop;
  for s in select name from public.rk_spieler where code = p_code and gesehen < t - make_interval(days => public.rk_zahl(r.regeln, 'inaktiv_t')::int) and (verfall_at is null or verfall_at < t - interval '1 day') loop
    select ecke into x from public.rk_ecken where code = p_code and wem = s.name and not zuhause and wackelt is null order by halt, seit limit 1;
    if found then
      perform public.rk_gutschrift(p_code, x, t);
      update public.rk_ecken set wem = null, halt = 100, schutz = null, seit = t, laeufer = false, aufpasser = 0, kasse_at = null where code = p_code and ecke = x;
      insert into public.rk_log (code, at, wer, art, ecke) values (p_code, t, s.name, 'verfall', x);
    end if;
    update public.rk_spieler set verfall_at = t where code = p_code and name = s.name;
  end loop;
  delete from public.rk_log where code = p_code and id <= (select id from public.rk_log where code = p_code order by id desc offset 200 limit 1);
end $$;

-- Der Stand einer Runde, wie ihn das Spiel abfragt
create or replace function public.rk_bild(p_code text, p_seit bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'now', public.rk_sek(now()),
    'runde', (select jsonb_build_object('code', r.code, 'titel', r.titel, 'chef', r.chef, 'regeln', r.regeln, 'woche', public.rk_sek(r.woche), 'pate', case when r.pate_bis > now() then r.pate end) from public.rk_runden r where r.code = p_code),
    'spieler', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'farbe', s.farbe, 'car', s.car, 'home', s.home, 'naechte', s.naechte, 'gesehen', public.rk_sek(s.gesehen),
        'punkte', round(s.punkte + coalesce((select sum(greatest(0, extract(epoch from (now() - greatest(k.seit, r.woche))) / 3600)) from public.rk_ecken k where k.code = p_code and k.wem = s.name), 0), 1)) order by s.bei)
      from public.rk_spieler s join public.rk_runden r on r.code = s.code where s.code = p_code), '[]'::jsonb),
    'ecken', coalesce((select jsonb_agg(jsonb_build_object('e', k.ecke, 'o', k.wem, 'z', k.zuhause, 'h', k.halt, 'w', public.rk_sek(k.wackelt), 'a', k.angreifer, 's', case when k.schutz > now() then public.rk_sek(k.schutz) end) order by k.ecke)
      from public.rk_ecken k where k.code = p_code), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.id) from (select id, public.rk_sek(at) as at, wer, art, ecke, ziel, wert from public.rk_log where code = p_code and id > coalesce(p_seit, 0) order by id desc limit 40) l), '[]'::jsonb))
$$;

-- Einen Spieler in eine Runde setzen: gibt den Grund zurück, wenn es nicht geht, sonst nichts
create or replace function public.rk_rein(p_code text, p_nm text, p_home text, p_car text)
returns text language plpgsql security definer set search_path = public as $$
declare r public.rk_runden; f int;
begin
  if exists (select 1 from public.rk_spieler where code = p_code and name = p_nm) then return null; end if;
  select * into r from public.rk_runden where code = p_code;
  if (select count(*) from public.rk_spieler where code = p_code) >= public.rk_zahl(r.regeln, 'max') then return 'voll'; end if;
  if (select count(*) from public.rk_spieler where name = p_nm) >= 5 then return 'zu_viele'; end if;
  if not exists (select 1 from public.rk_ecken where code = p_code and ecke = p_home and wem is null) then return 'besetzt'; end if;
  select min(g) into f from generate_series(0, 7) g where g not in (select farbe from public.rk_spieler where code = p_code);
  if f is null then return 'voll'; end if;
  insert into public.rk_spieler (code, name, farbe, car, home) values (p_code, p_nm, f, case when p_car ~ '^[a-z0-9_-]{1,20}$' then p_car else 'taxi' end, p_home);
  update public.rk_ecken set wem = p_nm, zuhause = true, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now() where code = p_code and ecke = p_home;
  insert into public.rk_log (code, wer, art, ecke) values (p_code, p_nm, 'neu', p_home);
  return null;
end $$;

-- Neue Runde gründen. p_karte: [{e: 'helmi', v: 'helm'}, …], p_home: die eigene Ecke, die einem niemand nehmen kann
create or replace function public.rk_neu(p_name text, p_pin text, p_titel text, p_karte jsonb, p_home text, p_car text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text; i int := 0; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; ti text := trim(coalesce(p_titel, '')); er text;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if ti !~ '^[A-Za-z0-9ÄÖÜäöüß ._!?-]{1,30}$' then return jsonb_build_object('err', 'titel'); end if;
  if jsonb_typeof(p_karte) <> 'array' or jsonb_array_length(p_karte) not between 4 and 40 or octet_length(p_karte::text) > 4000 then return jsonb_build_object('err', 'karte'); end if;
  if exists (select 1 from jsonb_array_elements(p_karte) x where jsonb_typeof(x) <> 'object' or coalesce(x->>'e', '') !~ '^[a-z0-9]{2,12}$' or coalesce(x->>'v', '') !~ '^[a-z0-9]{2,12}$')
    or (select count(distinct x->>'e') from jsonb_array_elements(p_karte) x) <> jsonb_array_length(p_karte) then return jsonb_build_object('err', 'karte'); end if;
  if not exists (select 1 from jsonb_array_elements(p_karte) x where x->>'e' = p_home) then return jsonb_build_object('err', 'besetzt'); end if;
  if (select count(*) from public.rk_spieler where name = w.nm) >= 5 or (select count(*) from public.rk_runden where chef = w.nm and at > now() - interval '1 day') >= 5 then return jsonb_build_object('err', 'zu_viele'); end if;
  loop
    c := ''; for j in 1..5 loop c := c || substr(abc, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.rk_runden where code = c);
    i := i + 1; if i > 30 then return jsonb_build_object('err', 'spaeter'); end if;
  end loop;
  insert into public.rk_runden (code, titel, chef, karte, regeln, woche) values (c, ti, w.nm, p_karte, public.rk_regeln(), public.rk_woche(now()));
  insert into public.rk_ecken (code, ecke, viertel) select c, x->>'e', x->>'v' from jsonb_array_elements(p_karte) x;
  er := public.rk_rein(c, w.nm, p_home, p_car);
  if er is not null then delete from public.rk_runden where code = c; return jsonb_build_object('err', er); end if;
  return public.rk_bild(c, 0) || jsonb_build_object('ok', true, 'ich', w.nm);
end $$;

-- Einer Runde beitreten. Ohne p_home kommt nur der Stand zurück, damit man sich eine freie Ecke als Zuhause aussuchen kann.
create or replace function public.rk_bei(p_name text, p_pin text, p_code text, p_home text, p_car text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); v public.rk_versuche; er text; drin boolean;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into v from public.rk_versuche where name = w.nm;
  if found and v.n >= 10 and v.seit > now() - interval '1 hour' then return jsonb_build_object('err', 'gesperrt'); end if;
  if not exists (select 1 from public.rk_runden where code = c) then
    insert into public.rk_versuche (name, n) values (w.nm, 1)
      on conflict (name) do update set n = case when rk_versuche.seit > now() - interval '1 hour' then rk_versuche.n + 1 else 1 end, seit = case when rk_versuche.seit > now() - interval '1 hour' then rk_versuche.seit else now() end;
    return jsonb_build_object('err', 'unbekannt');
  end if;
  perform public.rk_abgleich(c);
  drin := exists (select 1 from public.rk_spieler where code = c and name = w.nm);
  if not drin and coalesce(p_home, '') = '' then return public.rk_bild(c, 0) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', true); end if;
  er := public.rk_rein(c, w.nm, p_home, p_car);
  if er is not null then return jsonb_build_object('err', er); end if;
  return public.rk_bild(c, 0) || jsonb_build_object('ok', true, 'ich', w.nm);
end $$;

-- Der Stand der Runde. Das Spiel fragt ihn alle 20 bis 30 Sekunden ab. p_seit: die letzte Meldung, die man schon kennt.
create or replace function public.rk_stand(p_name text, p_pin text, p_code text, p_seit bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, '')));
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.rk_spieler set gesehen = now(), verfall_at = null where code = c and name = w.nm;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  perform public.rk_abgleich(c);
  return public.rk_bild(c, p_seit) || jsonb_build_object('ok', true, 'ich', w.nm);
end $$;

-- Die eigenen Runden, für den Startbildschirm
create or replace function public.rk_meine(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  return jsonb_build_object('ok', true, 'ich', w.nm, 'runden', coalesce((
    select jsonb_agg(jsonb_build_object('code', r.code, 'titel', r.titel, 'spieler', (select count(*) from public.rk_spieler x where x.code = r.code),
      'ecken', (select count(*) from public.rk_ecken k where k.code = r.code and k.wem = w.nm), 'wackelt', (select count(*) from public.rk_ecken k where k.code = r.code and k.wem = w.nm and k.wackelt is not null)) order by s.gesehen desc)
    from public.rk_spieler s join public.rk_runden r on r.code = s.code where s.name = w.nm), '[]'::jsonb));
end $$;

-- Eine fremde Ecke schwächen (liefern, Läufer abziehen). Bei null: Ecken der Banden gehören sofort dir,
-- Ecken von Mitspielern wackeln erst und fallen nach der Frist, wenn sie niemand verteidigt.
create or replace function public.rk_treffer(p_name text, p_pin text, p_code text, p_ecke text, p_d int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); r public.rk_runden; s public.rk_spieler; g public.rk_spieler; e public.rk_ecken; d int; h int; t timestamptz := now(); art text := 'treffer';
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.rk_spieler where code = c and name = w.nm;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  perform public.rk_abgleich(c);
  select * into r from public.rk_runden where code = c;
  select * into e from public.rk_ecken where code = c and ecke = p_ecke for update;
  if not found then return jsonb_build_object('err', 'ecke'); end if;
  if e.wem = w.nm then return jsonb_build_object('err', 'eigen'); end if;
  if e.zuhause then return jsonb_build_object('err', 'zuhause'); end if;
  if e.wackelt is not null then return jsonb_build_object('err', 'wackelt', 'a', e.angreifer); end if;
  if e.schutz is not null and e.schutz > t then return jsonb_build_object('err', 'schutz', 's', public.rk_sek(e.schutz)); end if;
  if e.wem is not null then
    if s.naechte < public.rk_zahl(r.regeln, 'welpen') then return jsonb_build_object('err', 'selbst_welpe'); end if;
    select * into g from public.rk_spieler where code = c and name = e.wem;
    if g.naechte < public.rk_zahl(r.regeln, 'welpen') then return jsonb_build_object('err', 'welpe'); end if;
  end if;
  if s.tat_at is not null and s.tat_at > t - interval '2 seconds' then return jsonb_build_object('err', 'zu_schnell'); end if;
  d := least(greatest(coalesce(p_d, 0), 1), public.rk_zahl(r.regeln, 'treffer')::int);
  if s.tat_start is null or s.tat_start < t - interval '10 minutes' then s.tat_start := t; s.tat_summe := 0; end if;
  if s.tat_summe + d > public.rk_zahl(r.regeln, 'treffer_10min') then return jsonb_build_object('err', 'zu_schnell'); end if;
  update public.rk_spieler set tat_at = t, tat_start = s.tat_start, tat_summe = s.tat_summe + d where code = c and name = w.nm;
  h := greatest(0, e.halt - d);
  if h = 0 and e.wem is null then
    update public.rk_ecken set wem = w.nm, halt = 100, seit = t, schutz = t + make_interval(hours => public.rk_zahl(r.regeln, 'schutz_h')::int), laeufer = false, aufpasser = 0, kasse_at = null where code = c and ecke = p_ecke;
    insert into public.rk_log (code, wer, art, ecke) values (c, w.nm, 'nimmt', p_ecke);
    art := 'nimmt';
  elsif h = 0 and exists (select 1 from public.rk_ecken where code = c and wem = e.wem and angreifer = w.nm and wackelt is not null) then
    update public.rk_ecken set halt = 1 where code = c and ecke = p_ecke;       -- beim selben Gegner wackelt immer nur eine Ecke
    art := 'eine_reicht';
  elsif h = 0 then
    update public.rk_ecken set halt = 0, wackelt = t, angreifer = w.nm where code = c and ecke = p_ecke;
    insert into public.rk_log (code, wer, art, ecke, ziel) values (c, w.nm, 'wackelt', p_ecke, e.wem);
    art := 'wackelt';
  else
    update public.rk_ecken set halt = h where code = c and ecke = p_ecke;
  end if;
  return public.rk_bild(c, null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'art', art);
end $$;

-- Die eigene wackelnde Ecke verteidigen (im Spiel: rechtzeitig an der roten Säule sein)
create or replace function public.rk_halten(p_name text, p_pin text, p_code text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); r public.rk_runden; e public.rk_ecken;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.rk_spieler set gesehen = now() where code = c and name = w.nm;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  perform public.rk_abgleich(c);
  select * into r from public.rk_runden where code = c;
  select * into e from public.rk_ecken where code = c and ecke = p_ecke and wem = w.nm and wackelt is not null for update;
  if not found then return jsonb_build_object('err', 'zu_spaet'); end if;
  update public.rk_ecken set halt = public.rk_zahl(r.regeln, 'halten')::int, wackelt = null, angreifer = null where code = c and ecke = p_ecke;
  insert into public.rk_log (code, wer, art, ecke, ziel) values (c, w.nm, 'haelt', p_ecke, e.angreifer);
  return public.rk_bild(c, null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm);
end $$;

-- Der Angreifer wurde in einer fremden Ecke erwischt: die Ecke erholt sich
create or replace function public.rk_erwischt(p_name text, p_pin text, p_code text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); r public.rk_runden; e public.rk_ecken;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.rk_spieler where code = c and name = w.nm) then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.rk_runden where code = c;
  select * into e from public.rk_ecken where code = c and ecke = p_ecke for update;
  if not found or e.wem is not distinct from w.nm then return jsonb_build_object('err', 'ecke'); end if;
  if e.wackelt is null and e.halt < 100 then
    update public.rk_ecken set halt = least(100, e.halt + public.rk_zahl(r.regeln, 'erwischt')::int) where code = c and ecke = p_ecke;
    if e.wem is not null then insert into public.rk_log (code, wer, art, ecke, ziel) values (c, w.nm, 'erwischt', p_ecke, e.wem); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Online-Spielstand dieser Runde sichern (höchstens 60 KB). p_nacht: eine Nacht ist zu Ende gespielt.
create or replace function public.rk_sichern(p_name text, p_pin text, p_code text, p_profil jsonb, p_nacht boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); n int;
begin
  if jsonb_typeof(p_profil) <> 'object' or octet_length(p_profil::text) > 60000 then return jsonb_build_object('err', 'zu_gross'); end if;
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.rk_spieler set profil = p_profil, gesehen = now(),
    naechte = naechte + case when coalesce(p_nacht, false) and (nacht_at is null or nacht_at < now() - interval '6 minutes') then 1 else 0 end,
    nacht_at = case when coalesce(p_nacht, false) and (nacht_at is null or nacht_at < now() - interval '6 minutes') then now() else nacht_at end,
    car = case when p_profil->>'car' ~ '^[a-z0-9_-]{1,20}$' then p_profil->>'car' else car end
    where code = c and name = w.nm returning naechte into n;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  return jsonb_build_object('ok', true, 'naechte', n);
end $$;

create or replace function public.rk_laden(p_name text, p_pin text, p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); s public.rk_spieler;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.rk_spieler where code = c and name = w.nm;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  return jsonb_build_object('ok', true, 'profil', s.profil, 'naechte', s.naechte);
end $$;

-- Eine Runde verlassen. Wer sie gegründet hat, kann auch andere hinausbitten. Die Ecken gehen an die Banden zurück.
create or replace function public.rk_raus(p_name text, p_pin text, p_code text, p_wen text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; c text := upper(trim(coalesce(p_code, ''))); r public.rk_runden; x text;
begin
  select * into w from public.rk_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into r from public.rk_runden where code = c for update;
  if not found or not exists (select 1 from public.rk_spieler where code = c and name = w.nm) then return jsonb_build_object('err', 'fremd'); end if;
  select name into x from public.rk_spieler where code = c and lower(name) = lower(trim(coalesce(p_wen, w.nm)));
  if x is null or (x <> w.nm and r.chef is distinct from w.nm) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.rk_abgleich(c);
  update public.rk_ecken set wem = null, zuhause = false, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), laeufer = false, aufpasser = 0, kasse_at = null where code = c and wem = x;
  update public.rk_ecken set wackelt = null, angreifer = null, halt = public.rk_zahl(r.regeln, 'halten')::int where code = c and angreifer = x;
  delete from public.rk_spieler where code = c and name = x;
  if not exists (select 1 from public.rk_spieler where code = c) then delete from public.rk_runden where code = c; return jsonb_build_object('ok', true, 'aus', true); end if;
  insert into public.rk_log (code, wer, art) values (c, x, 'raus');
  if r.chef is not distinct from x then update public.rk_runden set chef = (select name from public.rk_spieler where code = c order by bei limit 1) where code = c; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.rk_regeln(), public.rk_zahl(jsonb, text), public.rk_woche(timestamptz), public.rk_sek(timestamptz), public.rk_wer(text, text), public.rk_gutschrift(text, text, timestamptz),
  public.rk_abgleich(text), public.rk_bild(text, bigint), public.rk_rein(text, text, text, text) from public, anon, authenticated;
revoke all on function public.rk_neu(text, text, text, jsonb, text, text), public.rk_bei(text, text, text, text, text), public.rk_stand(text, text, text, bigint), public.rk_meine(text, text),
  public.rk_treffer(text, text, text, text, int), public.rk_halten(text, text, text, text), public.rk_erwischt(text, text, text, text), public.rk_sichern(text, text, text, jsonb, boolean),
  public.rk_laden(text, text, text), public.rk_raus(text, text, text, text) from public;
grant execute on function public.rk_neu(text, text, text, jsonb, text, text), public.rk_bei(text, text, text, text, text), public.rk_stand(text, text, text, bigint), public.rk_meine(text, text),
  public.rk_treffer(text, text, text, text, int), public.rk_halten(text, text, text, text), public.rk_erwischt(text, text, text, text), public.rk_sichern(text, text, text, jsonb, boolean),
  public.rk_laden(text, text, text), public.rk_raus(text, text, text, text) to anon, authenticated;

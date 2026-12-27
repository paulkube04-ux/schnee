-- Schneetreiben: Clankrieg. Eine gemeinsame Stadt mit 19 Revieren, um die sich Clans aus höchstens drei Leuten streiten.
-- Braucht supabase-setup.sql (Konten mit Name + PIN). Berührt den Revierkampf (rk_…) und die Spielstände nicht.
-- Einmal komplett in Supabase einfügen: SQL Editor → New query → einfügen → Run. Erneutes Ausführen schadet nicht.
--
-- Niemand darf die Tabellen direkt lesen oder schreiben. Alles läuft über die Funktionen unten,
-- die Name + PIN prüfen und die Regeln durchsetzen.
--
-- Die Regeln in einem Satz: Ein Revier gehört dem, der es für seinen Clan geholt hat (dem Boss). Reviere der Banden fallen
-- sofort, Reviere anderer Clans wackeln erst und fallen nach 24 Stunden, wenn weder der Boss noch sein Clan sie verteidigt.

create table if not exists public.ck_stadt (
  id        int primary key default 1 check (id = 1),      -- es gibt genau eine Stadt
  regeln    jsonb not null,                   -- die Zahlen (siehe ck_regeln), lassen sich hier ändern
  woche     timestamptz not null,             -- Beginn der laufenden Wertungswoche (Sonntag 20 Uhr, Berliner Zeit)
  krone     text,                             -- der Clan der letzten Woche
  krone_bis timestamptz,
  at        timestamptz not null default now()
);
create table if not exists public.ck_clans (
  id    bigserial primary key,
  name  text not null check (length(name) between 2 and 14),
  farbe int not null check (farbe between 0 and 7),
  chef  text references public.saves(name) on delete set null,
  at    timestamptz not null default now()
);
create unique index if not exists ck_clans_name on public.ck_clans (lower(name));
create table if not exists public.ck_spieler (
  name       text primary key references public.saves(name) on delete cascade,
  nr         int not null unique check (nr between 0 and 98),      -- die Nummer, unter der man live zu sehen ist
  clan       bigint references public.ck_clans(id) on delete set null,
  car        text not null default 'taxi',
  naechte    int not null default 0,          -- gespielte Online-Nächte
  punkte     numeric not null default 0,      -- Punkte dieser Woche aus Revieren, die man nicht mehr hält
  profil     jsonb,                           -- der Online-Spielstand
  bei        timestamptz not null default now(),
  gesehen    timestamptz not null default now(),
  nacht_at   timestamptz,
  tat_at     timestamptz,
  tat_start  timestamptz,
  tat_summe  int not null default 0,
  verfall_at timestamptz
);
create table if not exists public.ck_ecken (
  ecke      text primary key,
  viertel   text not null,
  wem       text references public.saves(name) on delete set null,      -- der Boss; leer = gehört der Bande des Viertels
  halt      int not null default 100 check (halt between 0 and 100),
  wackelt   timestamptz,                      -- seit wann es wackelt; nach der Frist fällt es an den Angreifer
  angreifer text,
  schutz    timestamptz,                      -- bis wann es nach einer Übernahme nicht angegriffen werden kann
  seit      timestamptz not null default now()
);
-- Zweiter Schritt: jedes Revier hat eine Sicherheitsstufe (so viele Aufpasser hängen sich an einen Angreifer) und eine Kasse
alter table public.ck_ecken add column if not exists stufe int not null default 1 check (stufe between 1 and 3);
alter table public.ck_ecken add column if not exists kasse_at timestamptz;      -- wann die Kasse zuletzt geleert wurde
create table if not exists public.ck_log (
  id   bigserial primary key,
  at   timestamptz not null default now(),
  wer  text, art text not null, ecke text, ziel text, wert int
);
create index if not exists ck_spieler_clan on public.ck_spieler (clan);

alter table public.ck_stadt enable row level security;
alter table public.ck_clans enable row level security;
alter table public.ck_spieler enable row level security;
alter table public.ck_ecken enable row level security;
alter table public.ck_log enable row level security;
revoke all on public.ck_stadt, public.ck_clans, public.ck_spieler, public.ck_ecken, public.ck_log from anon, authenticated;

-- Die Zahlen. Die Stadt behält ihre, bis man sie in ck_stadt.regeln ändert.
create or replace function public.ck_regeln()
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'max', 60,            -- Spieler in der Stadt
    'clan_max', 3,        -- Leute je Clan
    'boss_max', 3,        -- so viele Reviere hält ein Boss höchstens
    'fall_h', 24,         -- so lange wackelt ein Revier, bevor es fällt
    'schutz_h', 24,       -- Schutz eines frisch übernommenen Reviers
    'welpen', 1,          -- so viele Online-Nächte greift ein neuer Spieler nur Banden an
    'halten', 50,         -- Stärke nach einer erfolgreichen Verteidigung
    'erwischt', 25,       -- so viel erholt sich ein Revier, wenn der Angreifer erwischt wird
    'treffer', 8,         -- höchstens so viel Stärke kostet ein einzelner Treffer
    'treffer_10min', 80,  -- und so viel insgesamt in zehn Minuten
    'inaktiv_t', 7,       -- nach so vielen Tagen ohne Spiel fallen Reviere nach und nach an die Banden zurück
    'kasse_h', 30,        -- so viele Euro wirft ein Revier pro Stunde für seinen Boss ab
    'kasse_max_h', 12,    -- mehr als so viele Stunden passen nicht in die Kasse: wer nicht abholt, verschenkt
    'beute', 50,          -- so viel Prozent der Kasse nimmt mit, wer das Revier zum Wackeln bringt
    'stufe2_eur', 500,    -- Preis der Sicherheitsstufe 2 (zwei Aufpasser)
    'stufe3_eur', 1200)   -- und der Stufe 3 (drei Aufpasser)
$$;
create or replace function public.ck_zahl(j jsonb, k text)
returns numeric language sql immutable as $$
  select case when jsonb_typeof(j->k) = 'number' then (j->>k)::numeric else (public.ck_regeln()->>k)::numeric end
$$;
-- Der letzte Sonntag 20 Uhr (Berliner Zeit) vor einem Zeitpunkt
create or replace function public.ck_woche(t timestamptz)
returns timestamptz language sql stable as $$
  select (date_trunc('week', (t at time zone 'Europe/Berlin') - interval '6 days 20 hours') + interval '6 days 20 hours') at time zone 'Europe/Berlin'
$$;
create or replace function public.ck_sek(t timestamptz)
returns bigint language sql immutable as $$ select extract(epoch from t)::bigint $$;

-- Was gerade in der Kasse eines Reviers liegt, und wie viele Sekunden davon gezählt werden
create or replace function public.ck_kasse_sek(e public.ck_ecken, r public.ck_stadt, t timestamptz)
returns numeric language sql stable as $$
  select case when e.wem is null then 0 else least(greatest(0, extract(epoch from (t - greatest(e.seit, coalesce(e.kasse_at, e.seit))))), public.ck_zahl(r.regeln, 'kasse_max_h') * 3600) end
$$;
create or replace function public.ck_kasse_eur(e public.ck_ecken, r public.ck_stadt, t timestamptz)
returns int language sql stable as $$
  select floor(public.ck_kasse_sek(e, r, t) / 3600 * public.ck_zahl(r.regeln, 'kasse_h'))::int
$$;

-- Die Stadt und ihre 19 Reviere: einmal angelegt, danach bleibt alles, wie es ist
insert into public.ck_stadt (id, regeln, woche) values (1, public.ck_regeln(), public.ck_woche(now())) on conflict (id) do nothing;
insert into public.ck_ecken (ecke, viertel) values
  ('mauer', 'gleim'), ('falk', 'gleim'), ('jahn', 'gleim'), ('arnim', 'gleim'),
  ('helmi', 'helm'), ('gethse', 'helm'), ('humann', 'helm'), ('sbahn', 'helm'),
  ('kultur', 'kolle'), ('oder', 'kolle'), ('zion', 'kolle'), ('kollwitz', 'kolle'), ('wasser', 'kolle'), ('teuto', 'kolle'),
  ('thael', 'boetz'), ('froebel', 'boetz'), ('wins', 'boetz'), ('arns', 'boetz'), ('fhain', 'boetz')
on conflict (ecke) do nothing;

-- Name + PIN prüfen, zurück kommt der Name in seiner gespeicherten Schreibweise
create or replace function public.ck_wer(p_name text, p_pin text, out st text, out nm text)
language plpgsql security definer set search_path = public, extensions as $$
begin
  st := public.schnee_check(p_name, p_pin);
  if st = 'ok' then select name into nm from public.saves where lower(name) = lower(trim(p_name)); end if;
end $$;

-- Wechselt ein Revier den Boss, bekommt der alte seine Stunden dieser Woche gutgeschrieben
create or replace function public.ck_gutschrift(p_ecke text, p_t timestamptz)
returns void language sql security definer set search_path = public as $$
  update public.ck_spieler s set punkte = s.punkte + greatest(0, extract(epoch from (p_t - greatest(e.seit, r.woche))) / 3600)
  from public.ck_ecken e, public.ck_stadt r
  where e.ecke = p_ecke and r.id = 1 and s.name = e.wem
$$;

-- Holt nach, was seit dem letzten Aufruf fällig wurde: gefallene Reviere, Wochenwertung, Verfall bei langer Pause
create or replace function public.ck_abgleich()
returns void language plpgsql security definer set search_path = public as $$
declare r public.ck_stadt; e public.ck_ecken; s record; t timestamptz := now(); f timestamptz; b timestamptz; n int := 0; v_clan text; v_p numeric; x text;
begin
  select * into r from public.ck_stadt where id = 1 for update;
  if not found then return; end if;
  loop
    n := n + 1; exit when n > 300;
    b := public.ck_woche(r.woche + interval '7 days 12 hours');
    select * into e from public.ck_ecken where wackelt is not null order by wackelt limit 1;
    f := case when found then e.wackelt + make_interval(hours => public.ck_zahl(r.regeln, 'fall_h')::int) end;
    if f is not null and f <= t and f <= b then
      if exists (select 1 from public.ck_spieler where name = e.angreifer and clan is not null)
         and (select count(*) from public.ck_ecken where wem = e.angreifer) < public.ck_zahl(r.regeln, 'boss_max') then
        perform public.ck_gutschrift(e.ecke, f);
        update public.ck_ecken set wem = e.angreifer, halt = 100, wackelt = null, angreifer = null, seit = f, stufe = 1, kasse_at = null,
          schutz = f + make_interval(hours => public.ck_zahl(r.regeln, 'schutz_h')::int) where ecke = e.ecke;
        insert into public.ck_log (at, wer, art, ecke, ziel) values (f, e.angreifer, 'faellt', e.ecke, e.wem);
      else
        update public.ck_ecken set wackelt = null, angreifer = null, halt = public.ck_zahl(r.regeln, 'halten')::int where ecke = e.ecke;
      end if;
    elsif b <= t then
      select q.name, q.p into v_clan, v_p from (
        select c.name, c.at, coalesce(sum(sp.punkte + coalesce((select sum(greatest(0, extract(epoch from (b - greatest(k.seit, r.woche))) / 3600)) from public.ck_ecken k where k.wem = sp.name), 0)), 0) as p
        from public.ck_clans c join public.ck_spieler sp on sp.clan = c.id group by c.id, c.name, c.at) q where q.p > 0 order by q.p desc, q.at limit 1;
      update public.ck_stadt set krone = v_clan, krone_bis = b + interval '7 days', woche = b where id = 1;
      update public.ck_spieler set punkte = 0;
      if v_clan is not null then insert into public.ck_log (at, wer, art, wert) values (b, v_clan, 'krone', round(v_p)::int); end if;
      r.woche := b;
    else exit;
    end if;
  end loop;
  for s in select name from public.ck_spieler where gesehen < t - make_interval(days => public.ck_zahl(r.regeln, 'inaktiv_t')::int) and (verfall_at is null or verfall_at < t - interval '1 day') loop
    select ecke into x from public.ck_ecken where wem = s.name and wackelt is null order by halt, seit limit 1;
    if found then
      perform public.ck_gutschrift(x, t);
      update public.ck_ecken set wem = null, halt = 100, schutz = null, seit = t, stufe = 1, kasse_at = null where ecke = x;
      insert into public.ck_log (at, wer, art, ecke) values (t, s.name, 'verfall', x);
    end if;
    update public.ck_spieler set verfall_at = t where name = s.name;
  end loop;
  delete from public.ck_log where id <= (select id from public.ck_log order by id desc offset 300 limit 1);
end $$;

-- Der Stand der Stadt, wie ihn das Spiel abfragt
create or replace function public.ck_bild(p_seit bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'now', public.ck_sek(now()),
    'runde', (select jsonb_build_object('code', 'STADT', 'titel', 'Prenzlauer Berg', 'regeln', public.ck_regeln() || r.regeln, 'woche', public.ck_sek(r.woche), 'pate', case when r.krone_bis > now() then r.krone end) from public.ck_stadt r where r.id = 1),
    'clans', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'farbe', c.farbe, 'chef', c.chef, 'n', (select count(*) from public.ck_spieler x where x.clan = c.id)) order by c.at) from public.ck_clans c), '[]'::jsonb),
    'spieler', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'farbe', s.nr, 'clan', s.clan, 'car', s.car, 'naechte', s.naechte, 'gesehen', public.ck_sek(s.gesehen),
        'punkte', round(s.punkte + coalesce((select sum(greatest(0, extract(epoch from (now() - greatest(k.seit, r.woche))) / 3600)) from public.ck_ecken k where k.wem = s.name), 0), 1)) order by s.bei)
      from public.ck_spieler s join public.ck_stadt r on r.id = 1), '[]'::jsonb),
    'ecken', coalesce((select jsonb_agg(jsonb_build_object('e', k.ecke, 'o', k.wem, 'h', k.halt, 'w', public.ck_sek(k.wackelt), 'a', k.angreifer, 's', case when k.schutz > now() then public.ck_sek(k.schutz) end,
        'st', k.stufe, 'k', case when k.wem is not null then public.ck_sek(greatest(k.seit, coalesce(k.kasse_at, k.seit))) end) order by k.ecke)
      from public.ck_ecken k), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.id) from (select id, public.ck_sek(at) as at, wer, art, ecke, ziel, wert from public.ck_log where id > coalesce(p_seit, 0) order by id desc limit 40) l), '[]'::jsonb))
$$;

-- Einen Spieler in die Stadt setzen (noch ohne Clan): gibt den Grund zurück, wenn es nicht geht, sonst nichts
create or replace function public.ck_rein(p_nm text, p_car text)
returns text language plpgsql security definer set search_path = public as $$
declare r public.ck_stadt; f int;
begin
  if exists (select 1 from public.ck_spieler where name = p_nm) then return null; end if;
  select * into r from public.ck_stadt where id = 1;
  if (select count(*) from public.ck_spieler) >= public.ck_zahl(r.regeln, 'max') then return 'stadt_voll'; end if;
  select min(g) into f from generate_series(0, 98) g where g not in (select nr from public.ck_spieler);
  if f is null then return 'stadt_voll'; end if;
  insert into public.ck_spieler (name, nr, car) values (p_nm, f, case when p_car ~ '^[a-z0-9_-]{1,20}$' then p_car else 'taxi' end);
  return null;
end $$;

-- Der Stand der Stadt. Das Spiel fragt ihn alle 20 bis 30 Sekunden ab. Wer noch keinen Clan hat, sieht ihn als Gast.
create or replace function public.ck_stand(p_name text, p_pin text, p_seit bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; drin boolean;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.ck_spieler set gesehen = now(), verfall_at = null where name = w.nm and clan is not null;
  drin := found;
  perform public.ck_abgleich();
  return public.ck_bild(p_seit) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', not drin);
end $$;

-- Einen Clan gründen. Er beginnt ohne Revier.
create or replace function public.ck_gruenden(p_name text, p_pin text, p_clan text, p_car text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; nm text := trim(regexp_replace(coalesce(p_clan, ''), '\s+', ' ', 'g')); er text; f int; v_id bigint;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if nm !~ '^[A-Za-z0-9ÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß ._!?-]{1,13}$' then return jsonb_build_object('err', 'clan_name'); end if;
  perform 1 from public.ck_stadt where id = 1 for update;
  if exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'im_clan'); end if;
  if exists (select 1 from public.ck_clans where lower(name) = lower(nm)) then return jsonb_build_object('err', 'clan_vergeben'); end if;
  if (select count(*) from public.ck_clans where chef = w.nm and at > now() - interval '1 day') >= 5 then return jsonb_build_object('err', 'zu_viele'); end if;
  er := public.ck_rein(w.nm, p_car);
  if er is not null then return jsonb_build_object('err', er); end if;
  select min(g) into f from generate_series(0, 7) g where g not in (select farbe from public.ck_clans);
  if f is null then select count(*) % 8 into f from public.ck_clans; end if;
  insert into public.ck_clans (name, farbe, chef) values (nm, f, w.nm) returning id into v_id;
  update public.ck_spieler set clan = v_id, gesehen = now(), verfall_at = null where name = w.nm;
  insert into public.ck_log (wer, art, ziel) values (w.nm, 'clan_neu', nm);
  return public.ck_bild(0) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Einem Clan beitreten, solange dort ein Platz frei ist
create or replace function public.ck_beitreten(p_name text, p_pin text, p_clan bigint, p_car text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; c public.ck_clans; er text;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into r from public.ck_stadt where id = 1 for update;
  select * into c from public.ck_clans where id = p_clan;
  if not found then return jsonb_build_object('err', 'clan_weg'); end if;
  if exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'im_clan'); end if;
  if (select count(*) from public.ck_spieler where clan = c.id) >= public.ck_zahl(r.regeln, 'clan_max') then return jsonb_build_object('err', 'clan_voll'); end if;
  er := public.ck_rein(w.nm, p_car);
  if er is not null then return jsonb_build_object('err', er); end if;
  update public.ck_spieler set clan = c.id, gesehen = now(), verfall_at = null where name = w.nm;
  if c.chef is null then update public.ck_clans set chef = w.nm where id = c.id; end if;
  insert into public.ck_log (wer, art, ziel) values (w.nm, 'clan_bei', c.name);
  return public.ck_bild(0) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Ein fremdes Revier schwächen (liefern, Läufer abziehen). Bei null: Reviere der Banden gehören sofort dir,
-- Reviere anderer Clans wackeln erst und fallen nach der Frist, wenn sie niemand verteidigt.
create or replace function public.ck_treffer(p_name text, p_pin text, p_ecke text, p_d int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; g public.ck_spieler; e public.ck_ecken; d int; h int; t timestamptz := now(); art text := 'treffer'; voll boolean; sek numeric; beute int := 0;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found then return jsonb_build_object('err', 'ecke'); end if;
  if e.wem is not null then select * into g from public.ck_spieler where name = e.wem; end if;
  if e.wem = w.nm or (e.wem is not null and g.clan is not distinct from s.clan) then return jsonb_build_object('err', 'eigen'); end if;
  if e.wackelt is not null then return jsonb_build_object('err', 'wackelt', 'a', e.angreifer); end if;
  if e.schutz is not null and e.schutz > t then return jsonb_build_object('err', 'schutz', 's', public.ck_sek(e.schutz)); end if;
  if e.wem is not null and s.naechte < public.ck_zahl(r.regeln, 'welpen') then return jsonb_build_object('err', 'selbst_welpe'); end if;
  if s.tat_at is not null and s.tat_at > t - interval '2 seconds' then return jsonb_build_object('err', 'zu_schnell'); end if;
  d := least(greatest(coalesce(p_d, 0), 1), public.ck_zahl(r.regeln, 'treffer')::int);
  if s.tat_start is null or s.tat_start < t - interval '10 minutes' then s.tat_start := t; s.tat_summe := 0; end if;
  if s.tat_summe + d > public.ck_zahl(r.regeln, 'treffer_10min') then return jsonb_build_object('err', 'zu_schnell'); end if;
  update public.ck_spieler set tat_at = t, tat_start = s.tat_start, tat_summe = s.tat_summe + d where name = w.nm;
  h := greatest(0, e.halt - d);
  -- ein Boss hält nur so viele Reviere: was schon wackelt und an ihn fallen würde, zählt mit
  voll := (select count(*) from public.ck_ecken where wem = w.nm or (angreifer = w.nm and wackelt is not null)) >= public.ck_zahl(r.regeln, 'boss_max');
  if h = 0 and voll then
    update public.ck_ecken set halt = 1 where ecke = p_ecke;
    art := 'voll';
  elsif h = 0 and e.wem is null then
    update public.ck_ecken set wem = w.nm, halt = 100, seit = t, schutz = t + make_interval(hours => public.ck_zahl(r.regeln, 'schutz_h')::int) where ecke = p_ecke;
    insert into public.ck_log (wer, art, ecke) values (w.nm, 'nimmt', p_ecke);
    art := 'nimmt';
  elsif h = 0 and exists (select 1 from public.ck_ecken k join public.ck_spieler o on o.name = k.wem join public.ck_spieler a on a.name = k.angreifer
                          where k.wackelt is not null and o.clan is not distinct from g.clan and a.clan = s.clan) then
    update public.ck_ecken set halt = 1 where ecke = p_ecke;       -- beim selben Clan wackelt immer nur ein Revier
    art := 'eine_reicht';
  elsif h = 0 then
    -- wer ein Revier zum Wackeln bringt, nimmt einen Teil der Kasse mit; der Rest bleibt dem Boss
    sek := public.ck_kasse_sek(e, r, t) * public.ck_zahl(r.regeln, 'beute') / 100;
    beute := floor(sek / 3600 * public.ck_zahl(r.regeln, 'kasse_h'))::int;
    update public.ck_ecken set halt = 0, wackelt = t, angreifer = w.nm,
      kasse_at = t - make_interval(secs => (public.ck_kasse_sek(e, r, t) - sek)::double precision) where ecke = p_ecke;
    insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'wackelt', p_ecke, e.wem, beute);
    art := 'wackelt';
  else
    update public.ck_ecken set halt = h where ecke = p_ecke;
  end if;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'art', art, 'beute', beute);
end $$;

-- Ein wackelndes Revier des eigenen Clans verteidigen (im Spiel: rechtzeitig an der roten Säule sein)
create or replace function public.ck_halten(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.ck_spieler set gesehen = now() where name = w.nm and clan is not null returning * into s;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  select k.* into e from public.ck_ecken k join public.ck_spieler o on o.name = k.wem where k.ecke = p_ecke and o.clan = s.clan and k.wackelt is not null for update of k;
  if not found then return jsonb_build_object('err', 'zu_spaet'); end if;
  update public.ck_ecken set halt = public.ck_zahl(r.regeln, 'halten')::int, wackelt = null, angreifer = null where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'haelt', p_ecke, e.angreifer);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Der Angreifer wurde in einem fremden Revier erwischt: das Revier erholt sich
create or replace function public.ck_erwischt(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found or e.wem is not distinct from w.nm or exists (select 1 from public.ck_spieler o where o.name = e.wem and o.clan = s.clan) then return jsonb_build_object('err', 'ecke'); end if;
  if s.tat_at is not null and s.tat_at > now() - interval '2 seconds' then return jsonb_build_object('ok', true); end if;
  if e.wackelt is null and e.halt < 100 then
    update public.ck_ecken set halt = least(100, e.halt + public.ck_zahl(r.regeln, 'erwischt')::int) where ecke = p_ecke;
    if e.wem is not null then insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'erwischt', p_ecke, e.wem); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Der Boss holt ab, was in der Kasse seines Reviers liegt. Zurück kommt der Betrag, das Spiel schreibt ihn gut.
create or replace function public.ck_kasse(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; e public.ck_ecken; v int;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke and wem = w.nm for update;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  v := public.ck_kasse_eur(e, r, now());
  if v > 0 then update public.ck_ecken set kasse_at = now() where ecke = p_ecke; end if;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'eur', v);
end $$;

-- Der Boss baut die Sicherheit seines Reviers aus: eine Stufe mehr, ein Aufpasser mehr. Den Preis zieht das Spiel ab.
create or replace function public.ck_ausbau(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; e public.ck_ecken;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into e from public.ck_ecken where ecke = p_ecke and wem = w.nm for update;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  if e.stufe >= 3 then return jsonb_build_object('err', 'stufe_max'); end if;
  update public.ck_ecken set stufe = e.stufe + 1 where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, wert) values (w.nm, 'ausbau', p_ecke, e.stufe + 1);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'stufe', e.stufe + 1);
end $$;

-- Online-Spielstand sichern (höchstens 60 KB). p_nacht: eine Nacht ist zu Ende gespielt.
create or replace function public.ck_sichern(p_name text, p_pin text, p_profil jsonb, p_nacht boolean)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; n int;
begin
  if jsonb_typeof(p_profil) <> 'object' or octet_length(p_profil::text) > 60000 then return jsonb_build_object('err', 'zu_gross'); end if;
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.ck_spieler set profil = p_profil, gesehen = now(),
    naechte = naechte + case when coalesce(p_nacht, false) and (nacht_at is null or nacht_at < now() - interval '6 minutes') then 1 else 0 end,
    nacht_at = case when coalesce(p_nacht, false) and (nacht_at is null or nacht_at < now() - interval '6 minutes') then now() else nacht_at end,
    car = case when p_profil->>'car' ~ '^[a-z0-9_-]{1,20}$' then p_profil->>'car' else car end
    where name = w.nm returning naechte into n;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  return jsonb_build_object('ok', true, 'naechte', n);
end $$;

create or replace function public.ck_laden(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; s public.ck_spieler;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  return jsonb_build_object('ok', true, 'profil', s.profil, 'naechte', s.naechte);
end $$;

-- Den Clan verlassen. Wer ihn gegründet hat, kann auch andere hinausbitten. Die Reviere bleiben im Clan, solange dort
-- jemand Platz für sie hat, sonst gehen sie an die Banden zurück. Der Spielstand bleibt.
create or replace function public.ck_raus(p_name text, p_pin text, p_wen text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; c public.ck_clans; x text; k record; erbe text;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into r from public.ck_stadt where id = 1 for update;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into c from public.ck_clans where id = s.clan;
  select name into x from public.ck_spieler where clan = s.clan and lower(name) = lower(trim(coalesce(p_wen, w.nm)));
  if x is null or (x <> w.nm and c.chef is distinct from w.nm) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  for k in select ecke from public.ck_ecken where wem = x order by seit loop
    select o.name into erbe from public.ck_spieler o where o.clan = s.clan and o.name <> x
      and (select count(*) from public.ck_ecken q where q.wem = o.name) < public.ck_zahl(r.regeln, 'boss_max')
      order by (select count(*) from public.ck_ecken q where q.wem = o.name), o.bei limit 1;
    perform public.ck_gutschrift(k.ecke, now());
    if erbe is not null then update public.ck_ecken set wem = erbe, seit = now() where ecke = k.ecke;
    else update public.ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null where ecke = k.ecke;
    end if;
  end loop;
  update public.ck_ecken set wackelt = null, angreifer = null, halt = public.ck_zahl(r.regeln, 'halten')::int where angreifer = x;
  update public.ck_spieler set clan = null where name = x;
  insert into public.ck_log (wer, art, ziel) values (x, 'clan_raus', c.name);
  if not exists (select 1 from public.ck_spieler where clan = c.id) then delete from public.ck_clans where id = c.id;
  elsif c.chef is not distinct from x then update public.ck_clans set chef = (select name from public.ck_spieler where clan = c.id order by bei limit 1) where id = c.id;
  end if;
  return public.ck_bild(0) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', x = w.nm);
end $$;

revoke all on function public.ck_regeln(), public.ck_zahl(jsonb, text), public.ck_woche(timestamptz), public.ck_sek(timestamptz), public.ck_wer(text, text), public.ck_gutschrift(text, timestamptz),
  public.ck_abgleich(), public.ck_bild(bigint), public.ck_rein(text, text),
  public.ck_kasse_sek(public.ck_ecken, public.ck_stadt, timestamptz), public.ck_kasse_eur(public.ck_ecken, public.ck_stadt, timestamptz) from public, anon, authenticated;
revoke all on function public.ck_stand(text, text, bigint), public.ck_gruenden(text, text, text, text), public.ck_beitreten(text, text, bigint, text),
  public.ck_treffer(text, text, text, int), public.ck_halten(text, text, text), public.ck_erwischt(text, text, text), public.ck_sichern(text, text, jsonb, boolean),
  public.ck_laden(text, text), public.ck_raus(text, text, text), public.ck_kasse(text, text, text), public.ck_ausbau(text, text, text) from public;
grant execute on function public.ck_stand(text, text, bigint), public.ck_gruenden(text, text, text, text), public.ck_beitreten(text, text, bigint, text),
  public.ck_treffer(text, text, text, int), public.ck_halten(text, text, text), public.ck_erwischt(text, text, text), public.ck_sichern(text, text, jsonb, boolean),
  public.ck_laden(text, text), public.ck_raus(text, text, text), public.ck_kasse(text, text, text), public.ck_ausbau(text, text, text) to anon, authenticated;

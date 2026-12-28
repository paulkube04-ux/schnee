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
-- Zweiter Schritt: jedes Revier hat eine Sicherheitsstufe (so viele Ticker hängen sich an einen Angreifer) und eine Kasse
alter table public.ck_ecken add column if not exists stufe int not null default 1 check (stufe between 1 and 3);
-- Dritter Schritt: die Ticker eines Reviers lassen sich ausbauen. tempo: wie schnell sie sind, kopf: wie schlau (Weg abschneiden, länger dranbleiben). Je 0 bis 2.
alter table public.ck_ecken add column if not exists tempo int not null default 0 check (tempo between 0 and 2);
alter table public.ck_ecken add column if not exists kopf int not null default 0 check (kopf between 0 and 2);
alter table public.ck_ecken add column if not exists ruhe_at timestamptz;       -- letzter Treffer oder letzte Stunde Erholung: von da an erholt sich das Revier
alter table public.ck_ecken add column if not exists kasse_at timestamptz;      -- wann die Kasse zuletzt geleert wurde
alter table public.ck_spieler add column if not exists fang_at timestamptz;      -- wann zuletzt ein Läufer mit dem Geld dieses Spielers heimkam
alter table public.ck_ecken add column if not exists aus jsonb not null default '{}'::jsonb;   -- abgezogene Läufer: Nummer -> bis wann er ausfällt (Sekunden seit 1970)
alter table public.ck_ecken add column if not exists bunker_at timestamptz;                   -- wann der Bunker zuletzt ausgeräumt wurde
-- Stück c: Knast (ein Läufer sitzt), Nachschub (das Lager reicht zwei Tage), dritter Läufer über einen Gefallen
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ck_ecken' and column_name = 'lager_at') then
    alter table public.ck_ecken add column lager_at timestamptz;                -- wann zuletzt Nachschub kam
    update public.ck_ecken set lager_at = now() where wem is not null;          -- beim Einführen sind alle Lager voll
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'ck_spieler' and column_name = 'knast_tag') then
    alter table public.ck_spieler add column knast_tag date;                    -- an diesem Tag hat die Polizei bei diesem Boss schon vorbeigeschaut
    update public.ck_spieler set knast_tag = (now() at time zone 'Europe/Berlin')::date - 1;   -- wer schon dabei ist, gilt nicht mehr als neu
  end if;
end $$;
alter table public.ck_ecken add column if not exists knast_at timestamptz;      -- seit wann ein Läufer dieses Reviers sitzt
alter table public.ck_ecken add column if not exists knast_lauf int not null default 0;   -- und welcher
alter table public.ck_ecken add column if not exists gast text;                 -- wer nach einem Gefallen darauf wartet, als dritter Läufer eingestellt zu werden
alter table public.ck_ecken add column if not exists gast_at timestamptz;
alter table public.ck_ecken add column if not exists fang int not null default 0;   -- was die Läufer erwischten Angreifern abgenommen und heimgebracht haben: liegt in der Kasse, bis der Boss abholt
alter table public.ck_ecken add column if not exists anteil jsonb not null default '{}'::jsonb;   -- wer dieses Revier um wie viel geschwächt hat (Name: Punkte): daraus werden die Anteile je Clan
alter table public.ck_ecken add column if not exists geld smallint not null default 0;      -- Ausbau-Baum, Ast Geld (0 bis 2): die Kasse füllt sich schneller
alter table public.ck_ecken add column if not exists strasse smallint not null default 0;   -- Ast Straße (0 bis 2): seltener Knast, das Lager hält länger
alter table public.ck_ecken add column if not exists outfit smallint not null default 0;    -- was die Läufer hier tragen (0 bis 3), nur Aussehen
alter table public.ck_ecken add column if not exists anteil_at timestamptz;      -- seit wann gesammelt wird: Anteile von vor dem letzten Besitzerwechsel gelten nicht mehr
alter table public.ck_ecken add column if not exists push_at timestamptz;       -- wann der Boss zuletzt aufs Handy gemeldet bekam, dass hier jemand abzieht
-- Handy-Nachrichten (Web-Push): wer sie haben will, was noch hinausgeht, und die Schlüssel dafür
create table if not exists public.ck_push_abo (
  endpoint text primary key,
  name     text not null references public.saves(name) on delete cascade,
  p256dh   text not null,
  auth     text not null,
  at       timestamptz not null default now()
);
create index if not exists ck_push_abo_name on public.ck_push_abo (name);
create table if not exists public.ck_push_post (
  id bigserial primary key, at timestamptz not null default now(),
  an text not null, titel text not null, inhalt text not null, ecke text, ttl int not null default 3600
);
create table if not exists public.ck_geheim (
  id         int primary key default 1 check (id = 1),
  vapid_priv jsonb,                           -- der private Schlüssel, mit dem die Nachrichten unterschrieben werden; erzeugt die Versand-Funktion beim ersten Lauf
  vapid_pub  text,
  push_url   text,                            -- Adresse der Versand-Funktion (Edge Function ck-push); leer = es geht nichts hinaus
  push_key   text,                            -- der öffentliche Schlüssel des Projekts, mit dem sie gerufen wird
  ping_at    timestamptz                      -- wann die Versand-Funktion zuletzt wegen liegengebliebener Post angestoßen wurde
);
alter table public.ck_geheim add column if not exists ping_at timestamptz;
create table if not exists public.ck_push_tor (tor text primary key, bis timestamptz not null);      -- Einmal-Schlüssel, mit denen sich die Versand-Funktion ausweist
insert into public.ck_geheim (id) values (1) on conflict (id) do nothing;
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
alter table public.ck_push_abo enable row level security;
alter table public.ck_push_post enable row level security;
alter table public.ck_geheim enable row level security;
alter table public.ck_push_tor enable row level security;
revoke all on public.ck_stadt, public.ck_clans, public.ck_spieler, public.ck_ecken, public.ck_log, public.ck_push_abo, public.ck_push_post, public.ck_geheim, public.ck_push_tor from anon, authenticated;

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
    'treffer_10min', 120, -- und so viel insgesamt in zehn Minuten (eine Nacht: ein sehr guter Fahrer soll sein erstes Revier in einem Zug holen können)
    'inaktiv_t', 7,       -- nach so vielen Tagen ohne Spiel fallen Reviere nach und nach an die Banden zurück
    'kasse_h', 20,        -- so viele Euro wirft ein Revier pro Stunde für seinen Boss ab
    'kasse_max_h', 24,    -- mehr als so viele Stunden passen nicht in die Kasse: wer einmal am Tag abholt, verschenkt nichts
    'beute', 50,          -- so viel Prozent der Kasse nimmt mit, wer das Revier zum Wackeln bringt
    'kasse_lauf', 10,     -- so viele Euro pro Stunde bringt jeder weitere Läufer dazu
    'fang_max', 400,      -- höchstens so viel bringt ein Läufer von einem erwischten Angreifer heim
    'fang_topf', 1500,    -- und mehr als so viel davon liegt nie in einer Kasse
    'lauf_aus_min', 5,    -- so viele Minuten fällt ein abgezogener Läufer aus: er bringt nichts und jagt niemanden
    'lauf_hilfe', 60,     -- passt sonst keiner auf, ruft der abgezogene Läufer mit so viel Prozent trotzdem einen Verfolger (0 = nie)
    'bunker', 25,         -- so viel Prozent der Kasse nimmt mit, wer den Bunker ausräumt
    'bunker_halt', 10,    -- und so viele Punkte verliert das Revier dabei
    'bunker_min', 20,     -- danach ist der Bunker so viele Minuten leer
    'lager_h', 48,        -- so viele Stunden reicht das Lager eines Reviers; ist es leer, füllt sich die Kasse nur halb so schnell
    'knast_chance', 20,   -- so viel Prozent je Läufer, dass die Polizei beim ersten Besuch des Tages einen mitnimmt
    'knast_t', 3,         -- nach so vielen Tagen kommt er von selbst frei
    'kaution', 300,       -- so viel kostet es, ihn an der Wache auszulösen
    'anteile', 1,         -- 1: schwächen mehrere Clans ein Revier, bekommt es der Clan mit dem größten Anteil (0: wer den letzten Treffer setzt)
    'lauf_gast', 1,       -- 1: den dritten Läufer gibt es nur nach einem Gefallen im Kiez (0: er ist zu kaufen wie der zweite)
    'stufe2_eur', 500,    -- Preis der Sicherheitsstufe 2 (zwei Ticker)
    'stufe3_eur', 1200)   -- und der Stufe 3 (drei Ticker)
  || jsonb_build_object(
    'tempo1_eur', 400,    -- schnellere Ticker, Stufe 1
    'tempo2_eur', 900,    -- und Stufe 2
    'kopf1_eur', 400,     -- schlauere Ticker, Stufe 1
    'kopf2_eur', 900)     -- und Stufe 2
  || jsonb_build_object(
    'geld1_eur', 500,     -- Ausbau-Baum je Revier, Ast Geld: Stufe 1
    'geld2_eur', 1200,    -- und Stufe 2
    'geld_plus', 25,      -- so viel Prozent mehr bringt die Kasse je Stufe
    'strasse1_eur', 400,  -- Ast Straße: Stufe 1
    'strasse2_eur', 900,  -- und Stufe 2
    'strasse_knast', 40,  -- so viel Prozent seltener landet je Stufe ein Läufer im Knast
    'strasse_lager_h', 12,-- und so viele Stunden länger reicht das Lager je Stufe
    'outfit_eur', 150)    -- neue Sachen für die Läufer eines Reviers (nur Aussehen)
  || jsonb_build_object(
    'clan_rev_max', 5,    -- so viele Reviere hält ein Clan höchstens: so bleibt Platz für mehrere Clans
    'erholung', 1,        -- so viel Prozent erholt sich ein angekratztes Revier pro Stunde ohne Angriff
    'welpen_banden', 3)   -- die Sperre für Neue gilt nur, solange den Banden mindestens so viele Reviere gehören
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
-- Sitzt gerade ein Läufer dieses Reviers? Nur, wenn er unter dem jetzigen Boss geholt wurde, und höchstens ein paar Tage
create or replace function public.ck_knast(e public.ck_ecken, r public.ck_stadt, t timestamptz)
returns boolean language sql stable as $$
  select e.wem is not null and e.knast_at is not null and e.knast_at >= e.seit and e.knast_lauf < greatest(e.stufe, 1)
    and e.knast_at > t - make_interval(days => public.ck_zahl(r.regeln, 'knast_t')::int)
$$;
-- Bis wann das Lager reicht: zwei Tage ab dem letzten Nachschub, ein neuer Boss fängt mit vollem Lager an
create or replace function public.ck_lager_bis(e public.ck_ecken, r public.ck_stadt)
returns timestamptz language sql stable as $$
  select greatest(coalesce(e.lager_at, e.seit), e.seit) + make_interval(hours => (public.ck_zahl(r.regeln, 'lager_h') + least(greatest(e.strasse, 0), 2) * public.ck_zahl(r.regeln, 'strasse_lager_h'))::int)
$$;
-- Euro pro Stunde: der erste Läufer, etwas mehr für jeden weiteren, weniger für einen, der sitzt, und die Hälfte bei leerem Lager.
-- Gilt für alles, was gerade in der Kasse liegt: wer vor dem Abholen Nachschub bringt und seinen Läufer rausholt, bekommt alles.
create or replace function public.ck_kasse_rate(e public.ck_ecken, r public.ck_stadt, t timestamptz)
returns numeric language sql stable as $$
  select (public.ck_zahl(r.regeln, 'kasse_h') + (greatest(e.stufe, 1) - 1 - case when public.ck_knast(e, r, t) then 1 else 0 end) * public.ck_zahl(r.regeln, 'kasse_lauf'))
    * (1 + least(greatest(e.geld, 0), 2) * public.ck_zahl(r.regeln, 'geld_plus') / 100.0)
    * case when public.ck_lager_bis(e, r) < t then 0.5 else 1 end
$$;
create or replace function public.ck_kasse_eur(e public.ck_ecken, r public.ck_stadt, t timestamptz)
returns int language sql stable as $$
  select floor(public.ck_kasse_sek(e, r, t) / 3600 * public.ck_kasse_rate(e, r, t))::int
$$;

-- Die Stadt und ihre 19 Reviere: einmal angelegt, danach bleibt alles, wie es ist
insert into public.ck_stadt (id, regeln, woche) values (1, public.ck_regeln(), public.ck_woche(now())) on conflict (id) do nothing;
-- Die Stadt trägt ihre eigene Kopie der Regeln. Die Kasse fasst jetzt 24 statt 12 Stunden bei 20 statt 30 Euro: einmalig umstellen
update public.ck_stadt set regeln = regeln || jsonb_build_object('kasse_h', 20, 'kasse_max_h', 24) where id = 1 and regeln->>'kasse_max_h' = '12' and regeln->>'kasse_h' = '30';
update public.ck_stadt set regeln = regeln || jsonb_build_object('treffer_10min', 120) where id = 1 and regeln->>'treffer_10min' = '80';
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

-- ---------- Handy-Nachrichten ----------
-- Die Namen der Reviere, wie sie in einer Nachricht stehen
create or replace function public.ck_ecke_text(p_ecke text, out n text, out wo text)
language sql immutable as $$
  select v.n, v.wo from (values
    ('mauer', 'Mauerpark', 'am Mauerpark'), ('falk', 'Falkplatz', 'am Falkplatz'), ('jahn', 'Jahn-Sportpark', 'am Jahn-Sportpark'), ('arnim', 'Arnimplatz', 'am Arnimplatz'),
    ('helmi', 'Helmholtzplatz', 'am Helmholtzplatz'), ('gethse', 'Gethsemanekirche', 'an der Gethsemanekirche'), ('humann', 'Humannplatz', 'am Humannplatz'), ('sbahn', 'S Prenzlauer Allee', 'am S-Bahnhof Prenzlauer Allee'),
    ('kultur', 'Kulturbrauerei', 'an der Kulturbrauerei'), ('oder', 'Oderberger Straße', 'in der Oderberger Straße'), ('zion', 'Zionskirche', 'an der Zionskirche'), ('kollwitz', 'Kollwitzplatz', 'am Kollwitzplatz'),
    ('wasser', 'Wasserturm', 'am Wasserturm'), ('teuto', 'Teutoburger Platz', 'am Teutoburger Platz'), ('thael', 'Thälmann-Park', 'im Thälmann-Park'), ('froebel', 'Fröbelplatz', 'am Fröbelplatz'),
    ('wins', 'Winsstraße', 'in der Winsstraße'), ('arns', 'Arnswalder Platz', 'am Arnswalder Platz'), ('fhain', 'Volkspark Friedrichshain', 'am Volkspark Friedrichshain')) v (id, n, wo)
  where v.id = p_ecke
$$;
-- Die Versand-Funktion anstoßen: Sie bekommt einen Einmal-Schlüssel mit, mit dem sie den Postausgang abholen darf.
-- Ohne eingerichtete Adresse oder ohne pg_net passiert nichts. Geht dabei etwas schief, stört das das Spiel nicht.
create or replace function public.ck_push_ping(p_neu boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare g public.ck_geheim; v_tor text;
begin
  select * into g from public.ck_geheim where id = 1;
  if g.push_url is null or not exists (select 1 from pg_extension where extname = 'pg_net') then return; end if;
  if not p_neu and g.ping_at is not null and g.ping_at > now() - interval '1 minute' then return; end if;      -- Liegengebliebenes höchstens einmal pro Minute nachschieben
  update public.ck_geheim set ping_at = now() where id = 1;
  delete from public.ck_push_tor where bis < now();
  v_tor := encode(gen_random_bytes(24), 'hex');
  insert into public.ck_push_tor (tor, bis) values (v_tor, now() + interval '3 minutes');
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using g.push_url, jsonb_build_object('Content-Type', 'application/json', 'apikey', g.push_key, 'Authorization', 'Bearer ' || g.push_key), jsonb_build_object('tor', v_tor, 'key', g.push_key);
exception when others then null;
end $$;
-- Eine Nachricht für einen Spieler in den Postausgang legen. Wer gerade spielt, erfährt es im Spiel und bekommt keine.
create or replace function public.ck_push(p_an text, p_titel text, p_inhalt text, p_ecke text, p_ttl int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_an is null or not exists (select 1 from public.ck_push_abo where name = p_an) then return; end if;
  if exists (select 1 from public.ck_spieler where name = p_an and gesehen > now() - interval '60 seconds') then return; end if;
  insert into public.ck_push_post (an, titel, inhalt, ecke, ttl) values (p_an, left(p_titel, 60), left(p_inhalt, 200), p_ecke, coalesce(p_ttl, 3600));
  perform set_config('ck.neu', '1', true);
end $$;
-- Am Ende eines Aufrufs: Ist neue Post dazugekommen, geht sie sofort hinaus; ist alte liegengeblieben, wird nachgeschoben
create or replace function public.ck_push_los()
returns void language plpgsql security definer set search_path = public as $$
begin
  if current_setting('ck.neu', true) = '1' then perform set_config('ck.neu', '', true); perform public.ck_push_ping(true);
  elsif exists (select 1 from public.ck_push_post where at < now() - interval '30 seconds') then perform public.ck_push_ping(false);
  end if;
end $$;
-- Dieselbe Nachricht an alle aus dem Clan eines Spielers (ihn selbst eingeschlossen), außer an p_ohne
create or replace function public.ck_push_clan(p_wer text, p_ohne text, p_titel text, p_inhalt text, p_ecke text, p_ttl int)
returns void language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in select m.name from public.ck_spieler s join public.ck_spieler m on m.name = s.name or (s.clan is not null and m.clan = s.clan)
           where s.name = p_wer and m.name is distinct from p_ohne loop
    perform public.ck_push(x.name, p_titel, p_inhalt, p_ecke, p_ttl);
  end loop;
end $$;

-- Holt nach, was seit dem letzten Aufruf fällig wurde: gefallene Reviere, Wochenwertung, Verfall bei langer Pause
-- Wer ein Revier bekommt, das p_wer gewonnen hat: er selbst, solange er Platz hat, sonst der Clankollege mit den wenigsten.
-- Niemand, wenn der Clan schon so viele hält, wie ein Clan halten darf, oder keiner mehr Platz hat. Was gerade wackelt und an
-- jemanden fallen würde, zählt mit (außer p_ohne, dem Revier, um das es geht).
create or replace function public.ck_erbe(p_wer text, p_ohne text)
returns text language sql stable security definer set search_path = public as $$
  with r as (select regeln from public.ck_stadt where id = 1),
       ich as (select clan from public.ck_spieler where name = p_wer and clan is not null),
       leute as (select s.name, s.bei, (select count(*) from public.ck_ecken k where k.ecke is distinct from p_ohne and (k.wem = s.name or (k.wackelt is not null and k.angreifer = s.name))) as n
                 from public.ck_spieler s join ich on s.clan = ich.clan)
  select l.name from leute l, r
  where (select coalesce(sum(n), 0) from leute) < public.ck_zahl(r.regeln, 'clan_rev_max') and l.n < public.ck_zahl(r.regeln, 'boss_max')
  order by (l.name = p_wer) desc, l.n, l.bei limit 1
$$;

create or replace function public.ck_abgleich()
returns void language plpgsql security definer set search_path = public as $$
declare r public.ck_stadt; e public.ck_ecken; s record; t timestamptz := now(); f timestamptz; b timestamptz; n int := 0; v_clan text; v_p numeric; x text; v_erbe text;
begin
  select * into r from public.ck_stadt where id = 1 for update;
  if not found then return; end if;
  loop
    n := n + 1; exit when n > 300;
    b := public.ck_woche(r.woche + interval '7 days 12 hours');
    select * into e from public.ck_ecken where wackelt is not null order by wackelt limit 1;
    f := case when found then e.wackelt + make_interval(hours => public.ck_zahl(r.regeln, 'fall_h')::int) end;
    if f is not null and f <= t and f <= b then
      v_erbe := public.ck_erbe(e.angreifer, e.ecke);          -- der Angreifer selbst, oder wer aus seinem Clan noch Platz hat
      if v_erbe is not null then
        perform public.ck_gutschrift(e.ecke, f);
        update public.ck_ecken set wem = v_erbe, halt = 100, wackelt = null, angreifer = null, anteil = '{}'::jsonb, seit = f, stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, fang = 0, ruhe_at = null,
          schutz = f + make_interval(hours => public.ck_zahl(r.regeln, 'schutz_h')::int) where ecke = e.ecke;
        insert into public.ck_log (at, wer, art, ecke, ziel) values (f, v_erbe, 'faellt', e.ecke, e.wem);
        perform public.ck_push_clan(e.wem, null, 'Revier verloren', (public.ck_ecke_text(e.ecke)).n || ' ist gefallen. ' || v_erbe || ' ist dort jetzt Boss.', e.ecke, 43200);
        perform public.ck_push(v_erbe, 'Revier gehört dir', (public.ck_ecke_text(e.ecke)).n || ' ist gefallen, niemand hat verteidigt. Du bist dort jetzt Boss.', e.ecke, 43200);
      else
        update public.ck_ecken set wackelt = null, angreifer = null, anteil = '{}'::jsonb, halt = public.ck_zahl(r.regeln, 'halten')::int, ruhe_at = f where ecke = e.ecke;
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
      update public.ck_ecken set wem = null, aus = '{}'::jsonb, anteil = '{}'::jsonb, bunker_at = null, halt = 100, schutz = null, seit = t, stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, fang = 0 where ecke = x;
      insert into public.ck_log (at, wer, art, ecke) values (t, s.name, 'verfall', x);
    end if;
    update public.ck_spieler set verfall_at = t where name = s.name;
  end loop;
  -- ein angekratztes Revier erholt sich von allein: jede volle Stunde ohne Angriff ein Stück
  update public.ck_ecken set ruhe_at = t where halt < 100 and wackelt is null and ruhe_at is null;          -- ohne Zeitpunkt (Reviere von früher): die Uhr läuft ab jetzt
  update public.ck_ecken k set halt = least(100, k.halt + q.n * public.ck_zahl(r.regeln, 'erholung')::int), ruhe_at = k.ruhe_at + make_interval(hours => q.n)
    from (select ecke, floor(extract(epoch from (t - ruhe_at)) / 3600)::int as n from public.ck_ecken where halt < 100 and wackelt is null and ruhe_at is not null) q
    where q.ecke = k.ecke and q.n >= 1;
  delete from public.ck_log where id <= (select id from public.ck_log order by id desc offset 300 limit 1);
  delete from public.ck_push_post where at < t - interval '12 hours';
  perform public.ck_push_los();
end $$;

-- Anteile: Wer ein Revier schwächt, sammelt dort Punkte für seinen Clan. Alle zusammen sind nie mehr, als dem Revier gerade fehlt:
-- Erholt es sich, schrumpfen alle im gleichen Maß.
create or replace function public.ck_anteil_norm(p_a jsonb, p_soll numeric)
returns jsonb language sql immutable as $$
  select case when p_soll <= 0 or p_a is null then '{}'::jsonb else coalesce((
    select jsonb_object_agg(x.key, round(x.value::numeric * least(1, p_soll / nullif(t.s, 0)), 2))
    from jsonb_each_text(p_a) x, (select sum(value::numeric) as s from jsonb_each_text(p_a)) t
    where x.value::numeric * least(1, p_soll / nullif(t.s, 0)) >= 0.05), '{}'::jsonb) end
$$;
create or replace function public.ck_anteil_plus(p_a jsonb, p_nm text, p_d numeric)
returns jsonb language sql immutable as $$
  select case when coalesce((p_a->>p_nm)::numeric, 0) + p_d <= 0 then coalesce(p_a, '{}'::jsonb) - p_nm
    else coalesce(p_a, '{}'::jsonb) || jsonb_build_object(p_nm, coalesce((p_a->>p_nm)::numeric, 0) + p_d) end
$$;
-- Was an Anteilen gerade gilt: nur, was seit dem letzten Besitzerwechsel gesammelt wurde (auch wenn jemand ein Revier von Hand umsetzt)
create or replace function public.ck_anteil_von(e public.ck_ecken)
returns jsonb language sql immutable as $$
  select case when e.anteil_at is not null and e.anteil_at >= e.seit then e.anteil else '{}'::jsonb end
$$;
-- Die Anteile je Clan, der größte zuerst: Clan, Punkte und wer im Clan am meisten beigetragen hat. Der Clan des Besitzers zählt nicht mit.
create or replace function public.ck_anteil_clans(p_a jsonb, p_ohne bigint)
returns table (clan bigint, punkte numeric, top text) language sql stable security definer set search_path = public as $$
  select s.clan, sum(x.value::numeric), (array_agg(s.name order by x.value::numeric desc, s.bei))[1]
  from jsonb_each_text(coalesce(p_a, '{}'::jsonb)) x join public.ck_spieler s on s.name = x.key
  where s.clan is not null and s.clan is distinct from p_ohne
  group by s.clan order by 2 desc, s.clan
$$;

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
        'st', k.stufe, 'tp', k.tempo, 'kp', k.kopf, 'ge', k.geld, 'sr', k.strasse, 'of', k.outfit, 'k', case when k.wem is not null then public.ck_sek(greatest(k.seit, coalesce(k.kasse_at, k.seit))) end, 'f', k.fang,
        'x', case when k.aus <> '{}'::jsonb then k.aus end, 'b', public.ck_sek(k.bunker_at),
        'j', case when public.ck_knast(k, r, now()) then jsonb_build_array(k.knast_lauf, public.ck_sek(k.knast_at)) end,
        'l', case when k.wem is not null then public.ck_sek(public.ck_lager_bis(k, r)) end,
        'g', case when k.wem is not null and k.gast is not null and k.gast_at >= k.seit then k.gast end,
        'an', case when k.halt < 100 and public.ck_anteil_von(k) <> '{}'::jsonb and public.ck_zahl(r.regeln, 'anteile') >= 1 then
          (select jsonb_agg(jsonb_build_array(a.clan, round(a.punkte)) order by a.punkte desc, a.clan)
           from public.ck_anteil_clans(public.ck_anteil_norm(public.ck_anteil_von(k), 100 - k.halt), (select o.clan from public.ck_spieler o where o.name = k.wem)) a where round(a.punkte) >= 1) end) order by k.ecke)
      from public.ck_ecken k join public.ck_stadt r on r.id = 1), '[]'::jsonb),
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

-- Einmal am Tag, beim ersten Besuch eines Bosses: Mit etwas Pech nimmt die Polizei einen seiner Läufer mit, eher dort, wo viele laufen.
-- Höchstens einer am Tag je Boss, nie am ersten Tag eines neuen Spielers, nie in einem Revier, das er erst seit eben hat oder das gerade wackelt.
create or replace function public.ck_knast_wurf(p_nm text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.ck_stadt; e public.ck_ecken; heute date := (now() at time zone 'Europe/Berlin')::date; v_alt date;
begin
  select knast_tag into v_alt from public.ck_spieler where name = p_nm;
  if not found or v_alt is not distinct from heute then return; end if;
  update public.ck_spieler set knast_tag = heute where name = p_nm;
  if v_alt is null then return; end if;
  select * into r from public.ck_stadt where id = 1;
  for e in select * from public.ck_ecken where wem = p_nm and seit < now() - interval '1 hour' and wackelt is null order by stufe desc, random() loop
    if not public.ck_knast(e, r, now()) and random() * 100 < public.ck_zahl(r.regeln, 'knast_chance') * e.stufe * greatest(0, 1 - least(greatest(e.strasse, 0), 2) * public.ck_zahl(r.regeln, 'strasse_knast') / 100.0) then
      update public.ck_ecken set knast_at = now(), knast_lauf = floor(random() * e.stufe)::int where ecke = e.ecke;
      insert into public.ck_log (wer, art, ecke) values (p_nm, 'knast', e.ecke);
      return;
    end if;
  end loop;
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
  if drin then perform public.ck_knast_wurf(w.nm); end if;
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
declare w record; r public.ck_stadt; s public.ck_spieler; g public.ck_spieler; e public.ck_ecken; d int; h int; t timestamptz := now(); art text := 'treffer'; voll boolean; sek numeric; beute int := 0; v_erbe text;
  v_an jsonb; v_an_at timestamptz; v_sieger text; v_clan bigint; v_teil numeric := 1;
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
  if e.wem is not null and s.naechte < public.ck_zahl(r.regeln, 'welpen') and (select count(*) from public.ck_ecken where wem is null) >= public.ck_zahl(r.regeln, 'welpen_banden') then return jsonb_build_object('err', 'selbst_welpe'); end if;
  if s.tat_at is not null and s.tat_at > t - interval '2 seconds' then return jsonb_build_object('err', 'zu_schnell'); end if;
  d := least(greatest(coalesce(p_d, 0), 1), public.ck_zahl(r.regeln, 'treffer')::int);
  if s.tat_start is null or s.tat_start < t - interval '10 minutes' then s.tat_start := t; s.tat_summe := 0; end if;
  if s.tat_summe + d > public.ck_zahl(r.regeln, 'treffer_10min') then return jsonb_build_object('err', 'zu_schnell'); end if;
  update public.ck_spieler set tat_at = t, tat_start = s.tat_start, tat_summe = s.tat_summe + d where name = w.nm;
  h := greatest(0, e.halt - d);
  -- ein Boss hält nur so viele Reviere, ein Clan auch: wer voll ist, reicht das gewonnene an einen Clankollegen mit Platz weiter.
  -- Hat keiner Platz, bleibt es bei 1 % stehen
  -- Anteile: Jeder Treffer zählt für den Clan dessen, der ihn setzt. Fällt das Revier auf 0, bekommt es der Clan mit dem größten Anteil,
  -- und dort der, von dem am meisten kam. Hat dieser Clan keinen Platz, entscheidet wie früher der letzte Treffer.
  v_an := public.ck_anteil_plus(public.ck_anteil_norm(public.ck_anteil_von(e), 100 - e.halt), w.nm, e.halt - h);
  v_an_at := case when public.ck_anteil_norm(public.ck_anteil_von(e), 100 - e.halt) = '{}'::jsonb then t else e.anteil_at end;
  v_sieger := w.nm;
  if h = 0 and public.ck_zahl(r.regeln, 'anteile') >= 1 then
    select a.top into v_sieger from public.ck_anteil_clans(v_an, g.clan) a order by a.punkte desc, (a.clan = s.clan) desc, a.clan limit 1;
    if v_sieger is null or public.ck_erbe(v_sieger, null) is null then v_sieger := w.nm; end if;
    select coalesce(sum(a.punkte) filter (where a.clan = s.clan) / nullif(sum(a.punkte), 0), 1) into v_teil from public.ck_anteil_clans(v_an, g.clan) a;
  end if;
  select clan into v_clan from public.ck_spieler where name = v_sieger;
  v_erbe := public.ck_erbe(v_sieger, null);
  voll := v_erbe is null;
  if h = 0 and voll then
    update public.ck_ecken set halt = 1, ruhe_at = t where ecke = p_ecke;
    art := 'voll';
  elsif h = 0 and e.wem is null then
    update public.ck_ecken set wem = v_erbe, halt = 100, seit = t, ruhe_at = null, anteil = '{}'::jsonb, schutz = t + make_interval(hours => public.ck_zahl(r.regeln, 'schutz_h')::int) where ecke = p_ecke;
    insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'nimmt', p_ecke, case when v_erbe <> w.nm then v_erbe end);
    if v_erbe <> w.nm then perform public.ck_push(v_erbe, 'Revier gehört dir', w.nm || ' hat ' || (public.ck_ecke_text(p_ecke)).n || case when v_clan is distinct from s.clan then ' den letzten Stoß gegeben, aber von eurem Clan kam dort am meisten. Du bist dort jetzt Boss.' else ' geholt und es dir überlassen. Du bist dort jetzt Boss.' end, p_ecke, 43200); end if;
    art := 'nimmt';
  elsif h = 0 and exists (select 1 from public.ck_ecken k join public.ck_spieler o on o.name = k.wem join public.ck_spieler a on a.name = k.angreifer
                          where k.wackelt is not null and o.clan is not distinct from g.clan and a.clan = v_clan) then
    update public.ck_ecken set halt = 1, ruhe_at = t where ecke = p_ecke;       -- beim selben Clan wackelt immer nur ein Revier
    art := 'eine_reicht';
  elsif h = 0 then
    -- wer ein Revier zum Wackeln bringt, nimmt einen Teil der Kasse mit; der Rest bleibt dem Boss
    -- (bei mehreren Clans nur der Teil, der dem Anteil des eigenen Clans entspricht)
    sek := public.ck_kasse_sek(e, r, t) * public.ck_zahl(r.regeln, 'beute') / 100 * v_teil;
    beute := floor(sek / 3600 * public.ck_kasse_rate(e, r, t))::int;
    update public.ck_ecken set halt = 0, wackelt = t, angreifer = v_sieger, anteil = v_an, anteil_at = v_an_at,
      kasse_at = t - make_interval(secs => (public.ck_kasse_sek(e, r, t) - sek)::double precision) where ecke = p_ecke;
    insert into public.ck_log (wer, art, ecke, ziel, wert) values (v_sieger, 'wackelt', p_ecke, e.wem, beute);
    perform public.ck_push_clan(e.wem, null, (public.ck_ecke_text(p_ecke)).n || ' wackelt!', v_sieger || ' greift an. Ihr habt ' || public.ck_zahl(r.regeln, 'fall_h')::int || ' Stunden, es an der roten Säule zu verteidigen. Sonst ist es weg.', p_ecke, 43200);
    art := 'wackelt';
  else
    update public.ck_ecken set halt = h, ruhe_at = t, anteil = v_an, anteil_at = v_an_at where ecke = p_ecke;
    -- jemand zieht im Revier eines Spielers ab: der Boss hört es auf dem Handy, höchstens alle 30 Minuten je Revier
    if e.wem is not null and (e.push_at is null or e.push_at < t - interval '30 minutes') then
      update public.ck_ecken set push_at = t where ecke = p_ecke;
      perform public.ck_push(e.wem, 'Dein Revier wird abgezogen', w.nm || ' ist gerade ' || (public.ck_ecke_text(p_ecke)).wo || ' zugange. Komm vorbei und ramm ihn, dann erholt es sich.', p_ecke, 900);
    end if;
  end if;
  perform public.ck_push_los();
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'art', art, 'beute', beute, 'erbe', v_erbe, 'sieger', v_sieger, 'fremd', v_clan is distinct from s.clan,
    'clan_voll', (select count(*) from public.ck_ecken k join public.ck_spieler o on o.name = k.wem where o.clan = s.clan) >= public.ck_zahl(r.regeln, 'clan_rev_max'));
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
  update public.ck_ecken set halt = public.ck_zahl(r.regeln, 'halten')::int, wackelt = null, angreifer = null, anteil = '{}'::jsonb, ruhe_at = now() where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'haelt', p_ecke, e.angreifer);
  perform public.ck_push(e.angreifer, 'Verteidigt', (public.ck_ecke_text(p_ecke)).n || ' bleibt bei ' || e.wem || '. ' || w.nm || ' war rechtzeitig da.', p_ecke, 43200);
  perform public.ck_push_los();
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
    update public.ck_ecken set halt = least(100, e.halt + public.ck_zahl(r.regeln, 'erwischt')::int), anteil = public.ck_anteil_plus(public.ck_anteil_von(e), w.nm, -public.ck_zahl(r.regeln, 'erwischt')) where ecke = p_ecke;          -- sein Anteil schrumpft um das, was sich das Revier erholt
    if e.wem is not null then insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'erwischt', p_ecke, e.wem); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Der Boss oder einer aus seinem Clan hat den Angreifer selbst gerammt, während der im Revier zugange war: Das Revier erholt sich um das,
-- was der Angreifer dort gerade weggenommen hat (höchstens so viel, wie er in den letzten zehn Minuten überhaupt getroffen hat), mindestens wie bei „erwischt“.
create or replace function public.ck_gestellt(p_name text, p_pin text, p_ecke text, p_prozent int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken; d int;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found or e.wem is null or e.wem = w.nm or exists (select 1 from public.ck_spieler o where o.name = e.wem and o.clan = s.clan) then return jsonb_build_object('err', 'ecke'); end if;
  if s.tat_at is not null and s.tat_at > now() - interval '2 seconds' then return jsonb_build_object('ok', true); end if;
  d := greatest(public.ck_zahl(r.regeln, 'erwischt')::int, least(greatest(coalesce(p_prozent, 0), 0), coalesce(s.tat_summe, 0)));
  if e.wackelt is null and e.halt < 100 then update public.ck_ecken set halt = least(100, e.halt + d), anteil = public.ck_anteil_plus(public.ck_anteil_von(e), w.nm, -d) where ecke = p_ecke; end if;
  update public.ck_spieler set tat_summe = 0 where name = w.nm;
  insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'gestellt', p_ecke, e.wem);
  return jsonb_build_object('ok', true);
end $$;

-- Ein Läufer hat einen erwischten Angreifer ausgenommen und es bis nach Hause geschafft: das Geld liegt jetzt in der Kasse des Reviers.
-- Es meldet der Erwischte selbst (sein Spiel zieht es ihm ab), deshalb gedeckelt und höchstens alle 20 Sekunden.
create or replace function public.ck_fang(p_name text, p_pin text, p_ecke text, p_eur int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken; v int;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found then return jsonb_build_object('err', 'ecke'); end if;
  if e.wem is null then return jsonb_build_object('ok', true, 'eur', 0); end if;          -- eine Bande: das Geld ist einfach weg
  if e.wem = w.nm or exists (select 1 from public.ck_spieler o where o.name = e.wem and o.clan = s.clan) then return jsonb_build_object('err', 'ecke'); end if;
  if s.fang_at is not null and s.fang_at > now() - interval '20 seconds' then return jsonb_build_object('ok', true, 'eur', 0); end if;
  v := least(least(greatest(coalesce(p_eur, 0), 0), public.ck_zahl(r.regeln, 'fang_max')::int), greatest(0, public.ck_zahl(r.regeln, 'fang_topf')::int - e.fang));
  update public.ck_spieler set fang_at = now() where name = w.nm;
  if v < 1 then return jsonb_build_object('ok', true, 'eur', 0); end if;
  update public.ck_ecken set fang = e.fang + v where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'fang', p_ecke, e.wem, v);
  perform public.ck_push(e.wem, 'Deine Läufer haben kassiert', 'Sie haben ' || w.nm || ' ' || (public.ck_ecke_text(p_ecke)).wo || ' erwischt und ' || v || ' € heimgebracht. Das Geld liegt in deiner Kasse.', p_ecke, 43200);
  return jsonb_build_object('ok', true, 'eur', v);
end $$;

-- Ein Läufer eines Spieler-Reviers wurde abgezogen: er fällt ein paar Minuten aus. Es meldet der Angreifer, gleich nach seinem Treffer dort.
create or replace function public.ck_lauf_aus(p_name text, p_pin text, p_ecke text, p_lauf int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken; t timestamptz := now(); a jsonb;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found or e.wem is null or e.wem = w.nm or exists (select 1 from public.ck_spieler o where o.name = e.wem and o.clan = s.clan) then return jsonb_build_object('err', 'ecke'); end if;
  if p_lauf is null or p_lauf < 0 or p_lauf >= greatest(e.stufe, 1) then return jsonb_build_object('err', 'ecke'); end if;
  if s.tat_at is null or s.tat_at < t - interval '90 seconds' then return jsonb_build_object('err', 'zu_spaet'); end if;
  select coalesce(jsonb_object_agg(x.key, x.value), '{}'::jsonb) into a from jsonb_each(e.aus) x where (x.value)::text::bigint > public.ck_sek(t);
  a := a || jsonb_build_object(p_lauf::text, public.ck_sek(t) + public.ck_zahl(r.regeln, 'lauf_aus_min')::int * 60);
  update public.ck_ecken set aus = a where ecke = p_ecke;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Den Bunker eines fremden Spieler-Reviers ausräumen: ein Teil der Kasse sofort, das Revier verliert Halt, danach ist er eine Weile leer.
create or replace function public.ck_bunker(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken; t timestamptz := now(); pr numeric; sek numeric; v int; vf int;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke for update;
  if not found or e.wem is null then return jsonb_build_object('err', 'ecke'); end if;
  if e.wem = w.nm or exists (select 1 from public.ck_spieler o where o.name = e.wem and o.clan = s.clan) then return jsonb_build_object('err', 'eigen'); end if;
  if e.wackelt is not null then return jsonb_build_object('err', 'wackelt', 'a', e.angreifer); end if;
  if e.schutz is not null and e.schutz > t then return jsonb_build_object('err', 'schutz', 's', public.ck_sek(e.schutz)); end if;
  if s.naechte < public.ck_zahl(r.regeln, 'welpen') and (select count(*) from public.ck_ecken where wem is null) >= public.ck_zahl(r.regeln, 'welpen_banden') then return jsonb_build_object('err', 'selbst_welpe'); end if;
  if e.bunker_at is not null and e.bunker_at > t - make_interval(mins => public.ck_zahl(r.regeln, 'bunker_min')::int) then return jsonb_build_object('err', 'bunker_leer'); end if;
  pr := public.ck_zahl(r.regeln, 'bunker') / 100;
  sek := public.ck_kasse_sek(e, r, t) * pr;
  v := floor(sek / 3600 * public.ck_kasse_rate(e, r, t))::int;
  vf := floor(e.fang * pr)::int;
  update public.ck_ecken set bunker_at = t, fang = e.fang - vf, ruhe_at = t,
    anteil = public.ck_anteil_plus(public.ck_anteil_norm(public.ck_anteil_von(e), 100 - e.halt), w.nm, case when e.halt > 1 then e.halt - greatest(1, e.halt - public.ck_zahl(r.regeln, 'bunker_halt')::int) else 0 end),
    anteil_at = case when public.ck_anteil_norm(public.ck_anteil_von(e), 100 - e.halt) = '{}'::jsonb then t else e.anteil_at end,
    halt = case when e.halt > 1 then greatest(1, e.halt - public.ck_zahl(r.regeln, 'bunker_halt')::int) else e.halt end,
    kasse_at = t - make_interval(secs => (public.ck_kasse_sek(e, r, t) - sek)::double precision) where ecke = p_ecke;
  update public.ck_spieler set tat_at = t where name = w.nm;
  insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'bunker', p_ecke, e.wem, v + vf);
  perform public.ck_push(e.wem, 'Dein Bunker wurde ausgeräumt', w.nm || ' hat ' || (public.ck_ecke_text(p_ecke)).wo || ' ' || (v + vf) || ' € aus dem Bunker geholt. Deine Läufer sind hinter ihm her.', p_ecke, 3600);
  perform public.ck_push_los();
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'eur', v + vf);
end $$;

-- Der Boss holt ab, was in der Kasse seines Reviers liegt. Zurück kommt der Betrag, das Spiel schreibt ihn gut.
-- Den Läufer aus dem Knast holen: Kaution an der Wache (das Geld zahlt er im Spiel) oder herausgeholt und der Polizei entkommen. Jeder aus dem Clan darf das.
create or replace function public.ck_knast_raus(p_name text, p_pin text, p_ecke text, p_art text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; e public.ck_ecken; v_clan bigint;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select clan into v_clan from public.ck_spieler where name = w.nm;
  if v_clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  select k.* into e from public.ck_ecken k join public.ck_spieler s on s.name = k.wem where k.ecke = p_ecke and s.clan = v_clan for update of k;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  if not public.ck_knast(e, r, now()) then return jsonb_build_object('err', 'keiner_sitzt'); end if;
  update public.ck_ecken set knast_at = null where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'frei', p_ecke, case when p_art = 'flucht' then 'flucht' else 'kaution' end);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Nachschub ist da: das Lager reicht wieder zwei Tage. Jeder aus dem Clan darf ihn bringen.
create or replace function public.ck_nachschub(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; e public.ck_ecken; v_clan bigint;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select clan into v_clan from public.ck_spieler where name = w.nm;
  if v_clan is null then return jsonb_build_object('err', 'fremd'); end if;
  select k.* into e from public.ck_ecken k join public.ck_spieler s on s.name = k.wem where k.ecke = p_ecke and s.clan = v_clan for update of k;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  update public.ck_ecken set lager_at = now() where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke) values (w.nm, 'nachschub', p_ecke);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

-- Jemand im Kiez schuldet dem Boss einen Gefallen: Er wartet am Posten darauf, als dritter Läufer eingestellt zu werden.
create or replace function public.ck_gefallen(p_name text, p_pin text, p_ecke text, p_wer text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; e public.ck_ecken; v_wer text := left(btrim(regexp_replace(coalesce(p_wer, ''), '[^[:alnum:] .äöüÄÖÜß-]', '', 'g')), 16);
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into e from public.ck_ecken where ecke = p_ecke and wem = w.nm for update;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  if e.stufe <> 2 or v_wer = '' then return jsonb_build_object('err', 'kein_platz'); end if;
  if e.gast is not null and e.gast_at >= e.seit then return jsonb_build_object('err', 'gast_da'); end if;
  update public.ck_ecken set gast = v_wer, gast_at = now() where ecke = p_ecke;
  insert into public.ck_log (wer, art, ecke, ziel) values (w.nm, 'gefallen', p_ecke, v_wer);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false);
end $$;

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
  v := public.ck_kasse_eur(e, r, now()) + e.fang;
  if v > 0 then update public.ck_ecken set kasse_at = now(), fang = 0 where ecke = p_ecke; end if;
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
  if e.stufe = 2 and public.ck_zahl((select regeln from public.ck_stadt where id = 1), 'lauf_gast') >= 1 and not (e.gast is not null and e.gast_at >= e.seit) then return jsonb_build_object('err', 'kein_gast'); end if;
  update public.ck_ecken set stufe = e.stufe + 1 where ecke = p_ecke;          -- der Gast bleibt eingetragen: Er ist jetzt der dritte Läufer und heißt auch so
  insert into public.ck_log (wer, art, ecke, wert) values (w.nm, 'ausbau', p_ecke, e.stufe + 1);
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'stufe', e.stufe + 1);
end $$;

-- Ein Revier ausbauen: p_art 'tempo' (schneller), 'kopf' (schlauer), 'geld' (mehr Kasse) oder 'strasse' (seltener Knast, Lager hält länger), je bis Stufe 2. Nur der Boss. Das Geld zahlt er im Spiel.
create or replace function public.ck_ticker(p_name text, p_pin text, p_ecke text, p_art text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; e public.ck_ecken; n int;
begin
  if p_art is null or p_art not in ('tempo', 'kopf', 'geld', 'strasse') then return jsonb_build_object('err', 'art'); end if;
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into e from public.ck_ecken where ecke = p_ecke and wem = w.nm for update;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  n := case p_art when 'tempo' then e.tempo when 'kopf' then e.kopf when 'geld' then e.geld else e.strasse end;
  if n >= 2 then return jsonb_build_object('err', 'stufe_max'); end if;
  update public.ck_ecken set tempo = tempo + (p_art = 'tempo')::int, kopf = kopf + (p_art = 'kopf')::int, geld = geld + (p_art = 'geld')::int, strasse = strasse + (p_art = 'strasse')::int where ecke = p_ecke;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'art', p_art, 'stufe', n + 1);
end $$;

-- Was die Läufer eines Reviers tragen (0 bis 3). Nur Aussehen, nur der Boss, das Geld zahlt er im Spiel.
create or replace function public.ck_outfit(p_name text, p_pin text, p_ecke text, p_n int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; e public.ck_ecken;
begin
  if p_n is null or p_n < 0 or p_n > 3 then return jsonb_build_object('err', 'art'); end if;
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into e from public.ck_ecken where ecke = p_ecke and wem = w.nm for update;
  if not found then return jsonb_build_object('err', 'nicht_boss'); end if;
  update public.ck_ecken set outfit = p_n where ecke = p_ecke;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 'outfit', p_n);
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
    else update public.ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, anteil = '{}'::jsonb, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, fang = 0 where ecke = k.ecke;
    end if;
  end loop;
  update public.ck_ecken set wackelt = null, angreifer = null, anteil = '{}'::jsonb, halt = public.ck_zahl(r.regeln, 'halten')::int, ruhe_at = now() where angreifer = x;
  update public.ck_spieler set clan = null where name = x;
  insert into public.ck_log (wer, art, ziel) values (x, 'clan_raus', c.name);
  if not exists (select 1 from public.ck_spieler where clan = c.id) then delete from public.ck_clans where id = c.id;
  elsif c.chef is not distinct from x then update public.ck_clans set chef = (select name from public.ck_spieler where clan = c.id order by bei limit 1) where id = c.id;
  end if;
  return public.ck_bild(0) || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', x = w.nm);
end $$;

-- ---------- Handy-Nachrichten: was das Spiel ruft ----------
-- Der öffentliche Schlüssel, mit dem sich ein Handy anmeldet. Leer, solange die Versand-Funktion nicht eingerichtet ist.
create or replace function public.ck_push_key()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ok', true, 'key', case when g.push_url is not null then g.vapid_pub end) from public.ck_geheim g where g.id = 1
$$;
-- Ein Handy für Nachrichten anmelden. Angenommen werden nur die Adressen der bekannten Zustelldienste (Google, Apple, Mozilla, Microsoft).
create or replace function public.ck_push_an(p_name text, p_pin text, p_abo jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; ep text := p_abo->>'endpoint'; k1 text := p_abo->'keys'->>'p256dh'; k2 text := p_abo->'keys'->>'auth';
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if ep is null or length(ep) > 900 or coalesce(k1, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(k2, '') !~ '^[A-Za-z0-9_-]{16,40}$'
     or ep !~ '^https://(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/[^[:space:]]+$' then
    return jsonb_build_object('err', 'push_abo');
  end if;
  insert into public.ck_push_abo (endpoint, name, p256dh, auth) values (ep, w.nm, k1, k2)
    on conflict (endpoint) do update set name = excluded.name, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  delete from public.ck_push_abo where name = w.nm and endpoint not in (select endpoint from public.ck_push_abo where name = w.nm order by at desc limit 5);
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.ck_push_aus(p_name text, p_pin text, p_endpoint text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  delete from public.ck_push_abo where name = w.nm and (p_endpoint is null or endpoint = p_endpoint);
  return jsonb_build_object('ok', true);
end $$;
-- Was die Versand-Funktion ruft. Sie weist sich mit dem Einmal-Schlüssel aus, den ck_push_ping ihr mitgegeben hat.
create or replace function public.ck_push_holen(p_tor text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.ck_geheim;
begin
  if not exists (select 1 from public.ck_push_tor where tor = p_tor and bis > now()) then return jsonb_build_object('err', 'tor'); end if;
  select * into g from public.ck_geheim where id = 1;
  return jsonb_build_object('ok', true,
    'keys', case when g.vapid_priv is not null then jsonb_build_object('priv', g.vapid_priv, 'pub', g.vapid_pub) end,
    'post', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'titel', q.titel, 'inhalt', q.inhalt, 'ecke', q.ecke, 'ttl', q.ttl,
        'abos', coalesce((select jsonb_agg(jsonb_build_object('endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth)) from public.ck_push_abo a where a.name = q.an), '[]'::jsonb)) order by q.id)
      from (select * from public.ck_push_post order by id limit 40) q), '[]'::jsonb));
end $$;
-- Die Schlüssel legt die Versand-Funktion einmal an; danach bleiben sie, wie sie sind
create or replace function public.ck_push_schluessel(p_tor text, p_priv jsonb, p_pub text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.ck_push_tor where tor = p_tor and bis > now()) then return jsonb_build_object('err', 'tor'); end if;
  if p_priv is null or jsonb_typeof(p_priv) <> 'object' or coalesce(p_pub, '') !~ '^[A-Za-z0-9_-]{80,100}$' then return jsonb_build_object('err', 'schluessel'); end if;
  update public.ck_geheim set vapid_priv = p_priv, vapid_pub = p_pub where id = 1 and vapid_priv is null;
  return (select jsonb_build_object('ok', true, 'keys', jsonb_build_object('priv', vapid_priv, 'pub', vapid_pub)) from public.ck_geheim where id = 1);
end $$;
-- Erledigt: zugestellte Nachrichten und Handys, die es nicht mehr gibt, verschwinden
create or replace function public.ck_push_fertig(p_tor text, p_ids bigint[], p_tot text[])
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.ck_push_tor where tor = p_tor and bis > now()) then return jsonb_build_object('err', 'tor'); end if;
  delete from public.ck_push_post where id = any (coalesce(p_ids, '{}'));
  delete from public.ck_push_abo where endpoint = any (coalesce(p_tot, '{}'));
  return jsonb_build_object('ok', true);
end $$;
-- Einmal von Hand im SQL Editor, wenn die Versand-Funktion steht: select public.ck_push_einrichten('https://<projekt>.supabase.co/functions/v1/ck-push', '<öffentlicher Schlüssel>');
-- Mit (null, null) geht nichts mehr hinaus. Der erste Aufruf lässt die Funktion ihre Schlüssel anlegen.
create or replace function public.ck_push_einrichten(p_url text, p_key text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if p_url is not null and p_url !~ '^https://[a-z0-9-]+\.supabase\.co/functions/v1/[a-z0-9_-]+$' then return 'Adresse passt nicht'; end if;
  update public.ck_geheim set push_url = p_url, push_key = p_key where id = 1;
  if p_url is null then return 'aus'; end if;
  if not exists (select 1 from pg_extension where extname = 'pg_net') then return 'pg_net fehlt: erst "create extension if not exists pg_net" ausführen'; end if;
  perform public.ck_push_ping(true);
  return 'ein';
end $$;

revoke all on function public.ck_erbe(text, text) from public, anon, authenticated;
revoke all on function public.ck_anteil_von(public.ck_ecken), public.ck_anteil_norm(jsonb, numeric), public.ck_anteil_plus(jsonb, text, numeric), public.ck_anteil_clans(jsonb, bigint) from public, anon, authenticated;
revoke all on function public.ck_regeln(), public.ck_zahl(jsonb, text), public.ck_woche(timestamptz), public.ck_sek(timestamptz), public.ck_wer(text, text), public.ck_gutschrift(text, timestamptz),
  public.ck_abgleich(), public.ck_bild(bigint), public.ck_rein(text, text),
  public.ck_kasse_sek(public.ck_ecken, public.ck_stadt, timestamptz), public.ck_kasse_eur(public.ck_ecken, public.ck_stadt, timestamptz),
  public.ck_knast(public.ck_ecken, public.ck_stadt, timestamptz), public.ck_lager_bis(public.ck_ecken, public.ck_stadt), public.ck_kasse_rate(public.ck_ecken, public.ck_stadt, timestamptz), public.ck_knast_wurf(text),
  public.ck_ecke_text(text), public.ck_push_ping(boolean), public.ck_push_los(), public.ck_push(text, text, text, text, int), public.ck_push_clan(text, text, text, text, text, int),
  public.ck_push_einrichten(text, text) from public, anon, authenticated;
revoke all on function public.ck_stand(text, text, bigint), public.ck_gruenden(text, text, text, text), public.ck_beitreten(text, text, bigint, text),
  public.ck_treffer(text, text, text, int), public.ck_halten(text, text, text), public.ck_erwischt(text, text, text), public.ck_sichern(text, text, jsonb, boolean),
  public.ck_laden(text, text), public.ck_raus(text, text, text), public.ck_kasse(text, text, text), public.ck_fang(text, text, text, int), public.ck_gestellt(text, text, text, int), public.ck_lauf_aus(text, text, text, int), public.ck_bunker(text, text, text), public.ck_knast_raus(text, text, text, text), public.ck_nachschub(text, text, text), public.ck_gefallen(text, text, text, text), public.ck_outfit(text, text, text, int), public.ck_ausbau(text, text, text), public.ck_ticker(text, text, text, text),
  public.ck_push_key(), public.ck_push_an(text, text, jsonb), public.ck_push_aus(text, text, text), public.ck_push_holen(text), public.ck_push_schluessel(text, jsonb, text), public.ck_push_fertig(text, bigint[], text[]) from public;
grant execute on function public.ck_stand(text, text, bigint), public.ck_gruenden(text, text, text, text), public.ck_beitreten(text, text, bigint, text),
  public.ck_treffer(text, text, text, int), public.ck_halten(text, text, text), public.ck_erwischt(text, text, text), public.ck_sichern(text, text, jsonb, boolean),
  public.ck_laden(text, text), public.ck_raus(text, text, text), public.ck_kasse(text, text, text), public.ck_fang(text, text, text, int), public.ck_gestellt(text, text, text, int), public.ck_lauf_aus(text, text, text, int), public.ck_bunker(text, text, text), public.ck_knast_raus(text, text, text, text), public.ck_nachschub(text, text, text), public.ck_gefallen(text, text, text, text), public.ck_outfit(text, text, text, int), public.ck_ausbau(text, text, text), public.ck_ticker(text, text, text, text),
  public.ck_push_key(), public.ck_push_an(text, text, jsonb), public.ck_push_aus(text, text, text), public.ck_push_holen(text), public.ck_push_schluessel(text, jsonb, text), public.ck_push_fertig(text, bigint[], text[]) to anon, authenticated;

-- ---------- Die Entscheidungsfahrt: ein wackelndes Revier wird gefahren, nicht geklickt ----------
-- Wackelt ein Revier, fährt jeder aus beiden Clans bis zu dreimal dieselbe Runde durch genau diesen Kiez, alle im gleichen Leihauto.
-- Der Clan des Angreifers legt eine Zeit vor, sein Geisterwagen bleibt stehen. Schlägt sie jemand aus dem Clan des Bosses, bevor die
-- Frist um ist, bleibt das Revier. Schafft es keiner, fällt es wie bisher (ck_abgleich). Hat noch niemand vorgelegt, gilt die Vorgabe.
-- Alles hängt an ck_ecken.wackelt: Der Zeitpunkt ist zugleich der Name dieses einen Kampfes. Endet er, gelten seine Zeiten und Versuche nicht mehr.
create table if not exists public.ck_fahrt_zeit (          -- die beste Zeit des Angreifer-Clans, mit der Fahrspur für den Geisterwagen
  ecke    text primary key references public.ck_ecken(ecke) on delete cascade,
  wackelt timestamptz not null,
  name    text not null references public.saves(name) on delete cascade,
  t       numeric(6,2) not null,
  weg     jsonb not null,
  at      timestamptz not null default now()
);
create table if not exists public.ck_fahrt_versuch (       -- jeder Versuch zählt vom Start an, auch wenn er abgebrochen wird
  id      bigserial primary key,
  ecke    text not null references public.ck_ecken(ecke) on delete cascade,
  wackelt timestamptz not null,
  name    text not null references public.saves(name) on delete cascade,
  seite   text not null check (seite in ('a', 'v')),       -- a = greift an und legt vor, v = verteidigt
  ziel    numeric(6,2) not null,                           -- die Zeit, die beim Start zu schlagen war: wird danach eine bessere vorgelegt, gilt für diesen Versuch noch die alte
  t       numeric(6,2),
  zaehlt  boolean not null default false,                   -- hat etwas bewirkt: das Revier gehalten oder eine neue Zeit vorgelegt
  at      timestamptz not null default now()
);
create index if not exists ck_fahrt_versuch_wer on public.ck_fahrt_versuch (ecke, wackelt, name);
alter table public.ck_fahrt_zeit enable row level security;
alter table public.ck_fahrt_versuch enable row level security;
revoke all on public.ck_fahrt_zeit, public.ck_fahrt_versuch from anon, authenticated;

-- Die Zahlen dazu. Wie die anderen lassen sie sich in ck_stadt.regeln ändern.
create or replace function public.ck_fahrt_zahl(j jsonb, k text)
returns numeric language sql immutable as $$
  select case when jsonb_typeof(j->k) = 'number' then (j->>k)::numeric else (jsonb_build_object(
    'fahrt_max', 3,          -- so viele Versuche hat jeder
    'fahrt_heim2', 1.5,      -- so viele Sekunden Vorteil hat der Verteidiger bei Sicherheitsstufe 2
    'fahrt_heim3', 3,        -- und bei Stufe 3
    'fahrt_rest_min', 3,     -- so viele Minuten vor Ablauf der Frist beginnt keine Fahrt mehr, sie käme nicht rechtzeitig an
    'rekord_tage', 7,        -- so lange gilt ein Rekord, danach zählt der nächstbeste
    'rekord_einsatz', 50,    -- so viel Euro setzt, wer um den Topf fährt
    'rekord_mal', 10,        -- so oft am Tag und je Strecke
    'topf_tag', 100,         -- so viel Euro legt die Stadt jeden Tag in jeden Topf
    'topf_stadt', 700,       -- aber nie mehr als das
    'topf_max', 2000         -- und mit allen Einsätzen zusammen nie mehr als das
  )->>k)::numeric end
$$;
-- Die Runden: Länge in Metern und die Vorgabe in Sekunden. Der Verlauf steht im Spiel (EF_KURS in werkzeug/clankrieg/fahrt.js).
-- Vorgabe = ein vorsichtiger Testfahrer (höchstens 60 km/h) plus acht Prozent. Zügig gefahren sind 45 bis 50 Sekunden drin.
create or replace function public.ck_fahrt_strecke(p_ecke text, out laenge numeric, out vorgabe numeric)
language sql immutable as $$
  select v.l, v.s from (values
    ('mauer', 918, 66), ('falk', 760, 54), ('jahn', 839, 60), ('arnim', 847, 60), ('helmi', 921, 65), ('gethse', 999, 72), ('humann', 937, 66),
    ('sbahn', 961, 69), ('kultur', 872, 62), ('oder', 918, 66), ('zion', 873, 64), ('kollwitz', 876, 62), ('wasser', 884, 65), ('teuto', 891, 65),
    ('thael', 960, 67), ('froebel', 806, 57), ('wins', 790, 56), ('arns', 936, 66), ('fhain', 792, 58)) v (id, l, s)
  where v.id = p_ecke
$$;
-- Der Heimvorteil: Ein gut gesichertes Revier schenkt dem Verteidiger ein paar Sekunden. Hängt nur hier an der Sicherheitsstufe.
create or replace function public.ck_fahrt_heim(e public.ck_ecken, r public.ck_stadt)
returns numeric language sql stable as $$
  select case when e.stufe >= 3 then public.ck_fahrt_zahl(r.regeln, 'fahrt_heim3') when e.stufe = 2 then public.ck_fahrt_zahl(r.regeln, 'fahrt_heim2') else 0 end
$$;
-- Auf welcher Seite ein Clan in diesem Kampf steht: a, v oder keiner
create or replace function public.ck_fahrt_seite(e public.ck_ecken, p_clan bigint)
returns text language sql stable security definer set search_path = public as $$
  select case when e.wackelt is null or p_clan is null then null
    when exists (select 1 from public.ck_spieler where name = e.wem and clan = p_clan) then 'v'
    when exists (select 1 from public.ck_spieler where name = e.angreifer and clan = p_clan) then 'a' end
$$;
-- Ein Kampf aus der Sicht eines Spielers: was zu schlagen ist, von wem, wie viele Versuche er noch hat und bis wann
create or replace function public.ck_fahrt_info(e public.ck_ecken, r public.ck_stadt, p_nm text, p_seite text, p_weg boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('e', e.ecke, 'seite', p_seite, 'zeit', q.zeit, 'von', q.von, 'heim', q.heim, 'ziel', q.zeit + case when p_seite = 'v' then q.heim else 0 end,
    'rest', greatest(0, q.mx - q.n), 'max', q.mx, 'n', q.n,
    'bis', public.ck_sek(e.wackelt + make_interval(hours => public.ck_zahl(r.regeln, 'fall_h')::int)))
    || case when p_weg then jsonb_build_object('weg', q.weg) else '{}'::jsonb end
  from (select least(s.vorgabe, z.t) as zeit, case when z.t < s.vorgabe then z.name end as von, case when z.t < s.vorgabe then z.weg end as weg,
      public.ck_fahrt_heim(e, r) as heim, public.ck_fahrt_zahl(r.regeln, 'fahrt_max')::int as mx,
      (select count(*) from public.ck_fahrt_versuch v where v.ecke = e.ecke and v.wackelt = e.wackelt and v.name = p_nm)::int as n
    from public.ck_fahrt_strecke(e.ecke) s left join public.ck_fahrt_zeit z on z.ecke = e.ecke and z.wackelt = e.wackelt) q
$$;

-- Die Kämpfe, an denen mein Clan beteiligt ist. Mit p_ecke nur dieser eine, dann samt Fahrspur des Geisterwagens.
create or replace function public.ck_fahrt(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm;
  if not found or s.clan is null then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  return jsonb_build_object('ok', true, 'f', coalesce((select jsonb_agg(public.ck_fahrt_info(k, r, w.nm, public.ck_fahrt_seite(k, s.clan), p_ecke is not null) order by k.wackelt)
    from public.ck_ecken k where k.wackelt is not null and (p_ecke is null or k.ecke = p_ecke) and public.ck_fahrt_seite(k, s.clan) is not null), '[]'::jsonb));
end $$;

-- Losfahren: kostet einen Versuch. Zurück kommt die Nummer der Fahrt und was zu schlagen ist.
create or replace function public.ck_fahrt_los(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; s public.ck_spieler; e public.ck_ecken; si text; j jsonb; v_id bigint;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.ck_spieler set gesehen = now() where name = w.nm and clan is not null returning * into s;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  perform public.ck_abgleich();
  select * into r from public.ck_stadt where id = 1;
  select * into e from public.ck_ecken where ecke = p_ecke and wackelt is not null for update;
  if not found then return jsonb_build_object('err', 'zu_spaet'); end if;
  si := public.ck_fahrt_seite(e, s.clan);
  if si is null then return jsonb_build_object('err', 'fremd_fahrt'); end if;
  if e.wackelt + make_interval(hours => public.ck_zahl(r.regeln, 'fall_h')::int) < now() + make_interval(mins => public.ck_fahrt_zahl(r.regeln, 'fahrt_rest_min')::int) then return jsonb_build_object('err', 'zu_knapp'); end if;
  j := public.ck_fahrt_info(e, r, w.nm, si, true);
  if (j->>'rest')::int < 1 then return jsonb_build_object('err', 'versuche'); end if;
  delete from public.ck_fahrt_versuch where at < now() - interval '7 days';
  insert into public.ck_fahrt_versuch (ecke, wackelt, name, seite, ziel) values (e.ecke, e.wackelt, w.nm, si, (j->>'ziel')::numeric) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'f', j || jsonb_build_object('rest', (j->>'rest')::int - 1, 'n', (j->>'n')::int + 1));
end $$;

-- Was sich an einer Fahrt prüfen lässt: Die Zeit kann nicht kürzer sein, als das Leihauto hergibt (31 m/s), nicht länger, als seit dem Start
-- vergangen ist, und die Fahrspur muss lang genug sein und darf keine Sprünge haben. null = in Ordnung
create or replace function public.ck_fahrt_spur(p_t numeric, p_weg jsonb, p_laenge numeric, p_start timestamptz)
returns text language plpgsql stable set search_path = public as $$
declare m numeric; sprung numeric;
begin
  if p_t is null or p_t < p_laenge / 31 or p_t > 900 or p_start + make_interval(secs => p_t::double precision) > now() + interval '1500 milliseconds' then return 'zeit'; end if;
  if p_weg is null or jsonb_typeof(p_weg) <> 'array' or octet_length(p_weg::text) > 180000 or jsonb_array_length(p_weg) not between least(2700, p_t * 9) and p_t * 11 + 3 then return 'format'; end if;          -- zehn Punkte je Sekunde
  if exists (select 1 from jsonb_array_elements(p_weg) q where case when jsonb_typeof(q) = 'array' then jsonb_array_length(q) <> 3 or jsonb_typeof(q->0) <> 'number' or jsonb_typeof(q->1) <> 'number' or jsonb_typeof(q->2) <> 'number' else true end) then return 'format'; end if;
  select sum(d) / 10, max(d) / 10 into m, sprung from (select sqrt((x - lag(x) over (order by i)) ^ 2 + (y - lag(y) over (order by i)) ^ 2) as d from (select (q->>0)::numeric x, (q->>1)::numeric y, i from jsonb_array_elements(p_weg) with ordinality z (q, i)) a) b;
  if coalesce(m, 0) < p_laenge * .75 or sprung > 12 then return 'format'; end if;
  return null;
end $$;

-- Im Ziel
create or replace function public.ck_fahrt_fertig(p_name text, p_pin text, p_id bigint, p_t numeric, p_weg jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; v public.ck_fahrt_versuch; e public.ck_ecken; s public.ck_spieler; st record; j jsonb; t numeric(6,2); f text; sieg boolean := false; neu boolean := false; offen boolean;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  perform public.ck_abgleich();
  select * into v from public.ck_fahrt_versuch where id = p_id and name = w.nm for update;
  if not found then return jsonb_build_object('err', 'fahrt_weg'); end if;
  select * into s from public.ck_spieler where name = w.nm;
  select * into r from public.ck_stadt where id = 1;
  select * into st from public.ck_fahrt_strecke(v.ecke);
  select * into e from public.ck_ecken where ecke = v.ecke for update;
  offen := e.wackelt is not distinct from v.wackelt and public.ck_fahrt_seite(e, s.clan) is not distinct from v.seite;
  if v.t is null then          -- kommt dieselbe Ankunft noch einmal (Funkloch), zählt sie nicht doppelt
    f := public.ck_fahrt_spur(p_t, p_weg, st.laenge, v.at); if f is not null then return jsonb_build_object('err', f); end if;
    t := round(p_t, 2);
    update public.ck_fahrt_versuch set t = round(p_t, 2) where id = v.id;
    if offen and v.seite = 'v' and t < v.ziel then
      sieg := true;
      update public.ck_ecken set halt = public.ck_zahl(r.regeln, 'halten')::int, wackelt = null, angreifer = null, anteil = '{}'::jsonb, ruhe_at = now() where ecke = e.ecke;
      insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'haelt', e.ecke, e.angreifer, round((v.ziel - t) * 100)::int);
      perform public.ck_push(e.angreifer, 'Verteidigt', (public.ck_ecke_text(e.ecke)).n || ' bleibt bei ' || e.wem || '. ' || w.nm || ' war in der Entscheidungsfahrt schneller.', e.ecke, 43200);
    elsif offen and v.seite = 'a' and t < ((public.ck_fahrt_info(e, r, w.nm, 'a', false))->>'zeit')::numeric then
      neu := true;
      insert into public.ck_fahrt_zeit (ecke, wackelt, name, t, weg) values (e.ecke, e.wackelt, w.nm, t, p_weg)
        on conflict (ecke) do update set wackelt = excluded.wackelt, name = excluded.name, t = excluded.t, weg = excluded.weg, at = now();
      insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'zeit', e.ecke, e.wem, round(t * 100)::int);
    end if;
    if sieg or neu then update public.ck_fahrt_versuch set zaehlt = true where id = v.id; end if;
  else t := v.t; sieg := v.zaehlt and v.seite = 'v'; neu := v.zaehlt and v.seite = 'a'; end if;
  perform public.ck_push_los();
  j := case when offen and not sieg then public.ck_fahrt_info(e, r, w.nm, v.seite, false) end;
  return public.ck_bild(null) - 'log' || jsonb_build_object('ok', true, 'ich', w.nm, 'gast', false, 't', t, 'sieg', sieg, 'neu', neu, 'vorbei', not offen and not sieg, 'zu', v.ziel, 'f', j);
end $$;

-- Hinfahren allein hält kein Revier mehr. Wer noch eine alte Seite offen hat, bekommt das gesagt; gehalten wird in ck_fahrt_fertig.
create or replace function public.ck_halten(p_name text, p_pin text, p_ecke text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  return jsonb_build_object('err', case when w.st <> 'ok' then w.st else 'fahrt' end);
end $$;

revoke all on function public.ck_fahrt_zahl(jsonb, text), public.ck_fahrt_strecke(text), public.ck_fahrt_heim(public.ck_ecken, public.ck_stadt), public.ck_fahrt_seite(public.ck_ecken, bigint),
  public.ck_fahrt_info(public.ck_ecken, public.ck_stadt, text, text, boolean), public.ck_fahrt_spur(numeric, jsonb, numeric, timestamptz) from public, anon, authenticated;
revoke all on function public.ck_fahrt(text, text, text), public.ck_fahrt_los(text, text, text), public.ck_fahrt_fertig(text, text, bigint, numeric, jsonb) from public;
grant execute on function public.ck_fahrt(text, text, text), public.ck_fahrt_los(text, text, text), public.ck_fahrt_fertig(text, text, bigint, numeric, jsonb) to anon, authenticated;

-- ---------- Rekordstrecken: zwei feste Runden, gefahren gegen den Geisterwagen dessen, der gerade den Rekord hält ----------
-- Alle fahren das gleiche Leihauto. Wer mag, setzt etwas ein: Der Einsatz geht in den Topf der Strecke, und wer den Rekord mit Einsatz
-- schlägt, bekommt den ganzen Topf. Die Stadt legt jeden Tag etwas dazu, je länger ein Rekord steht, desto mehr lohnt es sich also.
-- Geld entsteht nur durch diesen täglichen Betrag: Sich gegenseitig Rekorde zuzuschieben bringt nichts. Den eigenen Rekord verbessern
-- geht immer, aber nicht um Geld. Ein Rekord gilt sieben Tage, dann zählt der nächstbeste; die beste Zeit überhaupt bleibt daneben stehen.
create table if not exists public.ck_rekord_lauf (
  id      bigserial primary key,
  strecke text not null,
  name    text not null references public.saves(name) on delete cascade,
  einsatz int not null default 0,
  ziel    numeric(6,2) not null,                           -- was beim Start zu schlagen war
  t       numeric(6,2),
  weg     jsonb,                                           -- die Fahrspur; nur bei Fahrten, die noch Rekord werden können
  rekord  boolean not null default false,
  ewig    boolean not null default false,
  gewinn  int not null default 0,
  at      timestamptz not null default now(),
  fertig  timestamptz
);
create index if not exists ck_rekord_lauf_t on public.ck_rekord_lauf (strecke, t) where t is not null;
create index if not exists ck_rekord_lauf_wer on public.ck_rekord_lauf (name, strecke, at);
create table if not exists public.ck_rekord_topf (
  strecke  text primary key,
  stand    int not null default 0,                         -- was die Spieler hineingelegt haben
  seit     timestamptz not null default now() - interval '1 day',      -- seit wann die Stadt dazulegt
  ewig_t   numeric(6,2),
  ewig_von text,
  ewig_at  timestamptz
);
alter table public.ck_rekord_lauf enable row level security;
alter table public.ck_rekord_topf enable row level security;
revoke all on public.ck_rekord_lauf, public.ck_rekord_topf from anon, authenticated;

-- Die Strecken: Länge in Metern, Vorgabe in Sekunden, solange noch keiner gefahren ist, und die Tore. Sie stehen genauso im Spiel (RK_KURS in werkzeug/clankrieg/rekord.js).
create or replace function public.ck_rekord_strecken()
returns table (id text, laenge numeric, vorgabe numeric, tore jsonb) language sql immutable as $$
  values ('kast', 1187::numeric, 68::numeric, '[[-495,-406],[-506,-268],[-669,-381],[-751,-605],[-612,-603],[-553,-504]]'::jsonb),
    ('allee', 2109, 115, '[[303,-458],[487,-181],[920,-411],[825,-743],[649,-748]]')
$$;
-- Die Fahrspur muss durch alle Tore gehen, in der richtigen Reihenfolge
create or replace function public.ck_rekord_tore(p_weg jsonb, p_tore jsonb)
returns boolean language plpgsql immutable as $$
declare q jsonb; i int := 0; n int := jsonb_array_length(p_tore);
begin
  for q in select z.v from jsonb_array_elements(p_weg) with ordinality z (v, o) order by z.o loop
    if ((q->>0)::numeric / 10 - (p_tore->i->>0)::numeric) ^ 2 + ((q->>1)::numeric / 10 - (p_tore->i->>1)::numeric) ^ 2 < 400 then i := i + 1; if i >= n then return true; end if; end if;
  end loop;
  return false;
end $$;
-- Wie viel gerade im Topf ist: Einsätze plus das, was die Stadt seit dem letzten Leeren dazugelegt hat
create or replace function public.ck_rekord_stand(p public.ck_rekord_topf, r public.ck_stadt)
returns int language sql stable as $$
  select least(public.ck_fahrt_zahl(r.regeln, 'topf_max'), p.stand + least(public.ck_fahrt_zahl(r.regeln, 'topf_stadt'),
    floor(extract(epoch from now() - p.seit)::numeric / 86400 * public.ck_fahrt_zahl(r.regeln, 'topf_tag') / 10) * 10))::int
$$;
-- Eine Strecke aus der Sicht eines Spielers
create or replace function public.ck_rekord_info(p_strecke text, r public.ck_stadt, p_nm text, p_weg boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('s', k.id, 'zeit', coalesce(b.t, k.vorgabe), 'von', b.name, 'bis', public.ck_sek(b.fertig + g.d), 'topf', public.ck_rekord_stand(p, r), 'ewig', p.ewig_t, 'ewig_von', p.ewig_von,
      'mein', (select min(l.t) from public.ck_rekord_lauf l where l.strecke = k.id and l.name = p_nm and l.fertig > now() - g.d),
      'einsatz', public.ck_fahrt_zahl(r.regeln, 'rekord_einsatz')::int,
      'mal', greatest(0, public.ck_fahrt_zahl(r.regeln, 'rekord_mal')::int - (select count(*) from public.ck_rekord_lauf l where l.strecke = k.id and l.name = p_nm and l.einsatz > 0 and l.at > now() - interval '1 day')::int),
      'top', coalesce((select jsonb_agg(jsonb_build_array(z.name, z.t) order by z.t, z.name) from (select l.name, min(l.t) as t from public.ck_rekord_lauf l where l.strecke = k.id and l.t < k.vorgabe and l.fertig > now() - g.d group by l.name order by 2, 1 limit 3) z), '[]'::jsonb))
    || case when p_weg then jsonb_build_object('weg', b.weg) else '{}'::jsonb end
  from public.ck_rekord_strecken() k join public.ck_rekord_topf p on p.strecke = k.id
    cross join (select make_interval(days => public.ck_fahrt_zahl(r.regeln, 'rekord_tage')::int) as d) g
    left join lateral (select l.name, l.t, l.weg, l.fertig from public.ck_rekord_lauf l where l.strecke = k.id and l.t < k.vorgabe and l.fertig > now() - g.d order by l.t, l.fertig limit 1) b on true
  where k.id = p_strecke
$$;

create or replace function public.ck_rekord(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  if not exists (select 1 from public.ck_spieler where name = w.nm and clan is not null) then return jsonb_build_object('err', 'fremd'); end if;
  insert into public.ck_rekord_topf (strecke) select k.id from public.ck_rekord_strecken() k on conflict do nothing;
  select * into r from public.ck_stadt where id = 1;
  return jsonb_build_object('ok', true, 'f', (select jsonb_agg(public.ck_rekord_info(k.id, r, w.nm, false) order by k.laenge) from public.ck_rekord_strecken() k));
end $$;

-- Losfahren, mit oder ohne Einsatz. Der Einsatz liegt sofort im Topf, auch wenn die Fahrt abgebrochen wird.
create or replace function public.ck_rekord_los(p_name text, p_pin text, p_strecke text, p_einsatz int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; j jsonb; v_id bigint; e int := coalesce(p_einsatz, 0);
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  update public.ck_spieler set gesehen = now() where name = w.nm and clan is not null;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  if not exists (select 1 from public.ck_rekord_strecken() k where k.id = p_strecke) then return jsonb_build_object('err', 'format'); end if;
  insert into public.ck_rekord_topf (strecke) values (p_strecke) on conflict do nothing;
  perform 1 from public.ck_rekord_topf where strecke = p_strecke for update;
  select * into r from public.ck_stadt where id = 1;
  j := public.ck_rekord_info(p_strecke, r, w.nm, true);
  if e <> 0 then
    if e <> (j->>'einsatz')::int then return jsonb_build_object('err', 'format'); end if;
    if j->>'von' = w.nm then return jsonb_build_object('err', 'eigener'); end if;
    if (j->>'mal')::int < 1 then return jsonb_build_object('err', 'genug'); end if;
    update public.ck_rekord_topf set stand = least(public.ck_fahrt_zahl(r.regeln, 'topf_max')::int, stand + e) where strecke = p_strecke;
  end if;
  delete from public.ck_rekord_lauf where coalesce(fertig, at) < now() - make_interval(days => public.ck_fahrt_zahl(r.regeln, 'rekord_tage')::int + 1);
  insert into public.ck_rekord_lauf (strecke, name, einsatz, ziel) values (p_strecke, w.nm, e, (j->>'zeit')::numeric) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'f', public.ck_rekord_info(p_strecke, r, w.nm, false) || jsonb_build_object('weg', j->'weg'));
end $$;

create or replace function public.ck_rekord_fertig(p_name text, p_pin text, p_id bigint, p_t numeric, p_weg jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; r public.ck_stadt; v public.ck_rekord_lauf; k record; p public.ck_rekord_topf; j jsonb; f text; g int := 0; rek boolean := false; ew boolean := false; z numeric(6,2);
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into v from public.ck_rekord_lauf where id = p_id and name = w.nm;
  if not found then return jsonb_build_object('err', 'fahrt_weg'); end if;
  select * into p from public.ck_rekord_topf where strecke = v.strecke for update;
  select * into v from public.ck_rekord_lauf where id = p_id for update;
  select * into r from public.ck_stadt where id = 1;
  select * into k from public.ck_rekord_strecken() q where q.id = v.strecke;
  if v.t is null then          -- kommt dieselbe Ankunft noch einmal (Funkloch), zählt sie nicht doppelt
    f := public.ck_fahrt_spur(p_t, p_weg, k.laenge, v.at); if f is not null then return jsonb_build_object('err', f); end if;
    if not public.ck_rekord_tore(p_weg, k.tore) then return jsonb_build_object('err', 'format'); end if;
    z := round(p_t, 2); j := public.ck_rekord_info(v.strecke, r, w.nm, false);
    rek := z < (j->>'zeit')::numeric; ew := z < k.vorgabe and (p.ewig_t is null or z < p.ewig_t);
    if v.einsatz > 0 and rek then g := public.ck_rekord_stand(p, r); update public.ck_rekord_topf set stand = 0, seit = now() where strecke = v.strecke;
    elsif v.einsatz > 0 and z < v.ziel then g := least(v.einsatz, p.stand); update public.ck_rekord_topf set stand = stand - g where strecke = v.strecke;      -- der Rekord fiel, während er unterwegs war: Einsatz zurück
    end if;
    if ew then update public.ck_rekord_topf set ewig_t = z, ewig_von = w.nm, ewig_at = now() where strecke = v.strecke; end if;
    update public.ck_rekord_lauf set t = z, weg = case when z < k.vorgabe then p_weg end, rekord = rek, ewig = ew, gewinn = g, fertig = now() where id = v.id;
    -- alte Fahrspuren, die nie mehr Rekord werden: langsamer und älter als diese hier, oder zu weit hinten
    update public.ck_rekord_lauf set weg = null where strecke = v.strecke and name = w.nm and weg is not null and id <> v.id
      and (t >= z or id not in (select l.id from public.ck_rekord_lauf l where l.strecke = v.strecke and l.name = w.nm and l.weg is not null order by l.t, l.fertig limit 5));
    if rek then
      f := nullif(j->>'von', w.nm);
      insert into public.ck_log (wer, art, ecke, ziel, wert) values (w.nm, 'rekord', v.strecke, f, round(z * 100)::int);
      perform public.ck_push(f, 'Dein Rekord ist weg', w.nm || ' war schneller als du. Hol ihn dir zurück.', v.strecke, 43200);
    end if;
  else z := v.t; rek := v.rekord; ew := v.ewig; g := v.gewinn; end if;
  perform public.ck_push_los();
  return jsonb_build_object('ok', true, 't', z, 'zu', v.ziel, 'rekord', rek, 'ewig', ew, 'gewinn', g, 'einsatz', v.einsatz, 'f', public.ck_rekord_info(v.strecke, r, w.nm, false));
end $$;

revoke all on function public.ck_rekord_strecken(), public.ck_rekord_tore(jsonb, jsonb), public.ck_rekord_stand(public.ck_rekord_topf, public.ck_stadt), public.ck_rekord_info(text, public.ck_stadt, text, boolean) from public, anon, authenticated;
revoke all on function public.ck_rekord(text, text), public.ck_rekord_los(text, text, text, int), public.ck_rekord_fertig(text, text, bigint, numeric, jsonb) from public;
grant execute on function public.ck_rekord(text, text), public.ck_rekord_los(text, text, text, int), public.ck_rekord_fertig(text, text, bigint, numeric, jsonb) to anon, authenticated;

-- Prüft den Ausbau-Baum je Revier (Äste Geld und Straße, Outfit) aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: aufsetzen wie für test-regeln.sql, dann: psql -f werkzeug/clankrieg/test-baum.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log, ck_push_post, ck_push_abo, ck_push_tor; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, anteil = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Kim','5555');
select ck_gruenden('Moritz','1234','SGB','benz') is not null, ck_gruenden('Kim','5555','Wölfe','taxi') is not null;
update ck_spieler set naechte = 5;
create or replace function t_feld(p_ecke text, p_k text) returns jsonb language sql as $$ select x->p_k from jsonb_array_elements(ck_bild(0)->'ecken') x where x->>'e' = p_ecke $$;
create or replace function t_kasse(p_ecke text) returns int language sql as $$ select public.ck_kasse_eur(e, r, now()) from ck_ecken e, ck_stadt r where e.ecke = p_ecke and r.id = 1 $$;
create temp table v (k text primary key, j jsonb);

-- Moritz hält den Helmholtzplatz seit zehn Stunden: 200 € in der Kasse
update ck_ecken set wem = 'Moritz', seit = now() - interval '10 hours', kasse_at = null where ecke = 'helmi';
select t_ok('ohne Ausbau: 10 Stunden bringen 200 €', t_kasse('helmi') = 200);
select t_ok('Baum im Bild: alles auf 0', t_feld('helmi','ge') = '0' and t_feld('helmi','sr') = '0' and t_feld('helmi','of') = '0');

-- Ast Geld
select t_ok('Geld ausbauen nur durch den Boss', ck_ticker('Kim','5555','helmi','geld')->>'err' = 'nicht_boss');
insert into v values ('g1', ck_ticker('Moritz','1234','helmi','geld'));
select t_ok('Geld Stufe 1', (j->>'stufe')::int = 1 and t_feld('helmi','ge') = '1') from v where k='g1';
select t_ok('Geld Stufe 1: die Kasse bringt ein Viertel mehr (250 €)', t_kasse('helmi') = 250);
insert into v values ('g2', ck_ticker('Moritz','1234','helmi','geld'));
select t_ok('Geld Stufe 2: die Hälfte mehr (300 €)', (j->>'stufe')::int = 2 and t_kasse('helmi') = 300) from v where k='g2';
select t_ok('Geld: mehr als 2 geht nicht', ck_ticker('Moritz','1234','helmi','geld')->>'err' = 'stufe_max');
select t_ok('die anderen Äste bleiben, wie sie sind', (select tempo = 0 and kopf = 0 and strasse = 0 from ck_ecken where ecke = 'helmi'));
update ck_ecken set stufe = 2 where ecke = 'helmi';
select t_ok('mit zweitem Läufer: (20 + 10) mal 1,5 mal 10 Stunden = 450 €', t_kasse('helmi') = 450);
insert into v values ('k', ck_kasse('Moritz','1234','helmi'));
select t_ok('abholen zahlt genau das aus', (j->>'eur')::int = 450) from v where k='k';

-- Ast Straße
select t_ok('Lager ohne Ausbau: 48 Stunden ab Übernahme', (select extract(epoch from (public.ck_lager_bis(e, r) - e.seit)) / 3600 = 48 from ck_ecken e, ck_stadt r where e.ecke = 'helmi' and r.id = 1));
insert into v values ('s1', ck_ticker('Moritz','1234','helmi','strasse'));
select t_ok('Straße Stufe 1: das Lager reicht 60 Stunden', (j->>'stufe')::int = 1 and t_feld('helmi','sr') = '1' and (select extract(epoch from (public.ck_lager_bis(e, r) - e.seit)) / 3600 = 60 from ck_ecken e, ck_stadt r where e.ecke = 'helmi' and r.id = 1)) from v where k='s1';
insert into v values ('s2', ck_ticker('Moritz','1234','helmi','strasse'));
select t_ok('Straße Stufe 2: 72 Stunden', (j->>'stufe')::int = 2 and (select extract(epoch from (public.ck_lager_bis(e, r) - e.seit)) / 3600 = 72 from ck_ecken e, ck_stadt r where e.ecke = 'helmi' and r.id = 1)) from v where k='s2';
select t_ok('Straße: mehr als 2 geht nicht', ck_ticker('Moritz','1234','helmi','strasse')->>'err' = 'stufe_max');
-- Knast: mit Straße 2 nur noch ein Fünftel so oft. Mit 100 % Grundwert und einem Läufer wären es ohne Ausbau immer, mit Ausbau 20 %
update ck_stadt set regeln = regeln || jsonb_build_object('knast_chance', 100, 'strasse_knast', 50);
update ck_ecken set stufe = 1, seit = now() - interval '2 days' where ecke = 'helmi';
update ck_spieler set knast_tag = current_date - 2 where name = 'Moritz';
select ck_knast_wurf('Moritz');
select t_ok('Straße 2 bei 50 % je Stufe: niemand landet im Knast', (select knast_at is null from ck_ecken where ecke = 'helmi'));
update ck_ecken set strasse = 0 where ecke = 'helmi'; update ck_spieler set knast_tag = current_date - 2 where name = 'Moritz';
select ck_knast_wurf('Moritz');
select t_ok('ohne Ausbau bei 100 %: einer sitzt', (select knast_at is not null from ck_ecken where ecke = 'helmi'));
update ck_stadt set regeln = ck_regeln(); update ck_ecken set knast_at = null, strasse = 2 where ecke = 'helmi';

-- Outfit
select t_ok('Outfit nur durch den Boss', ck_outfit('Kim','5555','helmi',2)->>'err' = 'nicht_boss');
select t_ok('Outfit: 4 gibt es nicht', ck_outfit('Moritz','1234','helmi',4)->>'err' = 'art');
insert into v values ('o', ck_outfit('Moritz','1234','helmi',2));
select t_ok('Outfit 2 steht im Bild', (j->>'ok')::boolean and t_feld('helmi','of') = '2') from v where k='o';

-- Wechselt das Revier den Boss, fängt der Baum von vorn an
update ck_ecken set halt = 8, seit = now() - interval '2 days' where ecke = 'helmi';
update ck_spieler set tat_at = null, tat_summe = 0;
insert into v values ('w', ck_treffer('Kim','5555','helmi',8));
update ck_ecken set wackelt = now() - interval '25 hours' where ecke = 'helmi' and wackelt is not null;
select ck_abgleich() is null;
select t_ok('Kim ist Boss, der Baum ist leer', (select wem = 'Kim' and geld = 0 and strasse = 0 and outfit = 0 and stufe = 1 from ck_ecken where ecke = 'helmi'));
select 'ALLES OK';

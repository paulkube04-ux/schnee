-- Prüft die Rekordstrecken aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: aufsetzen wie für test-regeln.sql, dann: psql -f werkzeug/clankrieg/test-rekord.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log, ck_push_post, ck_push_abo, ck_push_tor, ck_rekord_lauf, ck_rekord_topf; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Kim','5555'), schnee_register('Lea','7777'), schnee_register('Ida','2222'), schnee_register('Max','1111');
select ck_gruenden('Moritz','1234','SGB','benz') is not null, ck_gruenden('Kim','5555','Wölfe','taxi') is not null, ck_gruenden('Ida','2222','Abseits','taxi') is not null;
select ck_beitreten('Lea','7777',(select id from ck_clans where name='SGB'),'taxi') is not null;
create temp table v (k text primary key, j jsonb);
create or replace function t_info(p_n text, p_pin text, p_s text) returns jsonb language sql as $$ select x from jsonb_array_elements(ck_rekord(p_n, p_pin)->'f') x where x->>'s' = p_s $$;
-- eine Fahrspur durch alle Tore einer Strecke in p_t Sekunden, in Schlangenlinien, damit die Länge stimmt; p_bis lässt die letzten Tore weg
create or replace function t_spur(p_s text, p_t numeric, p_weg int default 0) returns jsonb language sql as $$
  with k as (select tore, jsonb_array_length(tore) as n from ck_rekord_strecken() where id = p_s), s as (select i, i / (p_t * 10) * k.n as u, k.* from k, generate_series(0, (p_t * 10)::int) i),
    q as (select i, least(floor(u)::int, n - 1) as a, u - least(floor(u)::int, n - 1) as f, tore, n from s),
    p as (select i, f, a, n, tore->((a + n - 1) % n) as x, tore->a as y from q)
  select jsonb_agg(jsonb_build_array(round(((x->>0)::numeric + ((y->>0)::numeric - (x->>0)::numeric) * case when a >= n - p_weg then 0 else f end) * 10 + 10 * (1 - 2 * (i % 2))), round(((x->>1)::numeric + ((y->>1)::numeric - (x->>1)::numeric) * case when a >= n - p_weg then 0 else f end) * 10), 0) order by i) from p $$;
-- eine ganze Fahrt: los, warten, ankommen
create or replace function t_fahr(p_n text, p_pin text, p_s text, p_e int, p_t numeric) returns jsonb language plpgsql as $$
declare a jsonb; begin
  a := ck_rekord_los(p_n, p_pin, p_s, p_e); if a ? 'err' then return a; end if;
  update ck_rekord_lauf set at = now() - make_interval(secs => p_t::double precision + 5) where id = (a->>'id')::bigint;
  return ck_rekord_fertig(p_n, p_pin, (a->>'id')::bigint, p_t, t_spur(p_s, p_t)) || jsonb_build_object('id', a->'id');
end $$;

select t_ok('falsche PIN', ck_rekord('Moritz','0000')->>'err' = 'falsche_pin' and ck_rekord_los('Moritz','0000','kast',0)->>'err' = 'falsche_pin' and ck_rekord_fertig('Moritz','0000',1,60,'[]')->>'err' = 'falsche_pin');
select t_ok('ohne Clan nicht', ck_rekord('Max','1111')->>'err' = 'fremd' and ck_rekord_los('Max','1111','kast',0)->>'err' = 'fremd');
insert into v values ('a', ck_rekord('Moritz','1234'));
select t_ok('zwei Strecken, die kurze zuerst', jsonb_array_length(j->'f') = 2 and j->'f'->0->>'s' = 'kast' and j->'f'->1->>'s' = 'allee') from v where k = 'a';
select t_ok('am Anfang: Vorgabe, keiner hält den Rekord, 100 € im Topf', (j->'f'->0->>'zeit')::numeric = 68 and j->'f'->0->>'von' is null and (j->'f'->0->>'topf')::int = 100 and j->'f'->0->'top' = '[]' and j->'f'->0->>'mein' is null and (j->'f'->0->>'mal')::int = 10 and not (j->'f'->0) ? 'weg') from v where k = 'a';
select t_ok('unbekannte Strecke, krummer Einsatz', ck_rekord_los('Moritz','1234','nix',0)->>'err' = 'format' and ck_rekord_los('Moritz','1234','kast',5000)->>'err' = 'format' and ck_rekord_los('Moritz','1234','kast',-50)->>'err' = 'format');

-- was der Server nicht glaubt
insert into v values ('b', ck_rekord_los('Kim','5555','kast',0));
select t_ok('schneller als die Uhr: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, t_spur('kast', 60))->>'err' = 'zeit') from v where k = 'b';
update ck_rekord_lauf set at = now() - interval '2 minutes';
select t_ok('fremde Fahrt melden: nein', ck_rekord_fertig('Moritz','1234',(j->>'id')::bigint, 60, t_spur('kast', 60))->>'err' = 'fahrt_weg') from v where k = 'b';
select t_ok('schneller als das Auto: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 30, t_spur('kast', 30))->>'err' = 'zeit') from v where k = 'b';
select t_ok('letztes Tor ausgelassen: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, t_spur('kast', 60, 1))->>'err' = 'format') from v where k = 'b';
select t_ok('Spur passt nicht zur Zeit: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 50, t_spur('kast', 60))->>'err' = 'format') from v where k = 'b';
select t_ok('Spur mit Sprung: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, jsonb_set(t_spur('kast', 60), '{300}', '[9000,9000,0]'))->>'err' = 'format') from v where k = 'b';
select t_ok('Spur einer anderen Strecke: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, t_spur('allee', 60))->>'err' = 'format') from v where k = 'b';
select t_ok('Unsinn statt Spur: nein', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, '{"a":1}')->>'err' = 'format' and ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, null)->>'err' = 'format') from v where k = 'b';

-- der erste Rekord, ohne Einsatz
insert into v select 'c', ck_rekord_fertig('Kim','5555',(j->>'id')::bigint, 60, t_spur('kast', 60)) from v where k = 'b';
select t_ok('Rekord ohne Einsatz: Topf bleibt liegen', (j->>'rekord')::boolean and (j->>'ewig')::boolean and (j->>'gewinn')::int = 0 and j->'f'->>'von' = 'Kim' and (j->'f'->>'zeit')::numeric = 60 and (j->'f'->>'topf')::int = 100 and (j->'f'->>'mein')::numeric = 60) from v where k = 'c';
select t_ok('Meldung für alle', exists (select 1 from ck_log where art = 'rekord' and wer = 'Kim' and ecke = 'kast' and ziel is null and wert = 6000));
select t_ok('Frist: sieben Tage', abs((j->'f'->>'bis')::bigint - ck_sek(now() + interval '7 days')) < 3) from v where k = 'c';
select t_ok('auf den eigenen Rekord setzt keiner, verbessern geht', ck_rekord_los('Kim','5555','kast',50)->>'err' = 'eigener' and ck_rekord_los('Kim','5555','kast',0) ? 'id');

-- um den Topf
insert into v values ('d', t_fahr('Moritz','1234','kast',50,62));
select t_ok('zu langsam: Einsatz liegt im Topf', not (j->>'rekord')::boolean and (j->>'gewinn')::int = 0 and (j->'f'->>'topf')::int = 150 and (j->'f'->>'mein')::numeric = 62 and (j->'f'->>'mal')::int = 9 and (j->>'zu')::numeric = 60) from v where k = 'd';
insert into v values ('e', ck_rekord_los('Moritz','1234','kast',50));
select t_ok('Geisterwagen fährt mit, Einsatz schon beim Start im Topf', jsonb_array_length(j->'f'->'weg') = 601 and (j->'f'->>'topf')::int = 200) from v where k = 'e';
insert into ck_push_abo (name, endpoint, p256dh, auth) values ('Kim', 'https://example.invalid/x', 'x', 'x'); update ck_spieler set gesehen = now() - interval '1 hour' where name = 'Kim';
insert into v values ('f', t_fahr('Moritz','1234','kast',50,58.5));
select t_ok('Rekord mit Einsatz: der ganze Topf', (j->>'rekord')::boolean and (j->>'gewinn')::int = 250 and (j->'f'->>'topf')::int = 0 and j->'f'->>'von' = 'Moritz') from v where k = 'f';
select t_ok('dieselbe Ankunft noch einmal: gleiche Antwort, Topf unverändert', q->>'gewinn' = '250' and (q->>'rekord')::boolean and (q->'f'->>'topf')::int = 0 and (select count(*) from ck_log where art = 'rekord') = 2) from (select ck_rekord_fertig('Moritz','1234',(j->>'id')::bigint, 40, t_spur('kast', 40)) q from v where k = 'f') a;
select t_ok('Kim erfährt es, auch wenn sie nicht spielt', exists (select 1 from ck_push_post where an = 'Kim' and titel = 'Dein Rekord ist weg') and exists (select 1 from ck_log where art = 'rekord' and wer = 'Moritz' and ziel = 'Kim'));
select t_ok('Tabelle: die drei Schnellsten, jeder einmal', t_info('Lea','7777','kast')->'top' = '[["Moritz",58.50],["Kim",60.00]]');
select t_ok('die andere Strecke ist davon unberührt', (t_info('Lea','7777','allee')->>'topf')::int = 100 and t_info('Lea','7777','allee')->>'von' is null);

-- der Topf wächst von allein, aber nicht ewig
update ck_rekord_topf set seit = now() - interval '61 hours' where strecke = 'kast';
select t_ok('nach zweieinhalb Tagen 250 €', (t_info('Lea','7777','kast')->>'topf')::int = 250);
update ck_rekord_topf set seit = now() - interval '90 days', stand = 30 where strecke = 'kast';
select t_ok('die Stadt legt höchstens 700 € hinein', (t_info('Lea','7777','kast')->>'topf')::int = 730);
update ck_rekord_topf set stand = 1990 where strecke = 'kast';
select t_ok('mehr als 2.000 € werden es nie', (t_info('Lea','7777','kast')->>'topf')::int = 2000);
insert into v values ('m', t_fahr('Lea','7777','kast',50,66));
select t_ok('auch nicht durch weitere Einsätze', (j->'f'->>'topf')::int = 2000 and (select stand from ck_rekord_topf where strecke = 'kast') = 2000) from v where k = 'm';
update ck_rekord_topf set stand = 0, seit = now() where strecke = 'kast';

-- zwei gleichzeitig: Der Rekord fällt, während Lea unterwegs ist
insert into v values ('g', ck_rekord_los('Lea','7777','kast',50)); update ck_rekord_lauf set at = now() - interval '2 minutes' where t is null;
insert into v values ('h', t_fahr('Kim','5555','kast',0,57));
insert into v select 'i', ck_rekord_fertig('Lea','7777',(j->>'id')::bigint, 58, t_spur('kast', 58)) from v where k = 'g';
select t_ok('schneller als beim Start verlangt, aber überholt: Einsatz zurück', not (j->>'rekord')::boolean and (j->>'gewinn')::int = 50 and (j->'f'->>'topf')::int = 0 and j->'f'->>'von' = 'Kim') from v where k = 'i';
insert into v select 'n' || i, t_fahr('Moritz','1234','kast',50,67) from generate_series(1, 8) i;
select t_ok('zehnmal am Tag, dann ist Schluss', (select string_agg(coalesce(j->>'err', 'ok'), ' ' order by k) from v where k like 'n%') = 'ok ok ok ok ok ok ok genug');
select t_ok('ohne Einsatz geht es weiter', t_fahr('Moritz','1234','kast',0,67) ? 'ok');

-- Rekorde verjähren, die beste Zeit überhaupt bleibt stehen
update ck_rekord_lauf set fertig = now() - interval '169 hours' where name = 'Kim' and t = 57;
select t_ok('nach sieben Tagen zählt der Nächstbeste', q->>'von' = 'Lea' and (q->>'zeit')::numeric = 58 and (q->>'ewig')::numeric = 57 and q->>'ewig_von' = 'Kim') from (select t_info('Ida','2222','kast') q) a;
insert into v values ('l', t_fahr('Ida','2222','kast',50,57.5));
select t_ok('Rekord, aber nicht die beste Zeit aller Zeiten', (j->>'rekord')::boolean and not (j->>'ewig')::boolean) from v where k = 'l';
insert into v values ('z', t_fahr('Ida','2222','allee',0,120));
select t_ok('langsamer als die Vorgabe: kein Rekord, keine Fahrspur, eigene Zeit trotzdem', not (j->>'rekord')::boolean and j->'f'->>'von' is null and (j->'f'->>'mein')::numeric = 120 and j->'f'->'top' = '[]' and exists (select 1 from ck_rekord_lauf where strecke = 'allee' and t = 120 and weg is null)) from v where k = 'z';
select t_ok('alte Fahrspuren werden weggeräumt', (select count(*) from ck_rekord_lauf where name = 'Moritz' and weg is not null) <= 5 and not exists (select 1 from ck_rekord_lauf a join ck_rekord_lauf b on a.name = b.name and a.strecke = b.strecke and a.weg is not null and b.t <= a.t and b.fertig > a.fertig));
select t_ok('gelöschtes Konto nimmt seine Zeiten mit', t_info('Lea','7777','kast')->>'von' = 'Ida'); delete from saves where name = 'Ida';
select t_ok('danach hält Lea den Rekord', t_info('Lea','7777','kast')->>'von' = 'Lea');

-- von außen kommt keiner an die Tabellen
do $$ declare x text; begin
  foreach x in array array['ck_rekord_lauf', 'ck_rekord_topf'] loop begin execute 'set local role anon'; execute 'select 1 from public.' || x || ' limit 1'; raise exception 'FEHLER: % lesbar', x; exception when insufficient_privilege then raise notice 'ok: % gesperrt', x; end; end loop;
  foreach x in array array['ck_rekord_strecken()', 'ck_rekord_tore(''[]'', ''[]'')', 'ck_fahrt_spur(1, ''[]'', 1, now())'] loop begin execute 'set local role anon'; execute 'select public.' || x; raise exception 'FEHLER: % offen', x; exception when insufficient_privilege then raise notice 'ok: % gesperrt', split_part(x, '(', 1); end; end loop;
end $$;
drop function t_info(text, text, text), t_spur(text, numeric, int), t_fahr(text, text, text, int, numeric);
select 'ALLES OK';

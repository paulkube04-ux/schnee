-- Prüft die Entscheidungsfahrt aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: aufsetzen wie für test-regeln.sql, dann: psql -f werkzeug/clankrieg/test-fahrt.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log, ck_push_post, ck_push_abo, ck_push_tor, ck_fahrt_zeit, ck_fahrt_versuch; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set anteil = '{}'::jsonb, wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Paul','4321'), schnee_register('Kim','5555'), schnee_register('Lea','7777'), schnee_register('Max','1111'), schnee_register('Ida','2222');
create temp table v (k text primary key, j jsonb);
-- eine Fahrspur aus geraden Stücken: p_m Meter in p_t Sekunden
create or replace function t_weg(p_m numeric, p_t numeric) returns jsonb language sql as $$ select jsonb_agg(jsonb_build_array(round(i * p_m / p_t), 7, 0) order by i) from generate_series(0, (p_t * 10)::int) i $$;
create or replace function t_vor(p_id bigint, p_s numeric) returns void language sql as $$ update ck_fahrt_versuch set at = now() - make_interval(secs => p_s::double precision) where id = p_id $$;
create or replace function t_f(p_n text, p_pin text, p_ecke text) returns jsonb language sql as $$ select ck_fahrt(p_n, p_pin, p_ecke)->'f'->0 $$;

-- SGB (Moritz, Lea) gegen die Wölfe (Kim, Max); Ida steht abseits
select ck_gruenden('Moritz','1234','SGB','benz') is not null, ck_gruenden('Kim','5555','Wölfe','taxi') is not null, ck_gruenden('Ida','2222','Abseits','taxi') is not null;
select ck_beitreten('Lea','7777',(select id from ck_clans where name='SGB'),'taxi') is not null, ck_beitreten('Max','1111',(select id from ck_clans where name='Wölfe'),'taxi') is not null;
update ck_spieler set naechte = 3;
update ck_ecken set wem = 'Moritz', halt = 3, ruhe_at = now(), seit = now() - interval '2 days' where ecke = 'gethse';
select t_ok('alle 19 Reviere haben eine Strecke', (select count(*) from ck_ecken e, lateral ck_fahrt_strecke(e.ecke) s where s.laenge between 700 and 1100 and s.vorgabe between 40 and 110) = 19);
select t_ok('ohne Wackeln kein Kampf', ck_fahrt('Moritz','1234',null)->'f' = '[]'::jsonb and ck_fahrt_los('Moritz','1234','gethse')->>'err' = 'zu_spaet');
select t_ok('Kim bringt es zum Wackeln', ck_treffer('Kim','5555','gethse',5)->>'art' = 'wackelt');

-- was jeder sieht
select t_ok('falsche PIN', ck_fahrt('Moritz','0000',null)->>'err' = 'falsche_pin' and ck_fahrt_los('Moritz','0000','gethse')->>'err' = 'falsche_pin' and ck_fahrt_fertig('Moritz','0000',1,60,'[]')->>'err' = 'falsche_pin');
insert into v values ('m', t_f('Lea','7777',null)), ('k', t_f('Max','1111',null));
select t_ok('Verteidiger sieht die Vorgabe und drei Versuche', j->>'seite' = 'v' and j->>'von' is null and (j->>'ziel')::numeric = (ck_fahrt_strecke('gethse')).vorgabe and (j->>'rest')::int = 3 and not j ? 'weg') from v where k='m';
select t_ok('Frist: 24 Stunden', abs((j->>'bis')::bigint - ck_sek(now() + interval '24 hours')) < 3) from v where k='m';
select t_ok('Angreifer sieht seine Seite', j->>'seite' = 'a') from v where k='k';
select t_ok('Ida hat damit nichts zu tun', ck_fahrt('Ida','2222',null)->'f' = '[]'::jsonb and ck_fahrt_los('Ida','2222','gethse')->>'err' = 'fremd_fahrt');

-- der Angreifer legt vor
insert into v values ('a1', ck_fahrt_los('Kim','5555','gethse'));
select (j->>'id')::bigint as a1 from v where k='a1' \gset
select t_ok('ein Versuch ist weg', (j->'f'->>'rest')::int = 2) from v where k='a1';
select t_ok('schneller als die Uhr geht nicht', ck_fahrt_fertig('Kim','5555',:a1,60,t_weg(999,60))->>'err' = 'zeit');
select t_vor(:a1, 64);
select t_ok('schneller als das Auto geht nicht', ck_fahrt_fertig('Kim','5555',:a1,25,t_weg(999,25))->>'err' = 'zeit');
select t_ok('ohne Fahrspur geht es nicht', ck_fahrt_fertig('Kim','5555',:a1,60,'[]')->>'err' = 'format' and ck_fahrt_fertig('Kim','5555',:a1,60,null)->>'err' = 'format');
select t_ok('Fahrspur mit Unfug', ck_fahrt_fertig('Kim','5555',:a1,60,(t_weg(999,60) || '["<b>"]'::jsonb) || '[[1,"x",3]]'::jsonb)->>'err' = 'format');
select t_ok('im Kreis auf dem Parkplatz zählt nicht', ck_fahrt_fertig('Kim','5555',:a1,60,t_weg(300,60))->>'err' = 'format');
select t_ok('fremde Fahrt', ck_fahrt_fertig('Max','1111',:a1,60,t_weg(999,60))->>'err' = 'fahrt_weg');
insert into v values ('a1f', ck_fahrt_fertig('Kim','5555',:a1,60.456,t_weg(999,60.4)));
select t_ok('Zeit steht', (j->>'neu')::boolean and not (j->>'sieg')::boolean and (j->>'t')::numeric = 60.46 and (j->'f'->>'zeit')::numeric = 60.46 and j->'f'->>'von' = 'Kim') from v where k='a1f';
select t_ok('Revier wackelt weiter', (select wackelt is not null and halt = 0 from ck_ecken where ecke='gethse'));
select t_ok('Meldung zeit', (select count(*) from ck_log where art='zeit' and wer='Kim' and ziel='Moritz' and wert=6046) = 1);
select t_ok('dieselbe Ankunft zweimal zählt einmal, die Antwort ist dieselbe', (select count(*) from ck_log where art='zeit') = 1 and (j->>'ok')::boolean and (j->>'neu')::boolean and (j->>'t')::numeric = 60.46 and (j->'f'->>'rest')::int = 2) from (select ck_fahrt_fertig('Kim','5555',:a1,50,t_weg(999,50)) j) q;
select t_ok('Geisterwagen nur auf Nachfrage', not t_f('Lea','7777',null) ? 'weg' and jsonb_array_length(t_f('Lea','7777','gethse')->'weg') = 605);
-- ein zweiter Angreifer, langsamer: die bessere Zeit bleibt
insert into v values ('a2', ck_fahrt_los('Max','1111','gethse')); select (j->>'id')::bigint as a2 from v where k='a2' \gset
select t_vor(:a2, 70);
select t_ok('langsamer ändert nichts', not (j->>'neu')::boolean and (j->'f'->>'zeit')::numeric = 60.46 and j->'f'->>'von' = 'Kim') from (select ck_fahrt_fertig('Max','1111',:a2,62,t_weg(999,62)) j) q;

-- verteidigen
insert into v values ('v1', ck_fahrt_los('Lea','7777','gethse')); select (j->>'id')::bigint as v1 from v where k='v1' \gset
select t_ok('Lea fährt gegen Kims Geist', j->'f'->>'von' = 'Kim' and jsonb_array_length(j->'f'->'weg') = 605 and (j->'f'->>'ziel')::numeric = 60.46) from v where k='v1';
select t_vor(:v1, 70);
select t_ok('gleiche Zeit reicht nicht', not (j->>'sieg')::boolean and (j->'f'->>'rest')::int = 2 and not (j->>'vorbei')::boolean) from (select ck_fahrt_fertig('Lea','7777',:v1,60.46,t_weg(999,60.4)) j) q;
select t_ok('zwei weitere Versuche, dann ist Schluss', (ck_fahrt_los('Lea','7777','gethse')->'f'->>'rest')::int = 1 and (ck_fahrt_los('Lea','7777','gethse')->'f'->>'rest')::int = 0 and ck_fahrt_los('Lea','7777','gethse')->>'err' = 'versuche');
select t_ok('Moritz hat seine eigenen drei', (t_f('Moritz','1234',null)->>'rest')::int = 3);
-- Heimvorteil
update ck_ecken set stufe = 2 where ecke='gethse'; select t_ok('Stufe 2: 1,5 Sekunden', (t_f('Moritz','1234',null)->>'ziel')::numeric = 61.96 and (t_f('Kim','5555',null)->>'ziel')::numeric = 60.46);
update ck_ecken set stufe = 3 where ecke='gethse'; select t_ok('Stufe 3: 3 Sekunden', (t_f('Moritz','1234',null)->>'ziel')::numeric = 63.46);
-- was beim Start galt, gilt bis ins Ziel
insert into v values ('v2', ck_fahrt_los('Moritz','1234','gethse')); select (j->>'id')::bigint as v2 from v where k='v2' \gset
insert into v values ('a3', ck_fahrt_los('Kim','5555','gethse')); select (j->>'id')::bigint as a3 from v where k='a3' \gset
select t_vor(:a3, 60); select t_ok('Kim legt nach', (ck_fahrt_fertig('Kim','5555',:a3,55,t_weg(999,55))->>'neu')::boolean);
select t_vor(:v2, 70);
insert into v values ('v2f', ck_fahrt_fertig('Moritz','1234',:v2,63,t_weg(999,63)));
select t_ok('Moritz schlägt die Zeit, die bei seinem Start stand', (j->>'sieg')::boolean and (j->>'zu')::numeric = 63.46) from v where k='v2f';
select t_ok('Revier steht bei 50 %, Boss bleibt', (select wem = 'Moritz' and halt = 50 and wackelt is null and ruhe_at > now() - interval '1 minute' and angreifer is null and stufe = 3 from ck_ecken where ecke='gethse'));
select t_ok('Meldung haelt mit Abstand', (select count(*) from ck_log where art='haelt' and wer='Moritz' and ziel='Kim' and wert=46) = 1);
select t_ok('Sieg noch einmal gemeldet: bleibt ein Sieg', (j->>'sieg')::boolean and not (j->>'vorbei')::boolean and (select count(*) from ck_log where art='haelt') = 1) from (select ck_fahrt_fertig('Moritz','1234',:v2,63,t_weg(999,63)) j) q;
select t_ok('Kampf vorbei', ck_fahrt('Kim','5555',null)->'f' = '[]'::jsonb and ck_fahrt_los('Lea','7777','gethse')->>'err' = 'zu_spaet');

-- das nächste Wackeln ist ein neuer Kampf: Versuche und Zeiten beginnen von vorn
update ck_ecken set halt = 2, ruhe_at = now() where ecke='gethse'; update ck_spieler set tat_at = null;
select t_ok('wackelt wieder', ck_treffer('Kim','5555','gethse',5)->>'art' = 'wackelt');
update ck_ecken set wackelt = wackelt - interval '1 hour' where ecke='gethse';
select t_ok('alles auf Anfang', j->>'von' is null and (j->>'zeit')::numeric = (ck_fahrt_strecke('gethse')).vorgabe and (j->>'rest')::int = 3) from (select t_f('Lea','7777',null) j) q;
insert into v values ('v3', ck_fahrt_los('Lea','7777','gethse')); select (j->>'id')::bigint as v3 from v where k='v3' \gset
insert into v values ('v4', ck_fahrt_los('Moritz','1234','gethse')); select (j->>'id')::bigint as v4 from v where k='v4' \gset
select t_vor(:v3, 90), t_vor(:v4, 90);
select t_ok('gegen die Vorgabe geht es auch', (ck_fahrt_fertig('Lea','7777',:v3,70,t_weg(999,70))->>'sieg')::boolean);
select t_ok('zwei gleichzeitig: der zweite kommt an, da steht es schon', (j->>'ok')::boolean and (j->>'vorbei')::boolean and not (j->>'sieg')::boolean and jsonb_typeof(j->'f') = 'null') from (select ck_fahrt_fertig('Moritz','1234',:v4,66,t_weg(999,66)) j) q;
select t_ok('nur einmal gemeldet', (select count(*) from ck_log where art='haelt') = 2);

-- Frist
update ck_ecken set halt = 2, ruhe_at = now() where ecke='gethse'; update ck_spieler set tat_at = null;
select t_ok('und nochmal', ck_treffer('Kim','5555','gethse',5)->>'art' = 'wackelt');
update ck_ecken set wackelt = now() - interval '23 hours 58 minutes' where ecke='gethse';
select t_ok('zwei Minuten vorher fährt keiner mehr los', ck_fahrt_los('Lea','7777','gethse')->>'err' = 'zu_knapp');
update ck_ecken set wackelt = now() - interval '23 hours 50 minutes' where ecke='gethse';
insert into v values ('v5', ck_fahrt_los('Lea','7777','gethse')); select (j->>'id')::bigint as v5 from v where k='v5' \gset
select t_vor(:v5, 90); update ck_fahrt_versuch set wackelt = wackelt - interval '20 minutes' where id = :v5; update ck_ecken set wackelt = wackelt - interval '20 minutes' where ecke='gethse';
select t_ok('nach Ablauf angekommen: gefallen', (j->>'vorbei')::boolean and not (j->>'sieg')::boolean) from (select ck_fahrt_fertig('Lea','7777',:v5,60,t_weg(999,60)) j) q;
select t_ok('gehört jetzt Kim', (select wem = 'Kim' and halt = 100 and wackelt is null and schutz is not null from ck_ecken where ecke='gethse'));

-- Clan verlassen: der Angreifer geht, der Kampf ist vorbei
update ck_ecken set schutz = null, halt = 2, ruhe_at = now(), seit = now() - interval '1 day' where ecke='gethse'; update ck_spieler set tat_at = null;
select t_ok('Lea holt zurück', ck_treffer('Lea','7777','gethse',5)->>'art' = 'wackelt');
insert into v values ('a6', ck_fahrt_los('Lea','7777','gethse')); select (j->>'id')::bigint as a6 from v where k='a6' \gset
select t_vor(:a6, 90); select ck_raus('Lea','7777',null) is not null;
select t_ok('wer raus ist, legt nichts mehr vor', (j->>'vorbei')::boolean and not (j->>'neu')::boolean) from (select ck_fahrt_fertig('Lea','7777',:a6,60,t_weg(999,60)) j) q;
-- andere Zahlen in ck_stadt.regeln wirken
update ck_stadt set regeln = regeln || '{"fahrt_max": 1}'; update ck_ecken set halt = 2, ruhe_at = now() where ecke='gethse'; update ck_spieler set tat_at = null;
select ck_treffer('Moritz','1234','gethse',5)->>'art';
select t_ok('Zahl der Versuche ist einstellbar', (ck_fahrt_los('Max','1111','gethse')->'f'->>'rest')::int = 0 and ck_fahrt_los('Max','1111','gethse')->>'err' = 'versuche');
-- niemand kommt an den Funktionen vorbei an die Tabellen
set role anon;
do $$ begin perform 1 from ck_fahrt_zeit; raise exception 'FEHLER: ck_fahrt_zeit lesbar'; exception when insufficient_privilege then raise notice 'ok: ck_fahrt_zeit gesperrt'; end $$;
do $$ begin perform 1 from ck_fahrt_versuch; raise exception 'FEHLER: ck_fahrt_versuch lesbar'; exception when insufficient_privilege then raise notice 'ok: ck_fahrt_versuch gesperrt'; end $$;
do $$ begin perform ck_fahrt_zahl('{}', 'fahrt_max'); raise exception 'FEHLER: ck_fahrt_zahl rufbar'; exception when insufficient_privilege then raise notice 'ok: innere Funktionen gesperrt'; end $$;
reset role;
select 'ALLES OK';

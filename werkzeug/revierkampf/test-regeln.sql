-- Prüft die Regeln aus supabase-revierkampf.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: Rollen anon und authenticated anlegen, supabase-setup.sql und supabase-revierkampf.sql laden, dann: psql -f werkzeug/revierkampf/test-regeln.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate rk_runden cascade; delete from saves;
select schnee_register('Moritz','1234'), schnee_register('Paul','4321'), schnee_register('Kim','5555'), schnee_register('Lea','7777');
create temp table v (k text primary key, j jsonb);
-- Karte: 6 Ecken in 2 Vierteln
insert into v values ('neu', rk_neu('moritz','1234','Kiezrunde','[{"e":"helmi","v":"helm"},{"e":"gethse","v":"helm"},{"e":"mauer","v":"gleim"},{"e":"falk","v":"gleim"},{"e":"kolle","v":"kolle"},{"e":"wasser","v":"kolle"}]','helmi','benz'));
select t_ok('Runde gegründet', (j->>'ok')::boolean and j->'runde'->>'code' ~ '^[A-HJ-NP-Z2-9]{5}$' and jsonb_array_length(j->'ecken') = 6 and j->>'ich' = 'Moritz') from v where k='neu';
select j->'runde'->>'code' as code from v where k='neu' \gset
select t_ok('falsche PIN', rk_stand('Moritz','0000',:'code',0)->>'err' = 'falsche_pin');
select t_ok('Fremder sieht nichts', rk_stand('Paul','4321',:'code',0)->>'err' = 'fremd');
select t_ok('Gast-Vorschau', (rk_bei('Paul','4321',lower(:'code'),null,'taxi')->>'gast')::boolean);
select t_ok('Zuhause eines anderen ist besetzt', rk_bei('Paul','4321',:'code','helmi','taxi')->>'err' = 'besetzt');
select t_ok('Paul tritt bei', (rk_bei('Paul','4321',:'code','mauer','suv')->>'ok')::boolean);
select t_ok('zwei Spieler, Farben 0 und 1', (select array_agg(farbe order by bei) from rk_spieler where code=:'code') = array[0,1]);
select t_ok('unbekannter Code', rk_bei('Paul','4321','ZZZZZ',null,'taxi')->>'err' = 'unbekannt');
-- Treffer auf Bandenecke
select t_ok('Treffer zu groß wird gekappt', (select (x->>'h')::int from jsonb_array_elements(rk_treffer('Moritz','1234',:'code','gethse',50)->'ecken') x where x->>'e'='gethse') = 92);
select t_ok('zu schnell', rk_treffer('Moritz','1234',:'code','gethse',5)->>'err' = 'zu_schnell');
update rk_spieler set tat_at = null, tat_summe = 0;
update rk_ecken set halt = 4 where code=:'code' and ecke='gethse';
select t_ok('Bandenecke fällt sofort', rk_treffer('Moritz','1234',:'code','gethse',6)->>'art' = 'nimmt');
select t_ok('gehört Moritz, geschützt', (select wem = 'Moritz' and halt = 100 and schutz > now() + interval '23 hours' from rk_ecken where code=:'code' and ecke='gethse'));
update rk_spieler set tat_at = null;
select t_ok('eigene Ecke', rk_treffer('Moritz','1234',:'code','gethse',5)->>'err' = 'eigen');
select t_ok('Zuhause unangreifbar', rk_treffer('Paul','4321',:'code','helmi',5)->>'err' = 'zuhause');
select t_ok('frisch übernommen = Schutz', rk_treffer('Paul','4321',:'code','gethse',5)->>'err' = 'schutz');
update rk_ecken set schutz = null where code=:'code';
select t_ok('Welpe greift keinen Spieler an', rk_treffer('Paul','4321',:'code','gethse',5)->>'err' = 'selbst_welpe');
update rk_spieler set naechte = 3 where name='Paul';
select t_ok('Welpe ist geschützt', rk_treffer('Paul','4321',:'code','gethse',5)->>'err' = 'welpe');
-- Nächte zählen
select t_ok('Nacht 1', (rk_sichern('Moritz','1234',:'code','{"money":500,"car":"benz"}',true)->>'naechte')::int = 1);
select t_ok('gleich nochmal zählt nicht', (rk_sichern('Moritz','1234',:'code','{"money":600}',true)->>'naechte')::int = 1);
select t_ok('laden', rk_laden('Moritz','1234',:'code')->'profil'->>'money' = '600');
update rk_spieler set naechte = 3 where name='Moritz';
-- Paul bringt Moritz' Ecke zum Wackeln
update rk_ecken set halt = 5 where code=:'code' and ecke='gethse';
select t_ok('wackelt', rk_treffer('Paul','4321',:'code','gethse',5)->>'art' = 'wackelt');
update rk_spieler set tat_at = null;
select t_ok('wackelnde Ecke nicht weiter angreifbar', rk_treffer('Paul','4321',:'code','gethse',5)->>'err' = 'wackelt');
-- zweite Ecke von Moritz: nur eine wackelt gleichzeitig
update rk_ecken set wem='Moritz', halt = 3, seit = now() where code=:'code' and ecke='kolle';
select t_ok('eine reicht', rk_treffer('Paul','4321',:'code','kolle',5)->>'art' = 'eine_reicht');
select t_ok('bleibt bei 1', (select halt = 1 and wackelt is null from rk_ecken where code=:'code' and ecke='kolle'));
-- Moritz verteidigt
select t_ok('verteidigt', (rk_halten('Moritz','1234',:'code','gethse')->>'ok')::boolean);
select t_ok('steht bei 50', (select halt = 50 and wackelt is null and angreifer is null from rk_ecken where code=:'code' and ecke='gethse'));
select t_ok('nochmal verteidigen geht nicht', rk_halten('Moritz','1234',:'code','gethse')->>'err' = 'zu_spaet');
-- erwischt: Ecke erholt sich
select t_ok('erwischt', (rk_erwischt('Paul','4321',:'code','gethse')->>'ok')::boolean);
select t_ok('erholt auf 75', (select halt = 75 from rk_ecken where code=:'code' and ecke='gethse'));
-- wackelt und fällt nach 24 h
update rk_spieler set tat_at = null, tat_summe = 0; update rk_ecken set halt = 2 where code=:'code' and ecke='gethse';
select t_ok('wackelt wieder', rk_treffer('Paul','4321',:'code','gethse',5)->>'art' = 'wackelt');
update rk_ecken set wackelt = now() - interval '23 hours' where code=:'code' and ecke='gethse';
select t_ok('nach 23 h noch Moritz', (select (x->>'o') = 'Moritz' from jsonb_array_elements(rk_stand('Paul','4321',:'code',0)->'ecken') x where x->>'e'='gethse'));
update rk_ecken set wackelt = now() - interval '25 hours', seit = now() - interval '30 hours' where code=:'code' and ecke='gethse';
update rk_runden set woche = rk_woche(now() - interval '2 days') where code=:'code';
select t_ok('nach 25 h gehört sie Paul', (select (x->>'o') = 'Paul' and (x->>'h')::int = 100 and x->>'s' is not null from jsonb_array_elements(rk_stand('Paul','4321',:'code',0)->'ecken') x where x->>'e'='gethse'));
select t_ok('Meldung faellt im Log', exists (select 1 from rk_log where code=:'code' and art='faellt' and wer='Paul' and ziel='Moritz' and at < now() - interval '50 minutes'));
select t_ok('Moritz bekommt Stunden gutgeschrieben', (select punkte > 20 from rk_spieler where name='Moritz'));
select rk_meine('Moritz','1234');
-- Wochenwertung
update rk_runden set woche = rk_woche(now()) - interval '7 days', pate = null where code=:'code';
update rk_runden set woche = rk_woche(woche + interval '12 hours') where code=:'code';
select rk_stand('Moritz','1234',:'code',0)->'runde';
select t_ok('Pate gekürt, Woche neu', (select pate is not null and woche = rk_woche(now()) and pate_bis > now() from rk_runden where code=:'code') and (select max(punkte) = 0 from rk_spieler where code=:'code'));
select jsonb_pretty(rk_stand('Moritz','1234',:'code',0)->'spieler');
select jsonb_pretty(rk_stand('Moritz','1234',:'code',0)->'log');
-- Verfall bei Inaktivität
update rk_spieler set gesehen = now() - interval '9 days' where name='Paul';
select t_ok('Pauls Ecke verfällt', (select count(*) from jsonb_array_elements(rk_stand('Moritz','1234',:'code',0)->'ecken') x where x->>'o'='Paul') = 1);
-- Dritter und vierter Spieler, verlassen
select t_ok('Kim tritt bei', (rk_bei('Kim','5555',:'code','falk','taxi')->>'ok')::boolean);
select t_ok('Kim kann Paul nicht rauswerfen', rk_raus('Kim','5555',:'code','Paul')->>'err' = 'fremd');
select t_ok('Chef wirft Paul raus', (rk_raus('Moritz','1234',:'code','paul')->>'ok')::boolean);
select t_ok('Pauls Ecken frei', not exists (select 1 from rk_ecken where code=:'code' and wem='Paul'));
select t_ok('Moritz geht', (rk_raus('Moritz','1234',:'code',null)->>'ok')::boolean);
select t_ok('Kim wird Chef', (select chef = 'Kim' from rk_runden where code=:'code'));
select t_ok('Kim geht', (rk_raus('Kim','5555',:'code',null)->>'aus')::boolean);
select t_ok('Runde weg', not exists (select 1 from rk_runden where code=:'code'));
-- Rechte: anon darf Tabellen nicht lesen, Funktionen schon
set role anon;
select t_ok('anon ruft rk_meine', (rk_meine('Lea','7777')->>'ok')::boolean);
do $$ begin begin perform * from rk_ecken; raise exception 'FEHLER: anon liest Tabelle'; exception when insufficient_privilege then raise notice 'ok: anon darf rk_ecken nicht lesen'; end; begin perform rk_abgleich('X'); raise exception 'FEHLER: anon ruft rk_abgleich'; exception when insufficient_privilege then raise notice 'ok: anon darf rk_abgleich nicht aufrufen'; end; end $$;
reset role;

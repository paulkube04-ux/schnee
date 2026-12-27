-- Prüft die Regeln aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: Rollen anon und authenticated anlegen, supabase-setup.sql und supabase-clankrieg.sql laden, dann: psql -f werkzeug/clankrieg/test-regeln.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, kasse_at = null;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Paul','4321'), schnee_register('Kim','5555'), schnee_register('Lea','7777'), schnee_register('Max','1111'), schnee_register('Ida','2222');
create temp table v (k text primary key, j jsonb);

-- Gast, gründen, beitreten
select t_ok('falsche PIN', ck_stand('Moritz','0000',0)->>'err' = 'falsche_pin');
select t_ok('ohne Clan ist man Gast und sieht 19 Reviere', (j->>'gast')::boolean and jsonb_array_length(j->'ecken') = 19 and jsonb_array_length(j->'spieler') = 0) from (select ck_stand('Moritz','1234',0) j) q;
select t_ok('Gast kann nicht angreifen', ck_treffer('Moritz','1234','helmi',5)->>'err' = 'fremd');
select t_ok('Clanname zu kurz', ck_gruenden('Moritz','1234','S','benz')->>'err' = 'clan_name');
select t_ok('Clanname mit Unfug', ck_gruenden('Moritz','1234','<b>SGB</b>','benz')->>'err' = 'clan_name');
insert into v values ('neu', ck_gruenden('moritz','1234','  SGB ','benz'));
select t_ok('Clan gegründet', (j->>'ok')::boolean and not (j->>'gast')::boolean and j->'clans'->0->>'name' = 'SGB' and j->'clans'->0->>'chef' = 'Moritz' and (j->'clans'->0->>'n')::int = 1 and j->>'ich' = 'Moritz') from v where k='neu';
select (j->'clans'->0->>'id')::bigint as sgb from v where k='neu' \gset
select t_ok('Clan startet ohne Revier', (select count(*) from ck_ecken where wem is not null) = 0);
select t_ok('zweimal gründen geht nicht', ck_gruenden('Moritz','1234','Nochmal','benz')->>'err' = 'im_clan');
select t_ok('Name vergeben (Groß/klein egal)', ck_gruenden('Kim','5555','sgb','taxi')->>'err' = 'clan_vergeben');
select t_ok('unbekannter Clan', ck_beitreten('Paul','4321',999999,'suv')->>'err' = 'clan_weg');
select t_ok('Paul tritt bei', (ck_beitreten('Paul','4321',:sgb,'suv')->>'ok')::boolean);
select t_ok('Lea tritt bei', (ck_beitreten('Lea','7777',:sgb,'taxi')->>'ok')::boolean);
select t_ok('vierter passt nicht mehr', ck_beitreten('Kim','5555',:sgb,'taxi')->>'err' = 'clan_voll');
select t_ok('Nummern 0, 1, 2', (select array_agg(nr order by bei) from ck_spieler) = array[0,1,2]);
insert into v values ('kim', ck_gruenden('Kim','5555','Die Wölfe','taxi'));
select (select (x->>'id')::bigint from jsonb_array_elements(j->'clans') x where x->>'name' = 'Die Wölfe') as wolf from v where k='kim' \gset
select t_ok('zweiter Clan, andere Farbe', (select count(distinct farbe) from ck_clans) = 2);
select t_ok('Max zu den Wölfen', (ck_beitreten('Max','1111',:wolf,'taxi')->>'ok')::boolean);

-- Treffer auf Bandenrevier
select t_ok('Treffer zu groß wird gekappt', (select (x->>'h')::int from jsonb_array_elements(ck_treffer('Moritz','1234','gethse',50)->'ecken') x where x->>'e'='gethse') = 92);
select t_ok('zu schnell', ck_treffer('Moritz','1234','gethse',5)->>'err' = 'zu_schnell');
update ck_spieler set tat_at = null, tat_summe = 0;
update ck_ecken set halt = 4 where ecke='gethse';
select t_ok('Bandenrevier fällt sofort', ck_treffer('Moritz','1234','gethse',6)->>'art' = 'nimmt');
select t_ok('Moritz ist Boss, geschützt', (select wem = 'Moritz' and halt = 100 and schutz > now() + interval '23 hours' from ck_ecken where ecke='gethse'));
update ck_spieler set tat_at = null;
select t_ok('eigenes Revier', ck_treffer('Moritz','1234','gethse',5)->>'err' = 'eigen');
select t_ok('Revier des eigenen Clans', ck_treffer('Paul','4321','gethse',5)->>'err' = 'eigen');
select t_ok('frisch übernommen = Schutz', ck_treffer('Kim','5555','gethse',5)->>'err' = 'schutz');
update ck_ecken set schutz = null;
select t_ok('erste Nacht: nur Banden', ck_treffer('Kim','5555','gethse',5)->>'err' = 'selbst_welpe');
select t_ok('Nacht 1', (ck_sichern('Kim','5555','{"money":500,"car":"benz"}',true)->>'naechte')::int = 1);
select t_ok('gleich nochmal zählt nicht', (ck_sichern('Kim','5555','{"money":600}',true)->>'naechte')::int = 1);
select t_ok('laden', ck_laden('Kim','5555')->'profil'->>'money' = '600');
update ck_spieler set naechte = 1;

-- Clanrevier wackelt, Clan verteidigt
update ck_ecken set halt = 5 where ecke='gethse';
select t_ok('Clanrevier wackelt', ck_treffer('Kim','5555','gethse',8)->>'art' = 'wackelt');
select t_ok('wackelt, Boss bleibt', (select wem = 'Moritz' and halt = 0 and wackelt is not null and angreifer = 'Kim' from ck_ecken where ecke='gethse'));
update ck_spieler set tat_at = null;
select t_ok('wackelndes Revier nicht nochmal', ck_treffer('Max','1111','gethse',5)->>'err' = 'wackelt');
-- beim selben Clan wackelt nur eins: Paul holt sich eins, Max (Wölfe) bringt es auf 0
update ck_ecken set halt = 3 where ecke='helmi';
select t_ok('Paul holt Helmholtzplatz', ck_treffer('Paul','4321','helmi',5)->>'art' = 'nimmt');
update ck_ecken set schutz = null, halt = 2 where ecke='helmi'; update ck_spieler set tat_at = null;
select t_ok('eins reicht: zweites Revier desselben Clans wackelt nicht', ck_treffer('Max','1111','helmi',5)->>'art' = 'eine_reicht');
select t_ok('bleibt bei 1', (select halt = 1 and wackelt is null from ck_ecken where ecke='helmi'));
select t_ok('Angreifer kann nicht verteidigen', ck_halten('Kim','5555','gethse')->>'err' = 'zu_spaet');
select t_ok('Clankollege verteidigt', (ck_halten('Lea','7777','gethse')->>'ok')::boolean);
select t_ok('steht wieder bei 50, Boss bleibt Moritz', (select wem = 'Moritz' and halt = 50 and wackelt is null and angreifer is null from ck_ecken where ecke='gethse'));
select t_ok('Meldung haelt', (select count(*) from ck_log where art='haelt' and wer='Lea' and ziel='Kim') = 1);

-- nicht verteidigt: fällt nach 24 Stunden an den Angreifer
update ck_ecken set halt = 2 where ecke='gethse'; update ck_spieler set tat_at = null;
select t_ok('wackelt wieder', ck_treffer('Kim','5555','gethse',5)->>'art' = 'wackelt');
update ck_ecken set wackelt = now() - interval '23 hours' where ecke='gethse';
select t_ok('nach 23 Stunden noch nicht', (select (x->>'o') = 'Moritz' from jsonb_array_elements(ck_stand('Kim','5555',0)->'ecken') x where x->>'e'='gethse'));
update ck_ecken set wackelt = now() - interval '25 hours' where ecke='gethse';
select t_ok('nach 25 Stunden gehört es Kim', (select (x->>'o') = 'Kim' and (x->>'h')::int = 100 and x->>'s' is not null from jsonb_array_elements(ck_stand('Kim','5555',0)->'ecken') x where x->>'e'='gethse'));
select t_ok('Meldung faellt', (select count(*) from ck_log where art='faellt' and wer='Kim' and ziel='Moritz') = 1);
select t_ok('zu spät verteidigt', ck_halten('Moritz','1234','gethse')->>'err' = 'zu_spaet');

-- ein Boss hält höchstens drei
update ck_ecken set schutz = null; update ck_spieler set tat_at = null, tat_summe = 0;
update ck_ecken set halt = 1 where ecke in ('mauer','falk','jahn','arnim');
select t_ok('Kim holt Nummer 2', ck_treffer('Kim','5555','mauer',5)->>'art' = 'nimmt'); update ck_spieler set tat_at = null;
select t_ok('Kim holt Nummer 3', ck_treffer('Kim','5555','falk',5)->>'art' = 'nimmt'); update ck_spieler set tat_at = null;
select t_ok('Nummer 4 geht nicht', ck_treffer('Kim','5555','jahn',5)->>'art' = 'voll');
select t_ok('bleibt bei der Bande', (select wem is null and halt = 1 from ck_ecken where ecke='jahn'));
select t_ok('Max aus demselben Clan darf', ck_treffer('Max','1111','jahn',5)->>'art' = 'nimmt');

-- erwischt
update ck_ecken set schutz = null, halt = 40 where ecke='helmi'; update ck_spieler set tat_at = null;
select t_ok('erwischt', (ck_erwischt('Max','1111','helmi')->>'ok')::boolean);
select t_ok('Revier erholt sich um 25', (select halt = 65 from ck_ecken where ecke='helmi'));
select t_ok('im eigenen Clan gibt es kein Erwischen', ck_erwischt('Lea','7777','helmi')->>'err' = 'ecke');

-- Kasse: 30 € pro Stunde für den Boss, höchstens 12 Stunden
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null where ecke='helmi';
select t_ok('Stand zeigt Stufe und Kassenbeginn', (select (x->>'st')::int = 1 and abs((x->>'k')::bigint - ck_sek(now() - interval '4 hours')) <= 2 from jsonb_array_elements(ck_stand('Paul','4321',0)->'ecken') x where x->>'e'='helmi'));
select t_ok('Bandenrevier hat keine Kasse', (select x->>'k' is null from jsonb_array_elements(ck_stand('Paul','4321',0)->'ecken') x where x->>'e'='wasser'));
select t_ok('nur der Boss holt ab, nicht der Clankollege', ck_kasse('Lea','7777','helmi')->>'err' = 'nicht_boss');
select t_ok('4 Stunden = 120 €', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 120);
select t_ok('danach ist sie leer', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 0);
update ck_ecken set seit = now() - interval '30 hours', kasse_at = null where ecke='helmi';
select t_ok('Deckel: nach 30 Stunden liegen 360 € drin', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 360);
-- Sicherheitsstufen
select t_ok('Ausbau nur durch den Boss', ck_ausbau('Lea','7777','helmi')->>'err' = 'nicht_boss');
select t_ok('Stufe 2', (ck_ausbau('Paul','4321','helmi')->>'stufe')::int = 2);
select t_ok('Stufe 3', (ck_ausbau('Paul','4321','helmi')->>'stufe')::int = 3);
select t_ok('mehr als 3 geht nicht', ck_ausbau('Paul','4321','helmi')->>'err' = 'stufe_max');
select t_ok('Stufe steht im Stand, Meldung an den Clan', (select (x->>'st')::int = 3 from jsonb_array_elements(ck_stand('Kim','5555',0)->'ecken') x where x->>'e'='helmi') and (select count(*) from ck_log where art='ausbau' and wer='Paul') = 2);
-- Beute: wer ein Revier zum Wackeln bringt, nimmt die halbe Kasse mit
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null, halt = 3, schutz = null where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0;
insert into v values ('beute', ck_treffer('Max','1111','helmi',5));
select t_ok('wackelt, die halbe Kasse ist Beute', j->>'art' = 'wackelt' and (j->>'beute')::int = 60) from v where k='beute';
select t_ok('Meldung nennt den Betrag', (select wert = 60 from ck_log where art='wackelt' and ecke='helmi' order by id desc limit 1));
select t_ok('die andere Hälfte bleibt dem Boss', (ck_kasse('Paul','4321','helmi')->>'eur')::int between 59 and 60);
-- fällt das Revier, beginnt der neue Boss bei Stufe 1
update ck_ecken set wackelt = now() - interval '25 hours' where ecke='helmi';
select t_ok('gefallen: neuer Boss, Stufe 1', (select (x->>'o') = 'Max' and (x->>'st')::int = 1 from jsonb_array_elements(ck_stand('Max','1111',0)->'ecken') x where x->>'e'='helmi'));
select t_ok('seine Kasse zählt ab der Übernahme: 1 Stunde = 30 €', (ck_kasse('Max','1111','helmi')->>'eur')::int = 30);
select t_ok('Bandentreffer bringt keine Beute', (ck_treffer('Lea','7777','wasser',5)->>'beute')::int = 0);
-- zurück auf den Stand davor
update ck_ecken set wem = 'Paul', stufe = 1, kasse_at = null, wackelt = null, angreifer = null, halt = 65, schutz = null where ecke='helmi';
update ck_ecken set halt = 100 where ecke='wasser'; update ck_spieler set punkte = 0 where name = 'Paul'; update ck_spieler set tat_at = null, tat_summe = 0;

-- Punkte und Krone
update ck_ecken set seit = now() - interval '10 hours' where wem is not null;
update ck_stadt set woche = ck_woche(now() - interval '8 days');
insert into v values ('wo', ck_stand('Moritz','1234',0));
select t_ok('Krone an den Clan mit den meisten Revierstunden', j->'runde'->>'pate' = 'Die Wölfe' and (select count(*) from ck_log where art='krone' and wer='Die Wölfe') = 1) from v where k='wo';

-- Clan verlassen: Reviere bleiben im Clan, solange jemand Platz hat
select t_ok('Fremder kann niemanden rauswerfen', ck_raus('Lea','7777','Moritz')->>'err' = 'fremd');
select t_ok('Kim geht', (ck_raus('Kim','5555',null)->>'gast')::boolean);
select t_ok('Kims Reviere: drei, Max hatte eins, also zwei an Max, eins an die Bande', (select count(*) from ck_ecken where wem = 'Max') = 3 and (select count(*) from ck_ecken where wem = 'Kim') = 0);
select t_ok('Max ist jetzt Chef', (select chef = 'Max' from ck_clans where id = :wolf));
select t_ok('Kims Spielstand bleibt', ck_laden('Kim','5555')->'profil'->>'money' = '600');
select t_ok('Kim kann woanders hin', ck_beitreten('Kim','5555',:sgb,'taxi')->>'err' = 'clan_voll');
select t_ok('Chef wirft raus', (ck_raus('Moritz','1234','lea')->>'ok')::boolean);
select t_ok('Lea ist ohne Clan', (select clan is null from ck_spieler where name='Lea'));
select t_ok('Kim tritt SGB bei', (ck_beitreten('Kim','5555',:sgb,'taxi')->>'ok')::boolean);
select t_ok('letzter geht', (ck_raus('Max','1111',null)->>'ok')::boolean);
select t_ok('Clan weg, Reviere an die Banden', not exists (select 1 from ck_clans where id = :wolf) and (select count(*) from ck_ecken where wem = 'Max') = 0);

-- Rechte: anon kommt nur über die Funktionen
set role anon;
do $$ begin begin perform * from public.ck_spieler; raise exception 'FEHLER: anon liest ck_spieler'; exception when insufficient_privilege then raise notice 'ok: anon liest keine Tabelle'; end; end $$;
do $$ begin begin perform public.ck_bild(0); raise exception 'FEHLER: anon ruft ck_bild'; exception when insufficient_privilege then raise notice 'ok: anon ruft keine interne Funktion'; end; end $$;
do $$ declare e public.ck_ecken; r public.ck_stadt; begin begin perform public.ck_kasse_eur(e, r, now()); raise exception 'FEHLER: anon ruft ck_kasse_eur'; exception when insufficient_privilege then raise notice 'ok: anon rechnet keine Kasse selbst'; end; end $$;
select t_ok('anon ruft ck_stand', (ck_stand('Moritz','1234',0)->>'ok')::boolean);
reset role;
select 'ALLE REGELN BESTANDEN';

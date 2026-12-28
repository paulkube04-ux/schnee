-- Prüft die Regeln aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: Rollen anon und authenticated anlegen, supabase-setup.sql und supabase-clankrieg.sql laden, dann: psql -f werkzeug/clankrieg/test-regeln.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log, ck_push_post, ck_push_abo, ck_push_tor; update ck_geheim set vapid_priv = null, vapid_pub = null, push_url = null, push_key = null, ping_at = null; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, fang = 0, ruhe_at = null, aus = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null, anteil = '{}'::jsonb;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Paul','4321'), schnee_register('Kim','5555'), schnee_register('Lea','7777'), schnee_register('Max','1111'), schnee_register('Ida','2222');
create temp table v (k text primary key, j jsonb);
-- eine Entscheidungsfahrt zum Prüfen: losfahren, so tun, als wäre die Zeit vergangen, ankommen (alles Weitere dazu in test-fahrt.sql)
create or replace function t_fahrt(p_n text, p_pin text, p_ecke text, p_t numeric) returns jsonb language plpgsql as $$
declare j jsonb := ck_fahrt_los(p_n, p_pin, p_ecke); begin
  if j->>'err' is not null then return j; end if;
  update ck_fahrt_versuch set at = now() - make_interval(secs => p_t::double precision + 4) where id = (j->>'id')::bigint;
  return ck_fahrt_fertig(p_n, p_pin, (j->>'id')::bigint, p_t, (select jsonb_agg(jsonb_build_array(round(i * (ck_fahrt_strecke(p_ecke)).laenge * 10 / (p_t * 10)), 0, 0) order by i) from generate_series(0, (p_t * 10)::int) i));
end $$;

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
select t_ok('hinfahren allein hält nichts mehr', ck_halten('Lea','7777','gethse')->>'err' = 'fahrt' and (select wackelt is not null from ck_ecken where ecke='gethse'));
select t_ok('Angreifer legt nur vor', (j->>'neu')::boolean and not (j->>'sieg')::boolean) from (select t_fahrt('Kim','5555','gethse',60) j) q;
select t_ok('Clankollege verteidigt', (t_fahrt('Lea','7777','gethse',58)->>'sieg')::boolean);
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
select t_ok('zu spät verteidigt', ck_fahrt_los('Moritz','1234','gethse')->>'err' = 'zu_spaet');

-- ein Boss hält höchstens drei
update ck_ecken set schutz = null; update ck_spieler set tat_at = null, tat_summe = 0;
update ck_ecken set halt = 1 where ecke in ('mauer','falk','jahn','arnim');
select t_ok('Kim holt Nummer 2', ck_treffer('Kim','5555','mauer',5)->>'art' = 'nimmt'); update ck_spieler set tat_at = null;
select t_ok('Kim holt Nummer 3', ck_treffer('Kim','5555','falk',5)->>'art' = 'nimmt'); update ck_spieler set tat_at = null;
insert into v values ('erbe', ck_treffer('Kim','5555','jahn',5)); update ck_spieler set tat_at = null;
select t_ok('Nummer 4: Kim ist voll, das Revier geht an Max aus ihrem Clan', j->>'art' = 'nimmt' and j->>'erbe' = 'Max') from v where k='erbe';
select t_ok('Max ist dort Boss, mit Schutz', (select wem = 'Max' and halt = 100 and schutz > now() from ck_ecken where ecke='jahn'));
select t_ok('Meldung nennt, wer es bekam', (select wer = 'Kim' and ziel = 'Max' from ck_log where art='nimmt' and ecke='jahn'));
-- ein Clan hält höchstens so viele, wie die Regel sagt (hier für die Probe: 4)
update ck_stadt set regeln = regeln || '{"clan_rev_max":4}';
insert into v values ('clanvoll', ck_treffer('Max','1111','arnim',5)); update ck_spieler set tat_at = null;
select t_ok('Clan voll: das fünfte bleibt bei 1 % stehen', j->>'art' = 'voll' and (j->>'clan_voll')::boolean and (select wem is null and halt = 1 from ck_ecken where ecke='arnim')) from v where k='clanvoll';
update ck_stadt set regeln = regeln - 'clan_rev_max';
select t_ok('ohne Sonderregel gilt wieder 5', ck_zahl((select regeln from ck_stadt), 'clan_rev_max') = 5);
-- Erholung: jede volle Stunde ohne Angriff ein Prozent
update ck_ecken set halt = 50, ruhe_at = now() - interval '3 hours 10 minutes' where ecke='arnim'; select ck_abgleich();
select t_ok('nach gut 3 Stunden Ruhe: 53 %, die angebrochene Stunde zählt weiter', (select halt = 53 and ruhe_at between now() - interval '11 minutes' and now() - interval '9 minutes' from ck_ecken where ecke='arnim'));
select ck_abgleich(); select t_ok('gleich nochmal ändert nichts', (select halt = 53 from ck_ecken where ecke='arnim'));
update ck_ecken set halt = 99, ruhe_at = now() - interval '9 hours' where ecke='arnim'; select ck_abgleich();
select t_ok('mehr als 100 % gibt es nicht', (select halt = 100 from ck_ecken where ecke='arnim'));
update ck_ecken set halt = 60, ruhe_at = now() - interval '50 minutes' where ecke='arnim';
insert into v values ('ruhe', ck_treffer('Max','1111','arnim',5)); update ck_spieler set tat_at = null;
select t_ok('ein Treffer stellt die Uhr der Erholung neu', (select j->>'art' = 'treffer' from v where k='ruhe') and (select halt = 55 and ruhe_at > now() - interval '5 seconds' from ck_ecken where ecke='arnim'));
update ck_ecken set halt = 100, ruhe_at = null where ecke='arnim';
-- Neue greifen zuerst nur Banden an, aber nur solange die Banden genug Reviere haben
select k.ecke as fremd from ck_ecken k join ck_spieler o on o.name = k.wem where o.clan <> :wolf limit 1 \gset
select halt as fremd_h from ck_ecken where ecke = :'fremd' \gset
update ck_ecken set schutz = null, halt = 100 where ecke = :'fremd'; update ck_spieler set naechte = 0, tat_at = null where name = 'Max';
select t_ok('Neuling: Clanrevier gesperrt, solange die Banden genug haben', ck_treffer('Max','1111',:'fremd',1)->>'err' = 'selbst_welpe');
update ck_stadt set regeln = regeln || '{"welpen_banden":99}';
insert into v values ('welpe', ck_treffer('Max','1111',:'fremd',1)); update ck_spieler set tat_at = null, naechte = 2 where name = 'Max';
select t_ok('haben die Banden zu wenig, darf auch der Neuling an Clanreviere', j->>'art' = 'treffer') from v where k='welpe';
update ck_stadt set regeln = regeln - 'welpen_banden'; update ck_ecken set halt = :fremd_h, ruhe_at = null where ecke = :'fremd';

-- erwischt
update ck_ecken set schutz = null, halt = 40 where ecke='helmi'; update ck_spieler set tat_at = null;
select t_ok('erwischt', (ck_erwischt('Max','1111','helmi')->>'ok')::boolean);
select t_ok('Revier erholt sich um 25', (select halt = 65 from ck_ecken where ecke='helmi'));
select t_ok('im eigenen Clan gibt es kein Erwischen', ck_erwischt('Lea','7777','helmi')->>'err' = 'ecke');

-- Kasse: 20 € pro Stunde für den Boss, höchstens 24 Stunden
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null where ecke='helmi';
select t_ok('Stand zeigt Stufe und Kassenbeginn', (select (x->>'st')::int = 1 and abs((x->>'k')::bigint - ck_sek(now() - interval '4 hours')) <= 2 from jsonb_array_elements(ck_stand('Paul','4321',0)->'ecken') x where x->>'e'='helmi'));
select t_ok('Bandenrevier hat keine Kasse', (select x->>'k' is null from jsonb_array_elements(ck_stand('Paul','4321',0)->'ecken') x where x->>'e'='wasser'));
select t_ok('nur der Boss holt ab, nicht der Clankollege', ck_kasse('Lea','7777','helmi')->>'err' = 'nicht_boss');
select t_ok('4 Stunden = 80 €', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 80);
select t_ok('danach ist sie leer', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 0);
update ck_ecken set seit = now() - interval '30 hours', kasse_at = null where ecke='helmi';
select t_ok('Deckel: nach 30 Stunden liegen 480 € drin (24 Stunden)', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 480);
-- Sicherheitsstufen
select t_ok('Ausbau nur durch den Boss', ck_ausbau('Lea','7777','helmi')->>'err' = 'nicht_boss');
select t_ok('Stufe 2', (ck_ausbau('Paul','4321','helmi')->>'stufe')::int = 2);
select t_ok('Stufe 3 gibt es nicht zu kaufen', ck_ausbau('Paul','4321','helmi')->>'err' = 'kein_gast');
update ck_stadt set regeln = regeln || '{"lauf_gast":0}';
select t_ok('Stufe 3, wenn die Regel aus ist', (ck_ausbau('Paul','4321','helmi')->>'stufe')::int = 3);
update ck_stadt set regeln = regeln - 'lauf_gast';
select t_ok('mehr als 3 geht nicht', ck_ausbau('Paul','4321','helmi')->>'err' = 'stufe_max');
select t_ok('Ticker ausbauen nur durch den Boss', ck_ticker('Lea','7777','helmi','tempo')->>'err' = 'nicht_boss');
select t_ok('Ticker: unbekannte Art wird abgewiesen', ck_ticker('Paul','4321','helmi','mauer')->>'err' = 'art');
select t_ok('Ticker schneller: Stufe 1', (ck_ticker('Paul','4321','helmi','tempo')->>'stufe')::int = 1);
select t_ok('Ticker schneller: Stufe 2', (ck_ticker('Paul','4321','helmi','tempo')->>'stufe')::int = 2);
select t_ok('Ticker schneller: mehr als 2 geht nicht', ck_ticker('Paul','4321','helmi','tempo')->>'err' = 'stufe_max');
select t_ok('Ticker schlauer: Stufe 1', (ck_ticker('Paul','4321','helmi','kopf')->>'stufe')::int = 1);
select t_ok('Bild zeigt Tempo 2 und Köpfchen 1', (select (x->>'tp')::int = 2 and (x->>'kp')::int = 1 from jsonb_array_elements(ck_bild(null)->'ecken') x where x->>'e' = 'helmi'));
select t_ok('Preise für den Ticker-Ausbau stehen in den Regeln', (ck_bild(null)->'runde'->'regeln'->>'tempo2_eur')::int = 900 and (ck_bild(null)->'runde'->'regeln'->>'kopf1_eur')::int = 400);
select t_ok('Stufe steht im Stand, Meldung an den Clan', (select (x->>'st')::int = 3 from jsonb_array_elements(ck_stand('Kim','5555',0)->'ecken') x where x->>'e'='helmi') and (select count(*) from ck_log where art='ausbau' and wer='Paul') = 2);
-- Läufer: jeder weitere bringt 10 € pro Stunde dazu, und was sie Erwischten abnehmen, liegt in der Kasse
update ck_ecken set seit = now() - interval '2 hours', kasse_at = null, fang = 0 where ecke='helmi'; update ck_spieler set fang_at = null;
select t_ok('drei Läufer: 2 Stunden = 80 €', (ck_kasse('Paul','4321','helmi')->>'eur')::int = 80);
select t_ok('Clankollege kann nichts heimbringen lassen', ck_fang('Lea','7777','helmi',100)->>'err' = 'ecke');
select t_ok('Bandenrevier: das Geld ist einfach weg', (ck_fang('Max','1111','wasser',100)->>'eur')::int = 0);
insert into v values ('fang', ck_fang('Max','1111','helmi',150));
select t_ok('Läufer bringen 150 € vom Erwischten heim', (j->>'eur')::int = 150 and (select fang from ck_ecken where ecke='helmi') = 150 and (select count(*) from ck_log where art='fang' and wer='Max' and ziel='Paul' and wert=150) = 1) from v where k='fang';
insert into v values ('fang2', ck_fang('Max','1111','helmi',150));
select t_ok('gleich noch einmal zählt nicht', (j->>'eur')::int = 0 and (select fang from ck_ecken where ecke='helmi') = 150) from v where k='fang2';
update ck_spieler set fang_at = null;
select t_ok('höchstens 400 € auf einmal', (ck_fang('Max','1111','helmi',99999)->>'eur')::int = 400);
select t_ok('Bild zeigt, was die Läufer heimgebracht haben', (select (x->>'f')::int = 550 from jsonb_array_elements(ck_bild(null)->'ecken') x where x->>'e' = 'helmi'));
update ck_ecken set fang = 1450 where ecke='helmi'; update ck_spieler set fang_at = null;
select t_ok('mehr als 1.500 € davon liegen nie in der Kasse', (ck_fang('Max','1111','helmi',300)->>'eur')::int = 50);
update ck_ecken set fang = 550, seit = now() - interval '1 hours', kasse_at = null where ecke='helmi';
insert into v values ('fangk', ck_kasse('Paul','4321','helmi'));
select t_ok('der Boss holt beides ab: 40 € verdient und 550 € heimgebracht', (j->>'eur')::int = 590 and (select fang from ck_ecken where ecke='helmi') = 0) from v where k='fangk';
update ck_ecken set seit = now() - interval '4 hours', kasse_at = now() - interval '1 seconds' where ecke='helmi'; update ck_spieler set fang_at = null;
-- der Boss stellt den Angreifer selbst: das Revier erholt sich um das, was der gerade weggenommen hat
update ck_ecken set halt = 40, wackelt = null, angreifer = null, schutz = null where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 30, tat_start = now() where name = 'Max';
select t_ok('gestellt: der eigene Clan zählt nicht', ck_gestellt('Lea','7777','helmi',30)->>'err' = 'ecke');
insert into v values ('gest', ck_gestellt('Max','1111','helmi',30));
select t_ok('gestellt: 30 % genommen, 30 % zurück', (j->>'ok')::boolean and (select halt from ck_ecken where ecke='helmi') = 70 and (select count(*) from ck_log where art='gestellt' and wer='Max' and ziel='Paul') = 1) from v where k='gest';
update ck_spieler set tat_at = null, tat_summe = 5, tat_start = now() where name = 'Max';
insert into v values ('gest2', ck_gestellt('Max','1111','helmi',90));
select t_ok('gestellt: nie mehr, als er wirklich getroffen hat, aber mindestens 25', (select halt from ck_ecken where ecke='helmi') = 95) from v where k='gest2';
update ck_ecken set halt = 100 where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0 where name = 'Max';
-- Läufer einzeln abziehen: der getroffene fällt ein paar Minuten aus
update ck_ecken set stufe = 2, aus = '{}'::jsonb, bunker_at = null where ecke='helmi';
select t_ok('Läufer aus: nur gleich nach einem Treffer', ck_lauf_aus('Max','1111','helmi',0)->>'err' = 'zu_spaet');
insert into v values ('la0', ck_treffer('Max','1111','helmi',5));
insert into v values ('la1', ck_lauf_aus('Max','1111','helmi',1));
select t_ok('Läufer aus: steht im Bild, für 5 Minuten', (select (x->'x'->>'1')::bigint between ck_sek(now()) + 290 and ck_sek(now()) + 310 from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi')) from v where k='la1';
select t_ok('Läufer aus: einen dritten gibt es dort nicht', ck_lauf_aus('Max','1111','helmi',2)->>'err' = 'ecke');
select t_ok('Läufer aus: der eigene Clan nicht', ck_lauf_aus('Lea','7777','helmi',0)->>'err' = 'ecke');
update ck_ecken set aus = jsonb_build_object('0', ck_sek(now()) - 5, '1', ck_sek(now()) + 200) where ecke='helmi';
insert into v values ('la2', ck_lauf_aus('Max','1111','helmi',0));
select t_ok('Läufer aus: wer wieder da ist, fliegt aus der Liste', (select (aus->>'0')::bigint > ck_sek(now()) + 280 and (aus->>'1')::bigint < ck_sek(now()) + 210 from ck_ecken where ecke='helmi')) from v where k='la2';
-- der Bunker: ein Viertel der Kasse sofort, das Revier verliert 10, danach ist er leer
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null, fang = 100, halt = 60, aus = '{}'::jsonb where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0;
select t_ok('Bunker: der eigene Clan nicht', ck_bunker('Lea','7777','helmi')->>'err' = 'eigen');
select t_ok('Bunker: Banden haben keinen', ck_bunker('Max','1111','wasser')->>'err' = 'ecke');
insert into v values ('bu', ck_bunker('Max','1111','helmi'));
select t_ok('Bunker: ein Viertel der Kasse (30 von 120 und 25 von 100), das Revier verliert 10', (j->>'eur')::int = 55 and (select halt = 50 and fang = 75 from ck_ecken where ecke='helmi')) from v where k='bu';
select t_ok('Bunker: steht in den Nachrichten', (select wert = 55 and ziel = 'Paul' from ck_log where art='bunker' order by id desc limit 1));
select t_ok('Bunker: danach leer', ck_bunker('Max','1111','helmi')->>'err' = 'bunker_leer');
select t_ok('Bunker: dem Boss bleiben drei Viertel', (ck_kasse('Paul','4321','helmi')->>'eur')::int between 164 and 165);
update ck_ecken set bunker_at = now() - interval '21 minutes', halt = 1 where ecke='helmi'; update ck_spieler set tat_at = null;
insert into v values ('bu2', ck_bunker('Max','1111','helmi'));
select t_ok('Bunker: nach 20 Minuten wieder, aber zum Wackeln bringt er nichts', (j->>'ok')::boolean and (select halt = 1 and wackelt is null from ck_ecken where ecke='helmi')) from v where k='bu2';
update ck_ecken set halt = 100, bunker_at = null, aus = '{}'::jsonb, fang = 0 where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0 where name = 'Max';
-- Stück c. Knast: neue Spieler haben am ersten Tag Ruhe; danach schaut die Polizei einmal am Tag vorbei
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null, stufe = 2 where ecke='helmi';
update ck_stadt set regeln = regeln || '{"knast_chance":100}';
insert into v values ('kn0', ck_stand('Paul','4321',0));
select t_ok('Knast: am ersten Tag schaut noch keiner vorbei', (select knast_at is null from ck_ecken where ecke='helmi') and (select knast_tag = (now() at time zone 'Europe/Berlin')::date from ck_spieler where name='Paul')) from v where k='kn0';
select t_ok('Kasse vorher: 4 Stunden mal 30 €', ck_kasse_eur(e, r, now()) = 120) from ck_ecken e, ck_stadt r where e.ecke='helmi';
update ck_spieler set knast_tag = knast_tag - 1 where name='Paul';
insert into v values ('kn1', ck_stand('Paul','4321',0));
select t_ok('Knast: am nächsten Tag sitzt einer, steht im Bild und in den Nachrichten', (select jsonb_array_length(x->'j') = 2 and (x->'j'->>0)::int in (0, 1) from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi') and (select art = 'knast' and ecke = 'helmi' and wer = 'Paul' from ck_log order by id desc limit 1)) from v where k='kn1';
insert into v values ('kn2', ck_stand('Paul','4321',0));
select t_ok('Knast: am selben Tag kein zweites Mal', (select count(*) from ck_log where art='knast') = 1);
select t_ok('Knast: solange er sitzt, 20 statt 30 € die Stunde', ck_kasse_eur(e, r, now()) = 80) from ck_ecken e, ck_stadt r where e.ecke='helmi';
select t_ok('Knast: Fremde holen ihn nicht raus', ck_knast_raus('Max','1111','helmi','kaution')->>'err' = 'nicht_boss');
insert into v values ('kn3', ck_knast_raus('Lea','7777','helmi','kaution'));
select t_ok('Knast: ein Clankollege löst ihn aus, die Kasse zählt wieder voll', (j->>'ok')::boolean and (select x->'j' = 'null'::jsonb or not x ? 'j' from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi') and (select ck_kasse_eur(e, r, now()) = 120 from ck_ecken e, ck_stadt r where e.ecke='helmi')) from v where k='kn3';
select t_ok('Knast: zweimal rausholen geht nicht', ck_knast_raus('Paul','4321','helmi','flucht')->>'err' = 'keiner_sitzt');
update ck_ecken set knast_at = now() - interval '73 hours', knast_lauf = 0, seit = now() - interval '80 hours', kasse_at = now() - interval '4 hours', lager_at = now() where ecke='helmi';
select t_ok('Knast: nach drei Tagen ist er von selbst frei', not ck_knast(e, r, now()) and ck_kasse_eur(e, r, now()) = 120) from ck_ecken e, ck_stadt r where e.ecke='helmi';
update ck_ecken set knast_at = now() - interval '1 hour', seit = now() - interval '4 hours', kasse_at = null, stufe = 1 where ecke='helmi';
select t_ok('Knast: sitzt der einzige Läufer, bleibt die halbe Kasse', ck_kasse_eur(e, r, now()) = 40) from ck_ecken e, ck_stadt r where e.ecke='helmi';
update ck_ecken set knast_at = null, lager_at = null, stufe = 2 where ecke='helmi'; update ck_stadt set regeln = regeln - 'knast_chance';
-- Nachschub: das Lager reicht zwei Tage ab Übernahme oder letzter Lieferung, danach füllt sich die Kasse halb so schnell
select t_ok('Lager: ein neuer Boss fängt mit vollem Lager an', (select (x->>'l')::bigint between ck_sek(now()) + 44 * 3600 - 5 and ck_sek(now()) + 44 * 3600 + 5 from jsonb_array_elements(ck_bild(0)->'ecken') x where x->>'e' = 'helmi'));
update ck_ecken set seit = now() - interval '60 hours', kasse_at = now() - interval '4 hours', lager_at = null where ecke='helmi';
select t_ok('Lager leer: 15 statt 30 € die Stunde', ck_kasse_eur(e, r, now()) = 60) from ck_ecken e, ck_stadt r where e.ecke='helmi';
select t_ok('Nachschub: Fremde nicht', ck_nachschub('Max','1111','helmi')->>'err' = 'nicht_boss');
insert into v values ('ns', ck_nachschub('Lea','7777','helmi'));
select t_ok('Nachschub: ein Clankollege bringt ihn, das Lager reicht wieder 48 Stunden, die Kasse zählt voll', (j->>'ok')::boolean and (select (x->>'l')::bigint between ck_sek(now()) + 48 * 3600 - 5 and ck_sek(now()) + 48 * 3600 + 5 from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi') and (select ck_kasse_eur(e, r, now()) = 120 from ck_ecken e, ck_stadt r where e.ecke='helmi') and (select art = 'nachschub' and wer = 'Lea' from ck_log order by id desc limit 1)) from v where k='ns';
-- der dritte Läufer: mit der Regel lauf_gast nur nach einem Gefallen
select t_ok('dritter Läufer: ohne Gefallen nicht zu kaufen', ck_ausbau('Paul','4321','helmi')->>'err' = 'kein_gast');
select t_ok('Gefallen: nur der Boss', ck_gefallen('Lea','7777','helmi','Kalle')->>'err' = 'nicht_boss');
insert into v values ('gf', ck_gefallen('Paul','4321','helmi',' <b>Kalle</b> '));
select t_ok('Gefallen: der Name steht im Bild, ohne Unfug', (select x->>'g' = 'bKalleb' from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi')) from v where k='gf';
select t_ok('Gefallen: nur einer wartet', ck_gefallen('Paul','4321','helmi','Mehmet')->>'err' = 'gast_da');
insert into v values ('gf2', ck_ausbau('Paul','4321','helmi'));
select t_ok('dritter Läufer: eingestellt, er behält seinen Namen', (j->>'stufe')::int = 3 and (select gast = 'bKalleb' and stufe = 3 from ck_ecken where ecke='helmi') and (select x->>'g' = 'bKalleb' from jsonb_array_elements(j->'ecken') x where x->>'e' = 'helmi')) from v where k='gf2';
select t_ok('Gefallen: bei drei Läufern ist kein Platz mehr', ck_gefallen('Paul','4321','helmi','Mehmet')->>'err' = 'kein_platz');
update ck_ecken set stufe = 2, gast = null, gast_at = null, lager_at = null, knast_at = null where ecke='helmi';
-- Beute: wer ein Revier zum Wackeln bringt, nimmt die halbe Kasse mit
update ck_ecken set seit = now() - interval '4 hours', kasse_at = null, halt = 3, schutz = null, stufe = 2 where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0;
insert into v values ('beute', ck_treffer('Max','1111','helmi',5));
select t_ok('wackelt, die halbe Kasse ist Beute, mit zwei Läufern 30 € die Stunde', j->>'art' = 'wackelt' and (j->>'beute')::int = 60) from v where k='beute';
select t_ok('Meldung nennt den Betrag', (select wert = 60 from ck_log where art='wackelt' and ecke='helmi' order by id desc limit 1));
select t_ok('die andere Hälfte bleibt dem Boss', (ck_kasse('Paul','4321','helmi')->>'eur')::int between 59 and 60);
-- fällt das Revier, beginnt der neue Boss bei Stufe 1
update ck_ecken set wackelt = now() - interval '25 hours' where ecke='helmi';
select t_ok('gefallen: neuer Boss, Stufe 1', (select (x->>'o') = 'Max' and (x->>'st')::int = 1 from jsonb_array_elements(ck_stand('Max','1111',0)->'ecken') x where x->>'e'='helmi'));
select t_ok('gefallen: auch der Ticker-Ausbau ist weg', (select tempo = 0 and kopf = 0 from ck_ecken where ecke = 'helmi'));
select t_ok('seine Kasse zählt ab der Übernahme: 1 Stunde = 20 €', (ck_kasse('Max','1111','helmi')->>'eur')::int = 20);
select t_ok('Bandentreffer bringt keine Beute', (ck_treffer('Lea','7777','wasser',5)->>'beute')::int = 0);
-- zurück auf den Stand davor
update ck_ecken set wem = 'Paul', stufe = 1, kasse_at = null, wackelt = null, angreifer = null, halt = 65, schutz = null where ecke='helmi';
update ck_ecken set halt = 100 where ecke='wasser'; update ck_spieler set punkte = 0 where name = 'Paul'; update ck_spieler set tat_at = null, tat_summe = 0;

-- Handy-Nachrichten: anmelden, wer was bekommt, was die Versand-Funktion sieht
select t_ok('ohne Einrichtung gibt es keinen Schlüssel', ck_push_key()->>'key' is null);
select t_ok('Abo nur für bekannte Zustelldienste', ck_push_an('Paul','4321','{"endpoint":"https://boese.example.com/x","keys":{"p256dh":"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","auth":"BTBZMqHH6r4Tts7J_aSIgg"}}')->>'err' = 'push_abo');
select t_ok('Abo ohne Schlüssel geht nicht', ck_push_an('Paul','4321','{"endpoint":"https://fcm.googleapis.com/fcm/send/abc"}')->>'err' = 'push_abo');
select t_ok('Abo mit falscher PIN geht nicht', ck_push_an('Paul','0000','{"endpoint":"https://fcm.googleapis.com/fcm/send/abc","keys":{"p256dh":"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","auth":"BTBZMqHH6r4Tts7J_aSIgg"}}')->>'err' = 'falsche_pin');
select t_ok('Paul meldet sein Handy an', (ck_push_an('Paul','4321','{"endpoint":"https://fcm.googleapis.com/fcm/send/paul1","keys":{"p256dh":"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","auth":"BTBZMqHH6r4Tts7J_aSIgg"}}')->>'ok')::boolean);
select t_ok('Lea meldet ihr iPhone an', (ck_push_an('Lea','7777','{"endpoint":"https://web.push.apple.com/QOabc","keys":{"p256dh":"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","auth":"BTBZMqHH6r4Tts7J_aSIgg"}}')->>'ok')::boolean);
select t_ok('dasselbe Handy nochmal', (ck_push_an('Paul','4321','{"endpoint":"https://fcm.googleapis.com/fcm/send/paul1","keys":{"p256dh":"BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","auth":"BTBZMqHH6r4Tts7J_aSIgg"}}')->>'ok')::boolean);
select t_ok('bleibt ein Abo je Handy', (select count(*) from ck_push_abo) = 2);
-- Max zieht in Pauls Revier ab. Paul spielt gerade: keine Nachricht. Paul ist weg: eine Nachricht, und nur eine in 30 Minuten
update ck_ecken set halt = 60, schutz = null, push_at = null where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0, gesehen = now();
select t_ok('Treffer', (ck_treffer('Max','1111','helmi',5)->>'ok')::boolean);
select t_ok('wer gerade spielt, bekommt nichts aufs Handy', (select count(*) from ck_push_post) = 0);
update ck_ecken set push_at = null where ecke='helmi'; update ck_spieler set tat_at = null, gesehen = now() - interval '10 minutes' where name in ('Paul','Lea','Max');
select t_ok('Treffer', (ck_treffer('Max','1111','helmi',5)->>'ok')::boolean);
select t_ok('der Boss bekommt die Nachricht, mit Ort und Namen', (select count(*) = 1 and min(an) = 'Paul' and min(inhalt) like 'Max ist gerade am Helmholtzplatz zugange%' and min(titel) = 'Dein Revier wird abgezogen' from ck_push_post));
update ck_spieler set tat_at = null where name = 'Max';
select t_ok('Treffer', (ck_treffer('Max','1111','helmi',5)->>'ok')::boolean);
select t_ok('nicht bei jedem Treffer: eine in 30 Minuten je Revier', (select count(*) from ck_push_post) = 1);
-- wackelt: der ganze Clan des Bosses hört es (wer ein Handy angemeldet hat)
update ck_ecken set halt = 2 where ecke='helmi'; update ck_spieler set tat_at = null, tat_summe = 0 where name = 'Max';
select t_ok('wackelt', ck_treffer('Max','1111','helmi',5)->>'art' = 'wackelt');
select t_ok('Boss und Clankollegin bekommen "wackelt"', (select count(*) = 2 and bool_and(titel = 'Helmholtzplatz wackelt!' and inhalt like 'Max greift an. Ihr habt 24 Stunden%') and array_agg(an order by an) = array['Lea','Paul'] from ck_push_post where titel like '%wackelt!'));
-- die Versand-Funktion: nur mit gültigem Einmal-Schlüssel
select t_ok('ohne Schlüssel kein Postausgang', ck_push_holen('geraten')->>'err' = 'tor' and ck_push_fertig('geraten', null, null)->>'err' = 'tor' and ck_push_schluessel('geraten', '{}', 'x')->>'err' = 'tor');
insert into ck_push_tor values ('test-tor', now() + interval '1 minute'), ('alt-tor', now() - interval '1 minute');
select t_ok('abgelaufener Schlüssel gilt nicht', ck_push_holen('alt-tor')->>'err' = 'tor');
insert into v values ('post', ck_push_holen('test-tor'));
select t_ok('Postausgang: 3 Nachrichten mit den Abos der Empfänger, noch keine Schlüssel', jsonb_array_length(j->'post') = 3 and j->'keys' = 'null'::jsonb and j->'post'->0->'abos'->0->>'endpoint' = 'https://fcm.googleapis.com/fcm/send/paul1' and (j->'post'->0->>'ttl')::int = 900) from v where k='post';
select t_ok('Schlüssel werden einmal angelegt', ck_push_schluessel('test-tor', '{"kty":"EC","d":"a"}', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4')->'keys'->'priv'->>'d' = 'a');
select t_ok('und danach nicht mehr überschrieben', ck_push_schluessel('test-tor', '{"kty":"EC","d":"b"}', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4')->'keys'->'priv'->>'d' = 'a');
select t_ok('öffentlicher Schlüssel erst, wenn eingerichtet', ck_push_key()->>'key' is null);
select t_ok('einrichten prüft die Adresse', ck_push_einrichten('https://boese.example.com/x', 'k') = 'Adresse passt nicht');
select t_ok('einrichten (lokal ohne pg_net)', ck_push_einrichten('https://abc.supabase.co/functions/v1/ck-push', 'k') like 'pg_net fehlt%');
select t_ok('jetzt gibt es den öffentlichen Schlüssel', ck_push_key()->>'key' like 'BCVxsr7N%');
select t_ok('erledigt', (ck_push_fertig('test-tor', (select array_agg(id) from ck_push_post), array['https://web.push.apple.com/QOabc'])->>'ok')::boolean);
select t_ok('Nachrichten weg, totes Handy abgemeldet', (select count(*) from ck_push_post) = 0 and (select count(*) from ck_push_abo) = 1);
select t_ok('abmelden', (ck_push_aus('Paul','4321',null)->>'ok')::boolean);
select t_ok('kein Abo mehr', (select count(*) from ck_push_abo) = 0);
-- zurück auf den Stand davor
update ck_ecken set wem = 'Paul', stufe = 1, kasse_at = null, wackelt = null, angreifer = null, halt = 65, schutz = null, push_at = null where ecke='helmi';
update ck_spieler set tat_at = null, tat_summe = 0, gesehen = now(); delete from ck_log where art = 'wackelt' and ecke = 'helmi' and id = (select max(id) from ck_log);
select ck_push_einrichten(null, null);

-- Punkte und Krone
-- Genau eine Woche schließen, an jedem Wochentag: Die Woche davor läuft, die Reviere sind seit 10 Stunden vor ihrem Ende gehalten.
update ck_ecken set seit = ck_woche(now()) - interval '10 hours' where wem is not null;
update ck_stadt set woche = ck_woche(now()) - interval '7 days';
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
do $$ begin begin perform public.ck_push('Paul', 'a', 'b', null, 60); raise exception 'FEHLER: anon legt Post an'; exception when insufficient_privilege then raise notice 'ok: anon legt keine Nachricht in den Postausgang'; end; end $$;
do $$ begin begin perform * from public.ck_geheim; raise exception 'FEHLER: anon liest ck_geheim'; exception when insufficient_privilege then raise notice 'ok: anon liest die Schlüssel nicht'; end; end $$;
select t_ok('anon ruft ck_stand', (ck_stand('Moritz','1234',0)->>'ok')::boolean);
reset role;
select 'ALLE REGELN BESTANDEN';

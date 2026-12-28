-- Prüft die Anteile je Clan aus supabase-clankrieg.sql. NUR gegen eine lokale Wegwerf-Datenbank laufen lassen, niemals in Supabase: das Skript leert die Tabellen.
-- Lokal: aufsetzen wie für test-regeln.sql, dann: psql -f werkzeug/clankrieg/test-anteile.sql
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
create or replace function t_ok(what text, cond boolean) returns void language plpgsql as $$ begin if cond is not true then raise exception 'FEHLER: %', what; else raise notice 'ok: %', what; end if; end $$;
truncate ck_log, ck_push_post, ck_push_abo, ck_push_tor; delete from ck_spieler; delete from ck_clans; delete from saves;
update ck_ecken set wem = null, halt = 100, wackelt = null, angreifer = null, schutz = null, seit = now(), stufe = 1, tempo = 0, kopf = 0, geld = 0, strasse = 0, outfit = 0, kasse_at = null, ruhe_at = null, fang = 0, aus = '{}'::jsonb, anteil = '{}'::jsonb, bunker_at = null, lager_at = null, knast_at = null, gast = null, gast_at = null;
update ck_stadt set regeln = ck_regeln(), woche = ck_woche(now()), krone = null, krone_bis = null;
select schnee_register('Moritz','1234'), schnee_register('Kim','5555'), schnee_register('Lea','7777'), schnee_register('Max','1111'), schnee_register('Ida','2222');
-- SGB (Moritz, Lea), die Wölfe (Kim, Max), Ida allein im Clan Abseits
select ck_gruenden('Moritz','1234','SGB','benz') is not null, ck_gruenden('Kim','5555','Wölfe','taxi') is not null, ck_gruenden('Ida','2222','Abseits','taxi') is not null;
select ck_beitreten('Lea','7777',(select id from ck_clans where name='SGB'),'taxi') is not null, ck_beitreten('Max','1111',(select id from ck_clans where name='Wölfe'),'taxi') is not null;
update ck_spieler set naechte = 5;
select (select id from ck_clans where name='SGB') as sgb, (select id from ck_clans where name='Wölfe') as wolf, (select id from ck_clans where name='Abseits') as ab \gset
-- n Treffer zu je 8 hintereinander, ohne die Bremse gegen zu schnelle Treffer; zurück kommt die letzte Antwort
create or replace function t_hit(p_n text, p_pin text, p_ecke text, p_mal int) returns jsonb language plpgsql as $$
declare j jsonb; begin
  for i in 1..p_mal loop update ck_spieler set tat_at = null, tat_summe = 0 where name = p_n; j := ck_treffer(p_n, p_pin, p_ecke, 8); end loop; return j;
end $$;
create temp table v (k text primary key, j jsonb);
create or replace function t_an(p_ecke text) returns jsonb language sql as $$ select x->'an' from jsonb_array_elements(ck_bild(0)->'ecken') x where x->>'e' = p_ecke $$;

-- zwei Clans am selben Bandenrevier
insert into v values ('1', t_hit('Moritz','1234','helmi',3));
select t_ok('Moritz schwächt den Helmholtzplatz um 24', (j->>'ok')::boolean and (select halt from ck_ecken where ecke='helmi') = 76) from v where k='1';
select t_ok('ein Clan allein: sein Anteil steht im Bild', t_an('helmi') = jsonb_build_array(jsonb_build_array(:sgb, 24)));
insert into v values ('2', t_hit('Kim','5555','helmi',5));
select t_ok('Kim schwächt ihn um 40', (j->>'ok')::boolean and (select halt from ck_ecken where ecke='helmi') = 36) from v where k='2';
select t_ok('Anteile: Wölfe 40, SGB 24, der größte zuerst', t_an('helmi') = jsonb_build_array(jsonb_build_array(:wolf, 40), jsonb_build_array(:sgb, 24)));
select t_ok('unberührte Reviere haben keine Anteile', t_an('arnim') is null or t_an('arnim') = 'null'::jsonb);
update ck_ecken set halt = 68 where ecke='helmi';
select t_ok('erholt sich das Revier, schrumpfen alle im gleichen Maß (20 und 12)', t_an('helmi') = jsonb_build_array(jsonb_build_array(:wolf, 20), jsonb_build_array(:sgb, 12)));
update ck_ecken set halt = 36 where ecke='helmi';
update ck_ecken set halt = 8 where ecke='helmi';
insert into v values ('h', t_hit('Moritz','1234','helmi',1));
select t_ok('Moritz setzt den letzten Treffer, aber die Wölfe haben mehr: Das Revier geht an Kim', j->>'art' = 'nimmt' and j->>'erbe' = 'Kim' and j->>'sieger' = 'Kim' and (j->>'fremd')::boolean and (select wem from ck_ecken where ecke='helmi') = 'Kim') from v where k='h';
select t_ok('danach sind die Anteile weg', (select anteil from ck_ecken where ecke='helmi') = '{}'::jsonb and (t_an('helmi') is null or t_an('helmi') = 'null'::jsonb));

-- Gleichstand: der letzte Treffer entscheidet
select t_hit('Kim','5555','gethse',1)->>'ok';
update ck_ecken set halt = 8 where ecke='gethse';
insert into v values ('g', t_hit('Moritz','1234','gethse',1));
select t_ok('8 gegen 8: wer den letzten Treffer setzt, bekommt es', j->>'art' = 'nimmt' and j->>'erbe' = 'Moritz' and not (j->>'fremd')::boolean and (select wem from ck_ecken where ecke='gethse') = 'Moritz') from v where k='g';

-- im eigenen Clan wird Boss, von wem am meisten kam
select t_hit('Lea','7777','kollwitz',3)->>'ok';
update ck_ecken set halt = 8 where ecke='kollwitz';
insert into v values ('k', t_hit('Moritz','1234','kollwitz',1));
select t_ok('Moritz setzt den letzten Treffer, Boss wird Lea', j->>'art' = 'nimmt' and j->>'erbe' = 'Lea' and j->>'sieger' = 'Lea' and not (j->>'fremd')::boolean and (select wem from ck_ecken where ecke='kollwitz') = 'Lea') from v where k='k';

-- ein Revier eines Spielers: es wackelt für den Clan mit dem größten Anteil, die Beute teilt sich nach Anteil
update ck_ecken set schutz = null, seit = now() - interval '20 hours', kasse_at = now() - interval '10 hours', lager_at = now() where ecke='helmi';
select t_hit('Ida','2222','helmi',2)->>'ok';
update ck_ecken set halt = 8 where ecke='helmi';
insert into v values ('w', t_hit('Moritz','1234','helmi',1));
select t_ok('es wackelt, und zwar für Ida (16 gegen 8)', j->>'art' = 'wackelt' and j->>'sieger' = 'Ida' and (j->>'fremd')::boolean and (select angreifer from ck_ecken where ecke='helmi') = 'Ida') from v where k='w';
select t_ok('Moritz bekommt ein Drittel der Beute (33 von 100 €)', (j->>'beute')::int between 32 and 34) from v where k='w';
select t_ok('der Rest bleibt in der Kasse (167 von 200 €)', (ck_kasse('Kim','5555','helmi')->>'eur')::int between 165 and 168);
select t_ok('solange es wackelt, zeigt das Bild die Anteile', t_an('helmi') = jsonb_build_array(jsonb_build_array(:ab, 16), jsonb_build_array(:sgb, 8)));
update ck_ecken set wackelt = now() - interval '25 hours' where ecke='helmi';
insert into v values ('3', ck_stand('Kim','5555',0));
select t_ok('niemand verteidigt: es fällt an Ida, die Anteile sind weg', (select wem = 'Ida' and anteil = '{}'::jsonb and wackelt is null from ck_ecken where ecke='helmi'));

-- der führende Clan hat keinen Platz: dann entscheidet der letzte Treffer
update ck_stadt set regeln = regeln || jsonb_build_object('boss_max', 2);
update ck_ecken set wem = 'Ida', schutz = null where ecke in ('arnim', 'arns');
select t_hit('Ida','2222','falk',2)->>'ok';
update ck_ecken set halt = 8 where ecke='falk';
insert into v values ('f', t_hit('Moritz','1234','falk',1));
select t_ok('Ida ist voll, also bekommt es Moritz', j->>'art' = 'nimmt' and j->>'erbe' = 'Moritz' and (select wem from ck_ecken where ecke='falk') = 'Moritz') from v where k='f';
update ck_stadt set regeln = ck_regeln();

-- wer erwischt wird, verliert von seinem Anteil
insert into v values ('4', t_hit('Moritz','1234','mauer',4)), ('5', t_hit('Kim','5555','mauer',1));
select t_ok('Moritz 32, Kim 8 am Mauerpark', (select halt from ck_ecken where ecke='mauer') = 60);
update ck_spieler set tat_at = null where name = 'Moritz';
insert into v values ('6', ck_erwischt('Moritz','1234','mauer'));
select t_ok('Moritz wird erwischt: das Revier erholt sich um 25, sein Anteil fällt von 32 auf 7', (j->>'ok')::boolean and (select halt from ck_ecken where ecke='mauer') = 85
  and t_an('mauer') = jsonb_build_array(jsonb_build_array(:wolf, 8), jsonb_build_array(:sgb, 7))) from v where k='6';

-- der Bunker zählt mit
update ck_ecken set wem = 'Max', schutz = null, halt = 100, anteil = '{}'::jsonb, seit = now() - interval '20 hours', kasse_at = now() - interval '10 hours', bunker_at = null where ecke='oder';
update ck_spieler set tat_at = null where name = 'Ida';
insert into v values ('7', ck_bunker('Ida','2222','oder'));
select t_ok('Ida räumt den Bunker aus: 10 Punkte Anteil', (j->>'ok')::boolean and t_an('oder') = jsonb_build_array(jsonb_build_array(:ab, 10))) from v where k='7';

-- Anteile von vor dem letzten Besitzerwechsel gelten nicht, auch wenn jemand ein Revier von Hand umgesetzt hat
update ck_ecken set anteil = '{"Kim": 60}'::jsonb, anteil_at = now() - interval '2 days', seit = now() - interval '1 day', halt = 8 where ecke='zion';
select t_ok('alte Anteile stehen nicht im Bild', t_an('zion') is null or t_an('zion') = 'null'::jsonb);
insert into v values ('z', t_hit('Moritz','1234','zion',1));
select t_ok('alte Anteile entscheiden nichts: Moritz nimmt das Revier', j->>'art' = 'nimmt' and j->>'erbe' = 'Moritz' and not (j->>'fremd')::boolean and (select wem from ck_ecken where ecke='zion') = 'Moritz') from v where k='z';

-- abgeschaltet gilt wieder der letzte Treffer
update ck_stadt set regeln = regeln || jsonb_build_object('anteile', 0);
select t_hit('Kim','5555','wasser',3)->>'ok';
select t_ok('ohne die Regel zeigt das Bild keine Anteile', t_an('wasser') is null or t_an('wasser') = 'null'::jsonb);
update ck_ecken set halt = 8 where ecke='wasser';
update ck_ecken set wem = null, halt = 100, anteil = '{}'::jsonb where ecke = 'falk';
insert into v values ('a', t_hit('Moritz','1234','wasser',1));
select t_ok('Regel aus: der letzte Treffer nimmt es', j->>'art' = 'nimmt' and j->>'erbe' = 'Moritz' and (select wem from ck_ecken where ecke='wasser') = 'Moritz') from v where k='a';
update ck_stadt set regeln = ck_regeln();
select 'ALLES OK';

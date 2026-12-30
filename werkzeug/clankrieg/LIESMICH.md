# Clankrieg (Testversion unter /clans/)

Eine gemeinsame Stadt mit 19 Revieren. Clans aus höchstens drei Leuten holen sie sich von den Banden und voneinander.
Wer ein Revier holt, ist dort Boss. Reviere anderer Clans wackeln bei 0 % erst 24 Stunden, in denen der Boss oder sein
Clan in der Entscheidungsfahrt verteidigen kann.

Entscheidungsfahrt: Wackelt ein Revier, wird darum gefahren. Eine feste Runde durch den Kiez, rund eine Minute, alle im gleichen
Leihauto. Wer angreift, legt eine Zeit vor; wer verteidigt, muss sie in 24 Stunden schlagen, dann steht das Revier wieder bei 50 %.
Sonst fällt es. Jeder aus beiden Clans hat drei Versuche, die beste Zeit fährt als Geisterwagen mit. Hat noch keiner vorgelegt,
gilt eine Vorgabe. Je Sicherheitsstufe über 1 bekommt der Verteidiger 1,5 Sekunden dazu. Start an der roten Säule oder direkt aus
dem Clan-Menü. Solange einer fährt, hat er seine Ruhe: keine Polizei, kein Verkehr, das eigene
Auto wartet, wo es stand. Die Uhren laufen weiter, auch hinter Karte, Fenster und Pause.

Rekordstrecken: zwei feste Runden (Kastanienrunde, Alleenring), gefahren gegen den Geisterwagen dessen, der gerade den Rekord hält,
wieder alle im gleichen Leihauto. Wer 50 € setzt und den Rekord schlägt, bekommt den Topf der Strecke. Dort liegen alle verlorenen
Einsätze und 100 € von der Stadt für jeden Tag seit dem letzten Gewinn (höchstens 700 €, mit Einsätzen 2.000 €). Mehr Geld entsteht
nicht, deshalb lohnt es sich nicht, sich Rekorde zuzuschieben. Auf den eigenen Rekord setzt keiner, zehn Einsätze am Tag je Strecke.
Ein Rekord gilt sieben Tage, dann zählt der nächstbeste; die beste Zeit aller Zeiten bleibt daneben stehen.

Dazu: Jedes Revier füllt seinem Boss eine Kasse (30 € pro Stunde, höchstens 12 Stunden), abzuholen an seiner Säule im
Revier. Dort baut er auch seine Ticker aus: bis zu drei (zu sehen an den Ringen der Säule), schneller (nie ganz so schnell
wie das Auto des Angreifers) und schlauer (schneiden den Weg ab, bleiben länger dran). Wer ein Revier zum Wackeln bringt,
nimmt die halbe Kasse mit. Am Auto: Radar (andere Clans auf der Karte bis 150 m, 400 m oder überall) und Störsender
(fremdes Radar und fremde Ticker sehen einen nur aus der Nähe).

Live, solange beide gerade fahren:
- Zieht jemand in einem Revier des eigenen Clans ab, geht sofort der Alarm los. Der Angreifer ist auf der Karte zu sehen,
  solange er im Revier ist oder ein Ticker ihn im Blick hat, samt den Tickern. Im eigenen Boss-Revier sieht man jeden,
  solange man selbst dort ist. Die große Karte listet, wer gerade online ist.
- Die Verfolger des anderen (Polizei, Ticker, Banden) sind als Geisterwagen zu sehen; sie jagen nur ihn.
- Rennen: Einsatz wählen, der andere nimmt an, lehnt ab oder schlägt einen anderen vor. Beide stehen bei 3-2-1 nebeneinander
  auf der Straße, die Tore sieht nur, wer mitfährt, alle anderen Säulen sind solange weg.
- Säulen öffnen nur auf die Aktionstaste, und hinter einem offenen Fenster läuft die Nacht weiter.

Handy-Nachrichten (Web-Push): `clans/sw.js`, der Push-Teil in `supabase-clankrieg.sql` und die Edge Function
`supabase/functions/ck-push/`. Ohne `select ck_push_einrichten(<Adresse der Function>, <öffentlicher Schlüssel>)` im SQL
Editor bleibt alles still und der Knopf im Clan-Menü unsichtbar. `test-push.mjs` prüft Verschlüsselung und Versand.

- `supabase-clankrieg.sql` (im Wurzelordner): Tabellen `ck_…` und Funktionen `ck_…`. Berührt weder Spielstände noch den
  Revierkampf (`rk_…`). Einmal im SQL Editor von Supabase ausführen, erneutes Ausführen schadet nicht.
- `clans/index.html` wird gebaut: `python3 werkzeug/clankrieg/bauen.py` nimmt `online/index.html`, setzt `modul.js` an die
  Stelle des Runden-Moduls und passt die Stellen drumherum an. Nach Änderungen an `online/index.html` einfach neu bauen.
  Änderungen am Clankrieg gehören in `modul.js` und `bauen.py`, nicht direkt in `clans/index.html`.
- `test-regeln.sql`: prüft die Regeln gegen eine lokale Wegwerf-Datenbank (leert die Tabellen, nie in Supabase ausführen).
- `test-zwei-browser.js`: drei Browser (einer im Handyformat) spielen gegen `../revierkampf/supabase-ersatz.js`:
  gründen, per Link beitreten, Revier holen, Live-Alarm, verteidigen, Rennen (Einsatz, Gegenvorschlag, Start, Tore), Verfolger des anderen, erwischen,
  Posten mit Kasse und Ticker-Ausbau, Fenster live, Beute, Alarm mit Angreifer und Tickern auf der Karte, Online-Liste, Radar und Störsender, Handy-Nachrichten.
- `feinschliff.js` und `feinschliff.py`: Kleinigkeiten, die ein Onlinespiel von sich aus können muss; `bauen.py` führt sie als Letztes aus.
  Die Live-Verbindung kommt von selbst wieder (auch wenn das Handy aufwacht), ein Schild sagt, wenn der Server nicht erreichbar ist. Startet
  dasselbe Konto auf einem zweiten Gerät in die Nacht, endet sie auf dem ersten. `clans/version.txt` trägt den Stempel des Baus: steht dort
  ein anderer als in der offenen Seite, bietet das Menü „Neue Version laden“ an. Im Clan-Menü: Neuigkeiten, „zuletzt da“, erste Schritte,
  Regeln eingeklappt. Über fremden Autos steht der Clan. Beim Fahren bleibt der Handy-Bildschirm an.
- `fahrt.js` und `fahrt.py`: die Entscheidungsfahrt; `bauen.py` führt sie vor dem Feinschliff aus. `EF_KURS` hat je Revier Start (auch
  Ziel) und Tore, Längen und Vorgaben stehen in `ck_fahrt_strecke()` im SQL. Beides gehört zusammen: Wer ein Tor verschiebt, misst die
  Länge neu. Zeiten, Versuche und Fristen zählt der Server (`ck_fahrt`, `ck_fahrt_los`, `ck_fahrt_fertig`), die Seite meldet nur die
  Zeit und den gefahrenen Weg. `ck_halten` verteidigt nichts mehr. Beim Freischalten zuerst das SQL, dann die Seite.
- `test-fahrt.sql`: prüft die Regeln dazu (leert die Tabellen, nie in Supabase ausführen). `test-fahrt.js`: zwei Browser, vorlegen,
  verteidigen, abbrechen, Funkloch im Ziel. Mit `runden` am Ende fährt es alle 19 Runden ab und vergleicht die Längen mit dem SQL;
  nach Änderungen an Straßen einmal laufen lassen.
- Gewonnene Rennen feiert `winShow()` aus `online/index.html` (Konfetti, Betrag, Fanfare); geprüft mit `werkzeug/rennsieg/test-rennsieg.js`.
- `rekord.js` und `rekord.py`: die Rekordstrecken, gefahren mit der Fahrt aus `fahrt.js`; `bauen.py` führt sie direkt danach aus. Die Tore
  stehen in `RK_KURS` und genauso in `ck_rekord_strecken()` im SQL, das prüft, ob eine gemeldete Fahrspur durch alle Tore geht. Die Zahlen
  (Einsatz, Topf, Tage) stehen in `ck_fahrt_zahl()` und lassen sich in `ck_stadt.regeln` ändern.
- `test-rekord.sql` und `test-rekord.js`: Regeln und Ablauf dazu, Aufbau wie bei der Entscheidungsfahrt. `test-fahrer.js` ist der Testfahrer für beide.
- `faden.js` und `faden.py`: der rote Faden; `bauen.py` führt sie nach `rekord.py` und vor dem Feinschliff aus. Der Kasten `#ziel` zeigt immer genau
  einen nächsten Schritt (`fdStep`: verteidigen, Zeit vorlegen, Kasse abholen, ein Revier holen, Rekord), das Navi folgt ihm, solange kein
  Auftrag läuft und nichts gewählt ist. Treffer bei Banden zählen doppelt, solange der Clan kein Revier hat (`fdHit`, der Server nimmt
  höchstens `treffer` je Meldung). Banden verzeihen: Wer erwischt wird, verliert die Sachen, nicht den Fortschritt, sie kommen mit einem Wagen plus
  einem je eigenem Revier (höchstens drei) und geben 5 Sekunden Vorsprung (`fdCars`, `fdHead`). Gegen Clans gelten die vollen Regeln.
  Große Momente (`FD_BIG`) stehen drei Sekunden mitten im Bild, auch am Handy, wo `banner` sonst nur im Posteingang landet. Dazu die Titelseite, die fünf Regelzeilen, das Clan-Menü und die große Karte am Handy. Test: `test-faden.js`.
- `messfahrer.js`: ein Anfänger spielt ganze Nächte im Zeitraffer und folgt dem nächsten Schritt; zum Nachmessen, wenn sich Regeln ändern.
- `test-feinschliff.js`: prüft das mit vier Browsern (einer im Handyformat), Aufbau wie `test-zwei-browser.js`.
- Zu zweit an einem Rechner, jeder mit eigenem Konto: `clans/zu-zweit.html` (gebaut aus `zuzweit.html`) zeigt `clans/index.html` zweimal
  nebeneinander (`?sp=1`, `?sp=2`). `zuzweit-kopf.js` trennt die Hälften (Speicher, Controller, Fokus, Tastatur, Vollbild), `zuzweit.js` hat die
  Knöpfe, `zuzweit.py` setzt beides ein. Nebeneinander oder übereinander (Einstellungen, Grafik) entscheidet die Hülle für beide (`ZZP.split`). Spieler 2 speichert auf dem Rechner unter `zz:<name>:…`. Test: `test-zuzweit.js`.
- Läufer, Alarm und selbst verteidigen (alles in `modul.js`, Abschnitte 11 und 12 in `bauen.py`):
  - Jedes Revier eines Spielers hat einen Läufer je Stufe. Die eigenen laufen sichtbar durch den Kiez und stehen als Punkte auf beiden
    Karten (`rvkLaufPath`: fester Weg je Revier und Läufer, Ort aus der Server-Uhr, also überall derselbe). Kasse: `kasse_h` plus
    `kasse_lauf` je weiterem Läufer.
  - Jagdtempo: `Goon.up` ist der Anteil am Tempovorsprung des gejagten Autos (`RVK_UP` für die Jäger, `RVK_LUP` für den Wagen mit der
    Beute, je nach Ausbau „schneller“). Ein schwaches Auto wird nicht überrannt, ein starkes fährt nicht einfach davon.
  - Erwischt: Der Wagen fährt über einen Umweg zum Posten seines Reviers (`rvkLoot`, `rvkLootTick`). Rammen bringt `RVK_LOOT.hi` sofort
    und fällt in `fall` Sekunden auf `lo`, dazu etwas Glück. Der Rest, und alles, wenn er ankommt, geht mit `ck_fang` in die Kasse des
    Reviers (Deckel `fang_max` je Fang, `fang_topf` im Revier, höchstens alle 20 s, weil der Erwischte selbst meldet).
  - Selbst verteidigen: Rammt jemand vom Clan des Reviers den Angreifer, während der dort am Werk ist (`rvkBusy`), verliert er das Geld
    dieser Nacht und alle Päckchen an ihn, das Revier holt zurück, was er dort abgezogen hat (`ck_gestellt`), und es gibt nichts
    zurückzuholen. Den Stoß meldet auch der Rammende (Ereignis `ram`), weil die zwei Bildschirme nie ganz gleich sind.
  - Alarm: ein Banner oben (`#rvk-alarm`, einmal je Angreifer, ein paar Sekunden), danach nur der rote Pfeil mit Metern am Rand.
  - Kleine Regeln: Kasse bis 24 h, höchstens `clan_rev_max` Reviere je Clan, Erholung `erholung` % je Stunde ab `ruhe_at`,
    Neulings-Sperre nur bei mindestens `welpen_banden` Bandenrevieren, in Gefahr ist nur das Geld der laufenden Nacht.
- Flüssige Mitspieler: Der Code steht in `online/index.html` (Block `<netz-gleiten>` und `netPos`/`netTell` dahinter), hier hängen nur Verfolger,
  Störsender und „steht im Menü“ daran. Rechentest ohne Browser: `node werkzeug/revierkampf/test-fluessig.js .` (Rucke, Abstand zur echten Stelle,
  Meldungen je Sekunde, vorher und jetzt). Eine Leitung wie in echt für die Browser-Tests: `VERZUG=60,60 node supabase-ersatz.js`.
- `controller.js` und `controller.py`: Rennen per Controller und Tastatur (↑/J fragt an und nimmt an, ←/→ oder −/+ stellt den Einsatz, ↓/N lehnt
  ab; eine klingelnde Bestellung geht vor), und nichts hält online die Zeit an: hinter Karte, Menü, Nachrichten, Rubbellos und Gespräch laufen
  Uhr, Verkehr und Polizei weiter, das Auto rollt aus. Wird man dort angehalten, geht das Fenster darüber zu (`ckShut`). In der Werkstatt läuft
  nur die Uhr, und mit Verfolgern kommt man nicht hinein. `dlgLive()` ist jetzt für all das wahr, `netOut()` kennt auch die Nachrichten.
- `test-controller.js`: prüft das mit nachgestelltem Controller, zwei Teile (`rennen`, `zeit`), die gleichzeitig laufen können.
- `basis.html` gibt es nicht mehr: Was die Menüs für den Controller brauchen (Textfelder, Links; Nachrichten im Menü und Scrollen bringt das Spiel selbst mit, Test: `test-menue.js`, ohne Datenbank), setzt `controller.py` ein,
  gebaut wird direkt aus `online/index.html`. `controller.js` hat auch die Bildschirmtastatur (`ckType`) und hebt die Rennleiste über die Auftragszeilen (`ckLift`).
- `test-geraete.js`: geht jeden Bildschirm und jede Aktion durch, `handy` nur mit Fingern (vier Größen), `controller` nur mit Controller. Neue Fenster und
  Knöpfe dort in die Liste eintragen. Findet verdeckte, zu kleine und nicht erreichbare Knöpfe.
- Tagesauftrag, Flamme und Clan-Aufgabe (auch in `feinschliff.js`): In einer Clan-Nacht ist das Schichtziel der Auftrag des Tages (für alle
  derselbe, gilt bis Mitternacht Berliner Zeit, 150 €). Jeder geschaffte Tag in Folge lässt die Flamme wachsen und bringt dem Clan Punkte.
  Clan-Aufgabe der Woche: zusammen 5 Reviere holen, zum Wackeln bringen oder verteidigen, dann 400 € für jeden. Der Server-Teil dazu ist
  `supabase-clankrieg-aufgabe.sql` (zwei Spalten, Funktionen `ck_tag` und `ck_aufgabe`), einmal nach `supabase-clankrieg.sql` ausführen.
  Solange er fehlt, zählt das Gerät die Flamme selbst und die Clan-Aufgabe bleibt unsichtbar.
- Flüssige Mitspieler: Der Code steht in `online/index.html` (Block `<netz-gleiten>` und `netPos`/`netTell` dahinter), hier hängen nur Verfolger,
  Störsender und „steht im Menü“ daran. Rechentest ohne Browser: `node werkzeug/revierkampf/test-fluessig.js .` (Rucke, Abstand zur echten Stelle,
  Meldungen je Sekunde, vorher und jetzt). Eine Leitung wie in echt für die Browser-Tests: `VERZUG=60,60 node supabase-ersatz.js`.
- Neuer Läufer über einen Gefallen (auch in `feinschliff.js`): Ist man Boss eines Reviers mit Stufe 2 und wartet dort noch niemand (`sv.g` leer),
  braucht früh in der Nacht jemand aus dem Kiez Hilfe: der Gefallen aus der Karriere (abholen, absetzen ohne Polizei), Abholort im eigenen
  Revier, höchstens zwei Anläufe pro Nacht. Geschafft: `ck_gefallen(p_ecke, p_wer)`; kennt der Server die Funktion noch nicht, wartet der Name
  im Spielstand (`P.gef`) und geht später raus. Test: `test-gefallen.js` (legt sich eine Ersatzfunktion an und räumt sie weg).
- Verschobene Autos (`autos.js`, `autos.py`): Wer ein Auto, eine Tonne oder ein Rad wegschiebt, sagt den anderen, wo es landet (Ereignisse `pk`, `pq`,
  `ph`), die spätere Meldung nach Serveruhr zählt. Nach 2 Minuten steht es wieder auf seinem Platz, auf der Fahrbahn nach 30 Sekunden, aber nur, wenn
  kein Spieler in 140 m Umkreis ist oder in die Richtung schaut (bis 320 m); bei Verfolgung und Rennen bleibt bis 320 m alles stehen. Zeiten und
  Abstände stehen in `PKS`. `online/index.html` hat das noch nicht: `python3 werkzeug/clankrieg/autos.py` setzt es dort ein. Test: `test-autos.js`.

## Läufer, Stück b und c

- Fremde Läufer (Stück b): In Revieren anderer Clans laufen deren Läufer in Clanfarbe, sichtbar erst aus etwa 170 m. Wer einen abzieht
  (`rvkLaufRob`), hat die übrigen hinter sich, der Abgezogene fällt fünf Minuten aus (`ck_lauf_aus`, Feld `x` im Bild). Der Posten eines
  fremden Reviers ist der Bunker (Markertyp `bunker`, `ck_bunker`): ein Viertel der Kasse, das Revier verliert 10, alle Läufer jagen.
  In Bandenrevieren stehen zwei Läufer. Test: `test-laeufer.js` (Datenbank `lauf`, Ersatzserver auf 8791).
- Passt beim Abziehen eines Läufers sonst keiner auf (Revier mit einem Läufer, oder die anderen fallen gerade aus), ruft er trotzdem
  oft einen Verfolger: Regel `lauf_hilfe` in Prozent (60, 0 = nie, 100 = immer), `rvkHelp` in `modul.js`. Das Fenster sagt dann
  "Kann sein, dass er Hilfe ruft".
- Knast (Stück c): Beim ersten Besuch eines Bosses am Tag nimmt die Polizei mit `knast_chance` Prozent je Läufer einen mit (`ck_knast_wurf`
  in `ck_stand`, nie am ersten Tag eines neuen Spielers). Feld `j` im Bild. Solange er sitzt: 10 € pro Stunde weniger, ein Verteidiger weniger.
  Raus an der Wache (Markertyp `wache`, Eberswalder Straße): Kaution oder rausholen und die Polizei abhängen (`ck_knast_raus`).
- Nachschub (Stück c): Das Lager reicht `lager_h` Stunden ab Übernahme oder letzter Lieferung (Feld `l`), danach halbe Kasse. Ab unter einem
  Tag steht der Großhändler auf der Karte (Markertyp `nachschub`, Prenzlauer Allee 34): Ladung einpacken (`G.nach`), am eigenen Posten
  abladen (`ck_nachschub`). Der Satz gilt für alles, was in der Kasse liegt: wer vor dem Abholen liefert, bekommt alles.
- Dritter Läufer (Stück c): mit der Regel `lauf_gast` nur nach einem Gefallen im Kiez (`ck_gefallen`, Feld `g`, das Ereignis steht in
  feinschliff.js), danach am Posten einstellen. Test für Knast, Nachschub und Einstellen: `test-knast.js` (Datenbank `c3`, Ersatzserver auf 8792).
- Tests, die `ck_stadt.regeln` zurücksetzen, sind von der Knast-Regel nicht betroffen: neue Spieler haben am ersten Tag Ruhe.
- Der dritte Läufer heißt wie der, dem man den Gefallen getan hat: `gast` bleibt nach dem Einstellen stehen (`rvkLaufName`), und kein
  anderer Läufer des Reviers trägt denselben Namen.

## Anteile je Clan

Schwächen mehrere Clans dasselbe Revier, zählt jeder Treffer für den Clan dessen, der ihn setzt (`ck_ecken.anteil`: Name → Punkte).
Bei 0 % bekommt es der Clan mit dem größten Anteil, Boss wird dort, von wem am meisten kam; bei Gleichstand entscheidet der letzte
Treffer, ebenso wenn der führende Clan keinen Platz hat. Wer ein Revier eines Spielers zum Wackeln bringt, bekommt von der Beute nur
den Teil, der dem Anteil seines Clans entspricht. Alle Anteile zusammen sind nie mehr, als dem Revier gerade fehlt: Erholt es sich,
schrumpfen sie im gleichen Maß (`ck_anteil_norm`), wer erwischt oder gestellt wird, verliert von seinem eigenen. Nach Übernahme,
Verteidigung oder Fall sind sie weg. Der Bunker zählt mit. Es gilt nur, was seit dem letzten Besitzerwechsel gesammelt wurde
(`anteil_at` gegen `seit`, `ck_anteil_von`): Wer ein Revier von Hand umsetzt, muss die Anteile nicht eigens leeren.

- Im Bild: Feld `an` je Revier, `[[Clan, Prozent], …]`, der größte zuerst. Antwort von `ck_treffer`: `sieger` und `fremd`.
- Im Spiel: Balken unter dem Namen auf der großen Karte (`rvkBar`, eingehängt nach faden.py), einmal ein Hinweis, wer vorn liegt
  (`rvkShareSay`), eigene Texte, wenn das Revier an einen anderen Clan geht.
- Abschalten ohne Neubau: `ck_stadt.regeln` mit `{"anteile":0}`, dann gilt wieder der letzte Treffer und es gibt keine Balken.
- Tests: `test-anteile.sql` (Regeln) und `test-anteile.js` (ein Browser, Datenbank `an`, Ersatzserver auf 8794).
- Große Karte: Symbole, Zielliste und Karte unten (`mapIcons`, `MAPGO`, `mapSel`) stehen in `online/index.html` gleich wie im Hauptspiel. Neue Säulenarten
  brauchen dort ein Zeichen (`GLY` oder `GLT`), einen Rang (`MKPRI`) und, wenn man sie direkt ansteuern soll, eine Zeile in `MAPGO`. Test: `../karte/test-karte.js`.
  Knöpfe auf der Karte lösen am Handy beim Loslassen des Fingers aus (`map` in `initTouch`), weil der Browser den Klick direkt nach Wischen oder Zoomen verschluckt.

## Treffer spürbar (alle drei Fassungen)
- `blow('mine' | 'ouch', Wort, Zeile)`: großes Wort für knapp zwei Sekunden, dazu Schein, Klang und Vibration. `blowHit(x, y, n)`: ich treffe jemanden
  (Ring, Funken, Schlag, mit jedem Treffer höher). `blowSide(x, y, a)`: roter Schein aus der Richtung, aus der es kam. Nichts davon hält das Spiel an.
- `buzz('mine' | 'hit' | 'ouch' | 'warn')`: Muster für Controller und Handy. `rumble()` vibriert jetzt auch am Handy, aber nur ab Stärke .3.
  Das iPhone kann im Browser nicht vibrieren, dort bleiben Bild und Klang. Schalter: Einstellungen, Spiel, „Vibration“ (`OPT.vib`).
- Wo ein großes Wort steht, gibt es keine zweite Meldung mit demselben Inhalt (`FEEL.q` hält die Prozent-Meldung zurück).
- Test: `werkzeug/treffer/test-treffer.js` (laptop, handy, clan), ohne Datenbank.

## Ausbau-Baum je Revier, Läufer mit Stärke und Jacke

Am eigenen Posten stehen drei Kacheln nebeneinander, jedes Revier hat seinen eigenen Stand:

- **Geld** (`ck_ecken.geld`, 0 bis 2): die Kasse bringt je Stufe 25 % mehr (`geld_plus`). Preise `geld1_eur` 500, `geld2_eur` 1.200.
- **Schutz** (0 bis 4): fasst die alten Stufen `tempo` und `kopf` zusammen. Gekauft wird abwechselnd schneller, schlauer, schneller, schlauer, zu den alten Preisen (400, 400, 900, 900). Am Server ändert sich dafür nichts.
- **Straße** (`ck_ecken.strasse`, 0 bis 2): je Stufe 40 % seltener Knast (`strasse_knast`) und das Lager reicht 12 Stunden länger (`strasse_lager_h`). Preise `strasse1_eur` 400, `strasse2_eur` 900.

Gekauft wird alles über `ck_ticker` (`p_art` tempo, kopf, geld, strasse). Wechselt das Revier den Boss, fängt der Baum von vorn an, wie bisher schon Läufer, Tempo und Köpfchen. Im Bild stehen die Felder `ge`, `sr`, `of`.

Jeder Läufer kann eine Sache besonders gut (`RVK_TYP`, `rvkLaufTyp`): der Sprinter bleibt am schnellsten dran, der Fuchs schneidet den Weg ab, mit dem Schrank dauert die Jagd länger. Jedes Revier hat von jedem einen, in eigener Reihenfolge, die sich aus dem Revier ergibt: Der erste Läufer am Helmholtzplatz ist ein Fuchs, woanders ein Sprinter. Das wirkt nur in der Jagd (`rvkTicker`) und braucht nichts am Server. Der Sprinter ist schlank, der Schrank breit.

Im Fenster "Deine Läufer" stehen Name und Stärke, dazu vier Jacken für alle Läufer des Reviers (`ck_ecken.outfit`, `ck_outfit`, `RVK_FIT`): Clanfarben gratis, Sportjacke und Lederjacke 150 €, Goldjacke 450 € (`outfit_eur`). Beine und Kappe bleiben in der Clanfarbe, damit man weiter sieht, wem sie gehören. Alle Spieler sehen die Jacke.

Tests: `test-baum.sql` (20 Regeln) und `test-baum.js` (17 Prüfungen, Laptop und Handy quer, Bilder `baum-1` bis `baum-6`).

# Clankrieg (Testversion unter /clans/)

Eine gemeinsame Stadt mit 19 Revieren. Clans aus höchstens drei Leuten holen sie sich von den Banden und voneinander.
Wer ein Revier holt, ist dort Boss. Reviere anderer Clans wackeln bei 0 % erst 24 Stunden, in denen der Boss oder sein
Clan an der roten Säule verteidigen kann.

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
- `test-feinschliff.js`: prüft das mit vier Browsern (einer im Handyformat), Aufbau wie `test-zwei-browser.js`.
- Zu zweit an einem Rechner, jeder mit eigenem Konto: `clans/zu-zweit.html` (gebaut aus `zuzweit.html`) zeigt `clans/index.html` zweimal
  nebeneinander (`?sp=1`, `?sp=2`). `zuzweit-kopf.js` trennt die Hälften (Speicher, Controller, Fokus, Tastatur, Vollbild), `zuzweit.js` hat die
  Knöpfe, `zuzweit.py` setzt beides ein. Spieler 2 speichert auf dem Rechner unter `zz:<name>:…`. Test: `test-zuzweit.js`.
- Flüssige Mitspieler: Der Code steht in `online/index.html` (Block `<netz-gleiten>` und `netPos`/`netTell` dahinter), hier hängen nur Verfolger,
  Störsender und „steht im Menü“ daran. Rechentest ohne Browser: `node werkzeug/revierkampf/test-fluessig.js .` (Rucke, Abstand zur echten Stelle,
  Meldungen je Sekunde, vorher und jetzt). Eine Leitung wie in echt für die Browser-Tests: `VERZUG=60,60 node supabase-ersatz.js`.
- Verschobene Autos (`autos.js`, `autos.py`): Wer ein Auto, eine Tonne oder ein Rad wegschiebt, sagt den anderen, wo es landet (Ereignisse `pk`, `pq`,
  `ph`), die spätere Meldung nach Serveruhr zählt. Nach 2 Minuten steht es wieder auf seinem Platz, auf der Fahrbahn nach 30 Sekunden, aber nur, wenn
  kein Spieler in 140 m Umkreis ist oder in die Richtung schaut (bis 320 m); bei Verfolgung und Rennen bleibt bis 320 m alles stehen. Zeiten und
  Abstände stehen in `PKS`. `online/index.html` hat das noch nicht: `python3 werkzeug/clankrieg/autos.py` setzt es dort ein. Test: `test-autos.js`.

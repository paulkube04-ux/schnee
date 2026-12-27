# Clankrieg (Testversion unter /clans/)

Eine gemeinsame Stadt mit 19 Revieren. Clans aus höchstens drei Leuten holen sie sich von den Banden und voneinander.
Wer ein Revier holt, ist dort Boss. Reviere anderer Clans wackeln bei 0 % erst 24 Stunden, in denen der Boss oder sein
Clan an der roten Säule verteidigen kann.

Dazu: Jedes Revier füllt seinem Boss eine Kasse (30 € pro Stunde, höchstens 12 Stunden), abzuholen an seiner Säule im
Revier. Dort baut er auch die Sicherheit aus (Stufe 1 bis 3 = so viele Aufpasser jagen einen Angreifer, zu sehen an den
Ringen der Säule). Wer ein Revier zum Wackeln bringt, nimmt die halbe Kasse mit. Am Auto: Radar (andere Clans auf der
Karte bis 150 m, 400 m oder überall) und Störsender (fremdes Radar sieht einen nur aus der Nähe).

- `supabase-clankrieg.sql` (im Wurzelordner): Tabellen `ck_…` und Funktionen `ck_…`. Berührt weder Spielstände noch den
  Revierkampf (`rk_…`). Einmal im SQL Editor von Supabase ausführen, erneutes Ausführen schadet nicht.
- `clans/index.html` wird gebaut: `python3 werkzeug/clankrieg/bauen.py` nimmt `online/index.html`, setzt `modul.js` an die
  Stelle des Runden-Moduls und passt die Stellen drumherum an. Nach Änderungen an `online/index.html` einfach neu bauen.
  Änderungen am Clankrieg gehören in `modul.js` und `bauen.py`, nicht direkt in `clans/index.html`.
- `test-regeln.sql`: prüft die Regeln gegen eine lokale Wegwerf-Datenbank (leert die Tabellen, nie in Supabase ausführen).
- `test-zwei-browser.js`: drei Browser (einer im Handyformat) spielen gegen `../revierkampf/supabase-ersatz.js`:
  gründen, per Link beitreten, Revier holen, Live-Alarm, verteidigen, Rennen mit Countdown, Polizei des anderen, erwischen, Posten mit Kasse und Ausbau, Beute, Radar und Störsender.
- `feinschliff.js` und `feinschliff.py`: Kleinigkeiten, die ein Onlinespiel von sich aus können muss; `bauen.py` führt sie als Letztes aus.
  Die Live-Verbindung kommt von selbst wieder (auch wenn das Handy aufwacht), ein Schild sagt, wenn der Server nicht erreichbar ist. Startet
  dasselbe Konto auf einem zweiten Gerät in die Nacht, endet sie auf dem ersten. `clans/version.txt` trägt den Stempel des Baus: steht dort
  ein anderer als in der offenen Seite, bietet das Menü „Neue Version laden“ an. Im Clan-Menü: Neuigkeiten, „zuletzt da“, erste Schritte,
  Regeln eingeklappt. Über fremden Autos steht der Clan. Beim Fahren bleibt der Handy-Bildschirm an.
- `test-feinschliff.js`: prüft das mit vier Browsern (einer im Handyformat), Aufbau wie `test-zwei-browser.js`.

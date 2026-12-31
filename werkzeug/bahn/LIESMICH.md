# Ringbahn und Fahrradständer

    python3 werkzeug/bahn/bahn.py        # rund 10 s, braucht numpy und shapely, schreibt bahn.json

`bahn.json` wird beim Start neben `haeuser.json` und `kiez.json` geladen. **Fehlt sie, baut das Spiel den alten geraden Graben.** Der Aufbau steht unten in `bahn.py`.

## Woher die Maße kommen

* Gleise, Bahnsteige, Brücken und Fahrradständer: OpenStreetMap (ODbL), Auszug in `eingang.json`.
* Tiefe des Einschnitts, Hangkanten, Bahndamm, Bäume und Büsche: Höhenmodelle DGM1 und DOM1, Geoportal Berlin (dl-de/zero-2.0), Querschnitte alle 5 m.
* Umrisse von Hallen, Dächern und Vorplätzen: Luftbild 2025, Geoportal Berlin.
* Das Aussehen (Farben, Bauformen) ist nach Fotos und einer Führerstandsfahrt nachempfunden. Davon liegt **nichts im Repo**.

## Wie es im Spiel aufgebaut ist

* `u` sind Meter auf dem nördlichen S-Bahn-Gleis, von Osten (Greifswalder Straße, 0) nach Westen (3399). `o` ist der Abstand quer dazu, nach Norden positiv. `baP(u, o)` macht daraus Kartenpunkte, `baV(u, 'S' | 'A' | 'B' | 'b')` gibt Gleise und Betthöhe.
* Block `BA` in `index.html`: Bett, Hänge und Bahndamm, Tunnel und Brücken, Zäune, Masten, dann die Bahnhöfe `baPrenz`, `baSchoen`, `baOben` (mit Kettwurst-Laden), `baGreif`, die Rückseite der Arcaden `baArcaden`, die Halle `baHalle`, Hausseiten am Gleis `baKleid`, Fahrräder `baRaeder`.
* `baSchnitt` schneidet Rasen, Wege und Grundplatte über dem Einschnitt weg. Dreiecke mit doppelten Ecken müssen vorher raus, sonst bleibt das Loch halb zu.
* `BA.zu` und `baFrei` halten Straßenmöbel, die das Spiel nach Gefühl verteilt, aus Graben und Damm.
* `ohne`: Nummern der Häuser aus `haeuser.json`, die hier genauer gebaut sind.
* Alles Neue verbraucht keine Zufallszahlen aus `RW` und `RC`, sonst stünde der Rest der Stadt anders. Prüfwert `zufallswert` im Roboter: `0.09782592812553048`.
* Schwache Geräte: einfachere Räder, Bügel, Geländer und Zäune, kein ICE. Kleinteile der Bahn liegen dort in der Netzart `nah` und verschwinden ab 340 m, wie Gesimse und Lampen auch.
* `bahn.py` prüft am Ende selbst: Meldet es `FEHLER an Öffnung`, sticht der Einschnitt in eine Straße oder eine Kante an einer Straße hat keinen Zaun. So stand bis zum 31.12.2026 ein
  Geländer quer über der halben Stahlheimer Straße: Zwischen zwei Straßen, die mit einem Knick aneinanderstoßen, blieb ein Keil frei (`knick` schließt ihn).
* Die dunkle Bodenplatte unter der Stadt gibt es nur noch unter den offenen Stellen. Vorher waren das am Handy rund 10.000 Dreiecke in jedem Bild, die nie jemand gesehen hat.

Nach Änderungen: `python3 werkzeug/clankrieg/bauen.py`, dann Prüfroboter (`../robo`) und `../revierkampf/karte-online.js` laufen lassen. `online/index.html` lädt `../bahn.json`.

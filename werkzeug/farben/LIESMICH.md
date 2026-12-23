# Echte Fassadenfarben aus Straßenfotos

Quelle: Mapillary (Fotos CC BY-SA 4.0, © Mapillary-Mitwirkende). Im Repo liegen keine Fotos, nur ein Farbwert je Haus.
Nötig: Zugangsschlüssel für `graph.mapillary.com` (Header `Authorization: OAuth …`, als Network secret der Umgebung) und Zugriff auf `*.fbcdn.net`,
dazu `/tmp/geo2/alkis.json` (`../kiez/holen.sh`).

1. `python3 meta.py`: alle Fotos entlang der Straßen (Dezember 2026: 376.000), schreibt `meta.json`.
2. `python3 farben.py meta.json obs.json`: je Hausfront an der Straße bis zu 6 Fotos aus verschiedenen Fahrten, bevorzugt Winter (kein Laub).
   Fassadenpunkte über dem Erdgeschoss werden mit dem Kameramodell ins Foto gerechnet, Laub, Himmel, Fenster und Äste fallen weg.
3. `python3 uebernehmen.py obs.json`: gleicht Licht und Weißabgleich je Fahrt aus (Haus + Fahrt, abwechselnd mit Medianen gelöst), sortiert unsichere
   Werte aus und schreibt `farbe.json` und `farbe` in `kiez.json` (je Haus 0xRRGGBB, 0 = nicht gemessen). Der Unterschied zur typischen Fassade
   wird etwas verstärkt, damit Nachbarhäuser im blauen Nachtlicht unterscheidbar bleiben.

Sind nur einzelne Häuser neu: `python3 farben.py meta.json obs.json 1 nummern.json` misst nur die Häuser in der Liste und ergänzt `obs.json`.

Stand 2026-12-23: 4.162 Hausfronten gemessen, 3.528 verlässlich, 7.157 Hausteile mit Farbe. Seitenflügel desselben Gebäudes übernehmen die Farbe.
Ohne Messung gilt weiter die OSM-Farbe oder die Palette je Haustyp. Ändert sich `haeuser.json`, müssen die Farben neu gerechnet werden.

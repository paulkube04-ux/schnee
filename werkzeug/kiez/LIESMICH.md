# Der Straßenraum für `kiez.json`

Alles, woran man eine Straße erkennt, aus offenen Daten des Landes Berlin (Geoportal Berlin, Lizenz dl-de/zero-2.0):

| Schlüssel | Inhalt | Quelle (WFS auf gdi.berlin.de) |
| --- | --- | --- |
| `ta` | zu jedem Baum in `map.json` (gleiche Reihenfolge) Gattung × 10000 + Höhe m × 100 + Krone m, 0 = unbekannt | `baumbestand` |
| `tn` | Straßenbäume, die der Karte fehlen: x, y, Code | `baumbestand` |
| `alter` | ein Zeichen je Haus in `haeuser.json`: 0 Gründerzeit, 1 1920–45, 2 Nachkrieg, 3 ab 1990, 5 Gründerzeit unter Denkmalschutz, 9 sonst | `ua_gebaeudealter`, `denkmale`, Geschosshöhe |
| `tuer` | Haus, Kante, Abstand vom Kantenanfang (dm), Stufen ja/nein | `strassenbefahrung` (2014/15) |
| `licht` | x, y, Art: 1 Ausleger, 2 Aufsatz, 3 Ansatz, 4 doppelt, 5 Gas | `beleuchtung` |
| `litf` `pump` `post` `uhr` | x, y | `strassenbefahrung` |
| `halt` | Wartehäuschen: x, y, Winkel (Milliradiant), Länge | `strassenbefahrung` |

Koordinaten in Dezimetern. Erzeugen:

    ./holen.sh /tmp/geo2 && python3 lage.py /tmp/geo2 && python3 kiez.py /tmp/geo2      # braucht numpy, scipy, shapely

Geschätzt, nicht gemessen: Das Baualter gibt es nur je Block. Welches Haus im Block welches ist, folgt aus der Geschosshöhe
(Gründerzeit rund 3,8 m, Nachkrieg um 3 m). In Mitte fehlen die Eingänge in den Daten, dort setzt das Spiel eine Tür in die Hausmitte.
Fassadenfarben, Tore, Erker und Eckerker sind per `hsh` verteilt. Fehlt `kiez.json`, sieht das Spiel aus wie vorher.

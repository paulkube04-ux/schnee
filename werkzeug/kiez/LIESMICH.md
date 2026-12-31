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
Tore sind per `hsh` verteilt; Farben, Bauart, Erker, Balkone, Giebel, Ecktürme und Wandbilder kommen aus `../farben/` (`farbe`, `stil`, `hof`, `schmuck`, `turm`, `brand`, `bild`). Fehlt `kiez.json`, sieht das Spiel aus wie vorher.

## Zäune, Mauern, Hecken (2026-12-23)

`zaun.py` schreibt `zaun.json`, `kiez.py` übernimmt es als `zaun` in `kiez.json`: Liste aus `[Art, [x, y, ... in dm]]`, Art 0 Zaun, 1 hoher Zaun, 2 Hecke, 3 Mauer.
Quelle 1: OpenStreetMap über Overture Maps (`base/infrastructure`, Klasse fence, wall, hedge; Tore und Wege bleiben offen).
Quelle 2 (abgeleitet, nicht kartiert): Wo an der Hinterkante des Gehwegs kein Haus steht und nichts kartiert ist, bekommen kleine Parks und
Spielplätze einen Zaun, Rasen eine Hecke, Friedhöfe eine Mauer, Baulücken eine Hofmauer mit Tor. Große Parks, Plätze und Vorgärten bleiben offen.
Im Spiel baut `fenceRun()` daraus Zäune und Hecken, die beim Durchfahren umfallen, und Mauern, die stehen bleiben.

## Durchfahrten, Kartenrand, Hügel (2026-12-23)

* `durchfahrt.py /tmp/ov/seg.parquet` schreibt `durch.json` (in `kiez.json`: `durch`): 216 echte Hoftore und Passagen aus OpenStreetMap, durch die man fahren kann.
  Eintrag -1 ist der Tunnel der Kulturbrauerei. Im Spiel: `initDurch()`, `inDurch()`.
* `../robo/rand.py` schreibt `rand.json` (`rand`): die Grenzmauer zwischen den Straßensperren. Im Spiel: `buildRand()`, `inKiez()`.
* `../gelaende/huegel.py` schreibt `huegel.json` (`huegel`): 21 Parks und Friedhöfe aus dem Höhenmodell DGM1. Im Spiel: `initTerrain()`, `drape()`.
* `../gelaende/mauerpark.py` schreibt direkt in `kiez.json` (`mp`): `h` = Gelände von Mauerpark, Jahnstadion und Rückseite der Max-Schmeling-Halle (Gitter wie `huegel`, aus DGM1, Stadion im Stand 2022 vor dem Abriss), `s` = Säulenpappeln und Säuleneichen der ganzen Karte mit Höhe (Baumbestand Berlin). `kiez.py` übernimmt einen vorhandenen Schlüssel `mp`. Halle, Stadion, Mauer, Bearpit und Plätze stehen mit ihren gemessenen Lagen in `index.html` (`MPK`, `MPPLATZ`).
* `kiez.py` übernimmt alle drei; danach immer `../farben/uebernehmen.py`, `../farben/putz.py` und `../farben/waende.py`.
* `../parks/parks.py` schreibt direkt in `kiez.json` (`pk`): fehlende Parkbäume, Plätze, Wiesen, Wege und Hecken, siehe `../parks/LIESMICH.md`. `kiez.py` lässt den Schlüssel stehen.
* `../haeuser/fugen.py` schreibt direkt in `kiez.json` (`fugen`): geschlossene Spalten zwischen zwei Häusern, `[Haus, Höhe dm, Umriss, offene Seiten]`. Im Spiel am Ende von `buildHouses()`.
* `../haeuser/ueberbau.py` schreibt direkt in `kiez.json` (`steig`): Gehweg vor der Hauswand, an der eine Straße endet, `[x0, y0, x1, y1, Tiefe]` in dm, das Haus liegt rechts der Linie. Autos wenden dort 9 m früher (`W.wand`).

## Ampeln (2026-12-28)

`ampel.py` holt Ampelmasten und Richtungspfeile aus der `strassenbefahrung` (`at_mast_lsa`, `an_fahrbahnmarkierung_piktogramm`) und schreibt direkt in `kiez.json` (`ampel`: `m` Masten, `p` Pfeile, Aufbau im Kopf der Datei). `kiez.py` lässt den Schlüssel stehen.
Im Spiel verteilt `buildSignals()` sie auf die Zufahrten der Ampelkreuzungen aus `map.json`, `signalMeshes()` baut Masten, Bögen und Lampen, `lampState()` sagt, was sie zeigen.
Echt sind: welche Zufahrt einen Bogen, einen geraden Ausleger oder nur einen Pfosten hat, und die Pfeile auf der Fahrbahn. Angenommen: gerader Ausleger an Hauptstraßen in Mitte (dort fehlt die Mastart), und ein Linksabbieger-Signal überall dort, wo eine echte Linksabbiegerspur und ein Ausleger zusammenkommen.
Der Pfeil schaltet gleich mit dem Geradeaus-Signal, weil Verkehr und Bußgeld im Spiel nur zwei Phasen kennen.

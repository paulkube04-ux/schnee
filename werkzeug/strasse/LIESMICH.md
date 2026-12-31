# Schilder, Hausnummern, Haltestellen, Toiletten, Brunnen

    python3 werkzeug/strasse/strasse.py        # rund 7 s, braucht numpy und shapely, schreibt strasse.json

`strasse.json` wird beim Start neben `kiez.json` geladen. **Fehlt sie, sieht die Straße aus wie vorher.**

| Schlüssel | Inhalt | Quelle |
| --- | --- | --- |
| `vz` | Verkehrszeichen: x, y (dm), Blickrichtung (Milliradiant), bis zu drei Schilder von oben nach unten | Straßenbefahrung, Geoportal Berlin (dl-de/zero-2.0), Ebene `aa_verkehrszeichen` |
| `nr`, `nt` | Hausnummern: x, y, Richtung aus der Wand heraus, und die Texte dazu | OpenStreetMap (ODbL), an die echten Haustüren aus `kiez.json` gesetzt |
| `halt`, `hn` | Haltestellen: x, y, Richtung, Name, Linien mit Ziel, neues Wartehäuschen, Straßenbahn | OpenStreetMap, Standort der Schilder aus der Straßenbefahrung |
| `wc` | Toiletten: 0 neues Häuschen, 1 ältere ovale, 2 grünes Achteck am Senefelderplatz | OpenStreetMap |
| `tt`, `br`, `tb` | Tischtennisplatten, Brunnen (Bauform von Hand nach Fotos), Trinkbrunnen | OpenStreetMap |
| `sp` | Spielgeräte: Art (0 Turm mit Rutsche, 1 Kletternetz, 2 Nestschaukel, 3 Wipptier, 4 Balken, 5 Häuschen, 6 Fels, 9 Pumpe), x, y | OpenStreetMap; Schaukeln, Rutschen und Wippen stehen schon in `map.json` |
| `la` | Art jedes Ladens aus `map.json`, ein Buchstabe je Laden, in der Reihenfolge von `LADEN` | OpenStreetMap (`shop`, `amenity`, `cuisine`), zugeordnet über den Namen |
| `pf` | Kopfsteinpflaster: Nummer der Straße in `map.json` und je Stück 1 (Pflaster) oder 0 (Asphalt), nur für Straßen, bei denen `map.json` nicht oder nur teilweise stimmt | OpenStreetMap (`surface`) |

Die Rohdaten liegen gekürzt in `eingang.json`. Welche Nummer welches Schild ist, steht in `ART` in `strasse.py` und in `strBild()` in `index.html`.

## Was echt ist und was nicht

* **Standort und Art der Schilder sind echt**, Stand der Aufnahme 2011 bis 2016. Wohin sie schauen, steht nicht in den Daten: Sie schauen dem Verkehr entgegen, der auf ihrer Seite fährt. Einbahnstraßenschilder zeigen in die Fahrtrichtung aus OpenStreetMap.
* Weggelassen: Parken und Halteverbot, Wegweiser, alles auf Mittelinseln.
* Die Straßen im Spiel sind breiter als in echt. `ecke()` schiebt jeden Pfosten auf den Gehweg.
* Haltestellen in der Straßenmitte (Prenzlauer Allee, Danziger, Greifswalder) fehlen mit Absicht: Die Mitte bleibt frei zum Fahren.
* Spielplätze ohne eingetragene Geräte bekommen im Spiel einen festen Satz (`spielplaetze()`), immer denselben. Die besonderen Orte (Piratenschiffe, Elefant, Schnecke, Regenbogen, Holzburg) stehen in `SPTIER`: echter Ort, eigene Form.
* Wo die Stadt keine Türen aufgenommen hat (Mitte), hängt die Nummer an der nächsten Stelle der Hauswand.

## Läden

`ladenBild()` malt 32 Ladenfronten auf ein einziges Bild (4096 × 1024 Pixel, am Handy 2048 × 512), `ladenFront()` hängt je Laden zwei Dreiecke davon an die Wand. Vorher waren es ein leuchtender Kasten und vier
Balken, also kostet es am Handy nicht mehr. Cafés, Friseure und Kleiderläden haben zwei verschiedene Bilder. Nach Ladenschluss ist das Licht gedimmt. Was davor steht (Aufsteller, Blumeneimer, Eistüten, Fässer, Räder,
Obstkisten, die drehbare Säule beim Friseur), gibt es am Computer komplett, am Handy nur, was keinen eigenen Zeichenaufruf braucht.

Ein neuer Laden: Szene in `S` in `ladenBild()` malen (Fenster 374 × 202 cm), Name in `LADEN` hier und in `strasse.py` eintragen, Zuordnung in `WAS` oder `WORT`.
Hausnummern rückt `im_laden()` neben das Schaufenster.

## Kopfsteinpflaster

`settBild()` malt die Steine: ein graues Bild für 9,6 × 9,6 m Straße (1024 Pixel, am Handy 512, ein Byte je Pixel), kein Stein wie der andere. In der Ferne verschwimmt es von selbst zu einem ruhigen Ton. Die Reihen liegen quer zur Fahrt, auch in Kurven.
Größe ändern: die Zahlen 20 (Steine nebeneinander) und 25 (Reihen). Leiser: `.16` (Unterschied zwischen den Steinen) auf `.09` und `.7` (Fuge) auf `.84`.

An Kreuzungen behält die durchgehende Straße ihren Belag, bei zweien gewinnt der Asphalt (`schnitt()`). Der Asphalt liegt 2 cm höher als das Pflaster: Bei weniger sticht am Hang das eine durch das andere.
Auf Pflaster (`surfaceAt` gibt `k` 1) rumpelt es und das Bild wackelt leicht.

## Im Spiel

Block „the street as the city's survey has it" in `index.html`: `strBau()`, `strDinge()`. Alle Schilder teilen sich ein gezeichnetes Bild (1024 Pixel, am Handy 512) und ein Material, ein Netz je 280-m-Quadrat, am Handy bis 130 m sichtbar. Keine Zufallszahlen aus `RW` oder `RC`.

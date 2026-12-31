# Echte Häuser für `haeuser.json`

Erzeugt die Datei `haeuser.json` (rund 12.900 Häuser im Spielgebiet) aus offenen Daten des Landes Berlin
(Geoportal Berlin, Lizenz dl-de/zero-2.0, also ohne Auflagen):

- **ALKIS Gebäude** (WFS `https://gdi.berlin.de/services/wfs/alkis_gebaeude`): Grundrisse und Geschosszahl
- **3D-Gebäudemodell LoD2** (`https://gdi.berlin.de/data/a_lod2/atom/`, Kacheln `LoD2_391..394_5820..5823.zip`): Grundriss je Gebäudeteil, Trauf- und Firsthöhe, Dachform
- **TrueDOP Sommer 2025** (WMS `https://gdi.berlin.de/services/wms/truedop_2025_sommer`, Ebene `truedop_2025_sommer_rgb`, 0,5 m je Pixel): Dachfarbe

Die Skripte erwarten die Downloads unter `/tmp/geo/` (alkis.json, lod2/*.xml, dop/d_E_N.jpg) und schreiben nach `/tmp/work/`.
Reihenfolge:

1. `fit.py` … `fit5.py`: Lage von EPSG:25833 auf Spielkoordinaten (Meter, +y Nord) einpassen, gegen die alten Blöcke aus `map.json`.
   Ergebnis `xf2.json` (Drehung ca. 2,3°, Maßstab 1,001, Restfehler ca. 0,4 m).
2. `lod2.py`: CityGML lesen, je Gebäudeteil Grundriss, Boden-, Trauf- und Firsthöhe, Dachform.
3. `stage1.py`: in Spielkoordinaten umrechnen, Überdeckung mit den alten Blöcken messen (nur Häuser, wo das Spiel schon Häuser hatte).
4. `stage2.py`: Teile eines Gebäudes mit gleicher Höhe verschmelzen, Straße und Gehweg freihalten (Straßensegmente aus dem Spiel, `segs.json`),
   Brandwände erkennen, Nachbarn mit fast gleicher Höhe angleichen, abgerundetes Dach (Schräge von jeder freien Wand, flache Mitte), Höhen auf 80 %.
   Feste Höhe 12,8 m an den Häusern unter den Wahrzeichen Colosseum, Prater und Stadtbad.
5. `stage3.py`: Dachfarbe aus dem Luftbild (Mehrheit der Pixel: Ziegelrot, Braun, Schiefer, Grau, Hell, Grün, Schwarz), Ausgabe `hs.json` → `haeuser.json`.

Ein Datensatz in `haeuser.json`:
`[Gebäude-Nr, Typ (0 Altbau, 1 Platte, 3 niedrig), Geschosse laut ALKIS, Traufhöhe dm, Dachhöhe dm, Tiefe der Dachschräge dm, Dachfarbe,
  Ringe (dm, ab dem 3. Wert als Differenz), Brandwände [Kante, Traufe Nachbar dm, Dachhöhe Nachbar dm, …], flache Dachmitten, Dachschrägen]`

Das Spiel (`buildHouses` in `index.html`) baut daraus Wände, Brandwände und Dach. Alles Zufällige dort kommt aus `hsh`, nie aus `RW`,
damit Bäume, Autos und Aufträge bleiben, wo sie waren. Fehlt `haeuser.json`, baut das Spiel die alten Blöcke wie vorher.

## Fassadenfarben aus OpenStreetMap (2026-12-21)

overpass-api.de und download.geofabrik.de sind aus der Cloud-Umgebung nicht erreichbar (Verbindung wird zurückgesetzt).
Die OSM-Gebäude gibt es aber auch bei Overture Maps auf S3 (Lizenz der Gebäude: ODbL):

    python3 overture.py buildings building id,names,facade_color,roof_color,roof_material,height,num_floors,geometry,sources /tmp/geo/ov/buildings.parquet
    python3 overture.py places place id,names,categories,brand,confidence,geometry,basic_category /tmp/geo/ov/places.parquet
    python3 fassadenfarben.py      # hängt an hs.json je Haus als 12. Feld die Farbe an (Hex ohne #), schreibt hs_fc.json

Stand Dezember 2026: nur rund 190 der 12.900 Häuser im Spielgebiet haben eine Farbe in OSM, davon 120 weiß.
Das Grau #778899 steht auf Hunderten Häusern gleichzeitig (Massenimport) und wird ignoriert.

## Nachtrag fehlender Häuser (2026-12-23)

`stage1.py` nimmt nur Häuser, die auf den alten Blockumrissen stehen. Dadurch fehlten rund 420 echte Häuser, darunter ganze Zeilen an der Straße.
`nachtrag.py 12932` hängt sie hinten an `haeuser.json` an (Grundriss und Geschosse aus ALKIS, Höhe wie das Nachbarhaus oder aus den Geschossen,
Dachfarbe aus dem TrueDOP). Die Nummern der alten Häuser bleiben gleich. Nicht ergänzt: Tiefgaragen, Bauten im Sportpark, an handgebauten Orten
und an den Kirchen des Spiels. Danach `../kiez/kiez.py` neu laufen lassen (Baualter und Türen je Haus).

## Lücken in den Straßenfronten (2026-12-23)

Die Straßen des Spiels sind breiter als die echten. Beim Freischneiden verschwanden deshalb manche Vorderhäuser. Reihenfolge der Werkzeuge:

1. `python3 luecken.py [liste.json]` misst: alle 2 m ein Strahl von jeder Straße gegen das Kataster (ALKIS), Ausgabe `leer` und `dünn`.
2. `python3 ruecken.py 13355` holt fehlende Vorderhäuser zurück, mit der Front an der Hinterkante des Gehwegs (157 neu, 150 vergrößert).
3. `python3 ergaenzen.py` ergänzt Teile echter Häuser, die noch fehlen, obwohl Platz ist (27).
4. Danach neu: `../kiez/durchfahrt.py`, `../kiez/zaun.py`, `../kiez/kiez.py`, `../farben/farben.py` nur für neue Häuser, `../farben/uebernehmen.py`.

Stand: 13.542 Hausteile. Was `luecken.py` noch als leer meldet, sind Kirchen, Bahnhöfe, Garagen und Häuser, auf deren Platz im Spiel eine Straße liegt.
`bauen.py` macht aus einem Grundriss einen fertigen Datensatz (Höhe, Brandwände, Dach, Dachfarbe).

## Hohle Häuser, Spalten, kaputte Dächer (2026-12-27)

Nach dem Freischneiden der Straßen galten viele Kanten noch als Brandwand, obwohl der Nachbar fehlt. Das Spiel zeichnete dort keine Wand, und man sah ins leere Haus. Zum Schluss immer:

1. `python3 heilen.py` ergänzt die fehlenden Wände, schneidet löchrige Dachflächen neu und setzt in schmalen Flügeln einen First. Neues 13. Feld je Haus: `[Kante, von ‰, bis ‰, …]` = Stücke einer Brandwand ohne Nachbarn. Die Kantennummern bleiben gleich.
2. `python3 fugen.py` schließt Spalten unter 1,7 m zwischen zwei Häusern (`fugen` in `kiez.json`).

Danach `../robo/robo.js` (`flut`, `fahrt`) und die Bilder aus `../rundgang/`.

## Zu niedrige Häuser (2026-12-27)

Das amtliche 3D-Modell trägt 3 m ein, wo keine Höhe gemessen wurde (31 Häuser, zum Beispiel die Ecke Paul-Robeson-Straße/Seelower Straße). Weitere 120 waren zu niedrig, weil
das Modell älter ist als der Dachausbau. `python3 hoehen.py [Ordner mit bDOM-Kacheln]` hebt sie auf die Höhe aus dem Oberflächenmodell (bDOM, April 2026) und passt die
Brandwände der Nachbarn an. Danach `heilen.py`, `fugen.py`, `../farben/putz.py` und der Prüfroboter.

Bei 35 Häusern (zum Beispiel den Plattenbauten in der Rosenthaler Straße) hatte die im Spiel verbreiterte Straße das hohe Vorderhaus ganz abgeschnitten, übrig blieb der niedrige
Hofanbau. `python3 vorderhaus.py [Ordner mit bDOM-Kacheln]` gibt dem Rest die Höhe des Vorderhauses und passt die Brandwände an. Einmal nach `hoehen.py` laufen lassen, danach wie oben.
`heilen.py` würfelt bei jedem Lauf die Reihenfolge der Dachpunkte neu, der Vergleich zeigt dann Tausende geänderte Häuser, auch wenn man nichts sieht.

## Häuser über einem Weg (2026-12-31)

Wo in echt ein Haus quer über einem Weg steht und nur eine Durchfahrt hat, blieb beim Freischneiden der Straßen eine Lücke in der Häuserzeile. `ueberbau.py` schließt sie, bisher an
einer Stelle: Gaudystraße 15 bis 18, wo die Sonnenburger Straße an der Rückseite endet. Das Haus geht durch, die Durchfahrt steht in `../kiez/durch.json`, davor liegt Gehweg (`steig`).
Für weitere Stellen dort Grundriss, Durchfahrt und Bauplan ergänzen. Nach `nachtrag.py`, `ruecken.py` oder `heilen.py` noch einmal laufen lassen.

## Kirchen (2026-12-27)

* `kirchplatz.py 13539` hängt drei echte Nachbarhäuser an, die neben der Elias- und der Herz-Jesu-Kirche fehlten (dort war früher alles frei gehalten).
* `kirchendach.py` lässt Kirchendächer auch zu niedrigeren Anbauten hin abfallen. Beides nach `heilen.py`; das Spiel rechnet in `buildHouses` mit derselben Regel (Nachbar mehr als 1 m niedriger).
* In `index.html` stehen die Bauteile (Spitz- und Rundbogenfenster, Rosen, Uhren, Portale, Türme) im Block "parts for churches", alles in gemeinsamen Netzen. Von Hand gebaut: `PKEIGEN` (Elias, Herz-Jesu, Elisabeth), `PKKIR` (Zion, Gethsemane, Bartholomäus), `kImmanuel`, `kPaulGerhardt`, `kAugustinus`, `kStephanus`, `kSegen`. Alle anderen Kirchen bekommen Fenster und Pfeiler aus `chWand`.

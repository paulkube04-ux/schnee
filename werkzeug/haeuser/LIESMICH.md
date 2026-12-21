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

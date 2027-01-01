# Erdgeschosse nach Fotos

Je Hausfront steht fest, was ein Foto unten zeigt: Läden mit Tür, Rahmen, Markise und Tischen, Haustüren, Tore, Fenster, Sockel. Fotos selbst liegen nie im Repo.

| Schritt | Datei | Was sie tut |
| --- | --- | --- |
| 1 | `erdgeschoss.py` | holt Mapillary-Fotos einer Front und entzerrt die unteren Meter (nur zum Anschauen) |
| 2 | `eg.txt` | die Mitschrift, eine Zeile je Haus, Schreibweise steht oben in der Datei. Meter ab der linken Hausecke, von der Straße gesehen |
| 3 | `eg.py` | Mitschrift -> `erdgeschoss.json` (mit Foto-Nummern, Monaten und wie sicher) |
| 4 | `einbauen.py` | -> `eg` und `egl` in `strasse.json`, Hausnummern neben die Türen. **Nach jedem Lauf von `strasse.py` noch einmal starten** |
| 5 | `stand.py` | `stand.json` -> `STAND.md`, Kacheln zu 250 m |

## Was im Spiel daraus wird

`strasse.json`: `eg` = je Haus [Haus, Kante, Wandfarbe, Fugen, Sockelfarbe, Sockelhöhe, Graffiti, Teile]; `egl.l` = Läden mit Nummer aus `map.json` (-1 = neu) und neuem Eintrag, `egl.weg` = Läden, die auf dem Foto keine Front haben. `map.json` bleibt, wie es ist.

Gezeichnet wird im Block "ground floors after photos" (`index.html` und `online/index.html`, gleich): `egMauer` Wand, Sockel, Fenster; `egTueren` Türen und Tore; `shopFoto`/`egFront` Läden; `egDavor` Tische und Ähnliches; `egDinge` Kästen am Bordstein.

* Alles an der Wand liegt im Netz der Fassaden (`cgb('fas')`), Scheiben im Netz der Läden. Kein neues Material, kein Zeichenaufruf mehr.
* `shopLos` macht für jeden ersetzten Laden dieselben Würfe wie vorher `shopReal`. Wer `shopReal` ändert, muss `shopLos` mitändern, sonst verschiebt sich die Welt. Prüfen: `RC()` nach dem Laden ist mit und ohne `eg` gleich (0.8725097985006869).
* Schilder: 512 Namen je Blatt. Gleiche Namen im Umkreis von 500 m teilen sich ein Feld.
* Fehlt bei einem Laden die Tür in den Daten (kein Foto zeigt sie), sitzt sie geschätzt rechts. Strecken über 4 m ohne Angabe behalten ihr altes Aussehen.
* Farbe der Schrift, Zahl der Scheiben, welche Fenster Licht haben und die Form von Graffiti sind nicht vom Foto.

Bilder mit echten Ladennamen: `OPT='{"fake":false}' node werkzeug/rundgang/spot.js …`

## Orte und Wikimedia Commons

* `platz.py` entzerrt eine beliebige senkrechte Fläche (Tor, Platz, Kiosk) aus Mapillary-Fotos. Von mehreren Seiten gesehen lässt sich so auch eine Lage berechnen.
* `orte.json` hält Orte ohne eigene Hausfront fest (Foto, Jahr, wie sicher), `einbauen.py` schreibt sie als `ort` in `strasse.json`, `egOrte` zeichnet sie. `frei` = [x, y, Radius]: dort steht kein Baum im Weg (die Zufallswürfe bleiben gleich). `statt` = [x, y]: der einfache Brunnen aus den Kartendaten entfällt dort.
* Orte mit `"art": "teile"` brauchen keinen eigenen Code: `teile` ist eine Liste einfacher Körper, `p` der Mittelpunkt, `w` die Richtung der a-Achse in Grad (Gegenuhrzeigersinn, 0 = Osten), b liegt links davon, Höhen ab Boden. `b` Quader [a, b, h, Breite a, Breite b, Höhe, Farbe, Drehung], `c` Trommel [a, b, h, Radius unten, oben, Höhe, Ecken, Farbe], `s` Grundriss hochgezogen, `e` Umriss von vorn [[a, h]…], von b, bis b, `z` Balken zwischen zwei Rechtecken, `w` Walmdach, `l` leuchtender Quader, `g` Lichtfleck am Boden, `t` Schrift [a, b, Richtung, h, Größe, Text, Farbe, 1 = unbeleuchtet], `f` besprühte Wand, `k` Umriss zum Anstoßen. Gezeichnet von `egTeile`.
* Lage von Dingen unter Bäumen: Luftbild vom Frühjahr ohne Laub, WMS `https://gdi.berlin.de/services/wms/dop_2025_fruehjahr`, Ebene `dop_2025` (nur zum Messen).
* Jede Straße wird mit **beiden** Quellen geprüft: Mapillary und Wikimedia Commons (Suche nach Koordinaten und nach Namen). Es gilt das neueste Foto. Fotos ansehen, nie ins Repo legen.
* Weitere Dinge in `eg.txt` (`X Meter …`): `Tafel Breite unten-oben Farbe Zeilen` (Schild, Transparent, Plakat; die Schrift ist nur angedeutet), `Schrift "TEXT" unten Größe Farbe [hoch]` (einzelne Buchstaben an der Wand), `Ranke von-bis unten-oben`, `Streifen von-bis unten-oben Farbe` (andersfarbiges Wandfeld), `Bogenfenster Breite unten-oben`, `Metallfigur`, `Kübelbaum`, `Biertisch`.
* `wandbilder.json` hält die echten Wandbilder fest (Haus, Wand, Rechteck, Foto, Jahr), `wandbilder.py` schreibt sie als `wb` in `kiez.json`. Gezeichnet werden sie in `wandPic` (`ECHT`): gleiche Wand, gleiche Größe und Farbstimmung wie in echt, aber immer ein **eigenes Motiv**, nie das Original nachmalen. Der Bilderbogen hat 32 Felder und ist voll; ein neues Bild braucht ein freies Feld, sonst kostet es Bildspeicher.
* `fenster` in derselben Datei: 18 Seitenwände, an denen das Spiel ein Bild hatte, die auf Fotos aber Fenster haben. Alle 56 alten Bilder wurden 2027-01 so geprüft; der Rest hängt an wirklich kahlen Wänden oder ist auf keinem Foto zu sehen.

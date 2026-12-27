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

## Vom Messwert zur Hauswand (2026-12-27)

`farbe.json` sind Messwerte. Was das Spiel zeigt, machen zwei weitere Skripte daraus. Nach jedem `uebernehmen.py` oder `../kiez/kiez.py` laufen lassen
(brauchen nur numpy, keine Downloads):

    python3 putz.py      # Farbe und Bauart je Haus: farbe, stil, hof in kiez.json
    python3 waende.py    # kahle Seitenwände und Wandbilder: brand, bild in kiez.json

`putz.py`:

1. **Licht herausrechnen.** Schattenseiten sind auf den Fotos dunkler und bläulich oder grünlich, und zwar die ganze Häuserzeile. Der kühle Stich der
   Nachbarschaft (gleiche Straße, gleiche Seite, 150 m) wird abgezogen. Ein warmer Stich bleibt, Sandfarben und Ziegel sind hier die Regel.
2. **Kräftiger.** Der Unterschied zur typischen Fassade wird in OKLab 2,3-fach gezogen, der Farbton bleibt. Türkis, Blau und Lila bleiben matt.
3. **Fronten ohne Messung** bekommen eine Farbe aus ihrer Nachbarschaft, und zwar die, die sich am besten von den Häusern daneben abhebt.
4. **Nachbarn auseinanderziehen.** Fast gleiche Farben nebeneinander rücken in der Helligkeit etwas ab.
5. **Bauart** (`stil`, ein Zeichen je Haus): 0 reicher Stuck, 1 ruhiger Stuck mit Bögen, 2 Klinker, 3 glatt abgeputzt, 4 zwanziger Jahre, 5 Nachkrieg,
   6 Neubau, 7 Platte. 2 folgt aus der gemessenen Farbe, 4 bis 7 aus Baualter und Geschosshöhe. Ob ein Altbau 0, 1 oder 3 ist, weiß keine Quelle:
   Das ist gewürfelt, nie zweimal dasselbe nebeneinander.
6. **Wohnstadt Carl Legien:** zur Straße überall Gelb, die Hofwände je Hofpaar rot, blau oder grün (`hof`). Quelle: Landesdenkmalamt Berlin, visitberlin.de.
   Welches Hofpaar welche Farbe hat, ist geraten.

Stand: 5.170 Straßenfronten, davon 3.672 aus Fotos (71 %), der Rest geschätzt.

`waende.py` sucht Seitenwände von Altbauten, die an einer Lücke anfangen und quer zur Straße stehen. In echt sind das kahle Brandwände, im Spiel hatten sie
Fenster. Wände, die man von der Fahrbahn gut sieht (Häuser, Bäume und das U2-Viadukt verdecken), bekommen ein Bild: zuerst den Namen des Kiezes, in dem sie
stehen, sonst ein Motiv oder eine alte Reklame, gleiche Motive weit auseinander. Die 32 Bilder malt das Spiel selbst (`wandPic`), es sind eigene Entwürfe.

Im Spiel: `facadePic` malt alle acht Bauarten in ein Bild (Rot = Wand, Grün = Stuck und Rahmen, Blau = Fensterscheibe), `fasMat` färbt es je Haus ein, würfelt
die hellen Fenster und legt das Licht der echten Straßenlaternen auf die unteren Geschosse. Nicht gemessen, nur typisch: Farbe von Stuck und Erdgeschoss
(`houseLook`), Erker und Balkone (`altbauTrim`), Ecktürme (`eckTurm`), Giebel und Gauben (`roofRow`). Alles aus `hsh`, nie aus `RW`.

### Geprüft, aber nicht verwendet

- **3D-Mesh-Modell Berlin 2025** (Befliegung Juni 2025, jede Fassade mit Foto): wäre die beste Quelle für die fehlenden 29 %. Das Downloadportal war Ende
  Dezember 2026 in Wartung, und die Daten stehen unter eigenen Bedingungen statt einer offenen Lizenz: vorher lesen, ob ein Farbwert je Haus erlaubt ist.
- **BMAT** (Fassadenmaterial je Gebäude für 73 Städte, doi 10.6084/m9.figshare.31569370): kennt auch Berlin, aber nur das Material (Ziegel, Putz …), keine Farben.
  Am 27. Dezember 2026 ausprobiert und auf Pauls Wunsch wieder verworfen: nicht noch einmal einbauen.

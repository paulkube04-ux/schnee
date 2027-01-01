# Echte Fassadenfarben aus Straßenfotos

Quelle: Mapillary (Fotos CC BY-SA 4.0, © Mapillary-Mitwirkende). Im Repo liegen keine Fotos, nur ein Farbwert je Haus.
Nötig: Zugangsschlüssel für `graph.mapillary.com` (Header `Authorization: OAuth …`, als Network secret der Umgebung) und Zugriff auf `*.fbcdn.net`,
dazu `/tmp/geo2/alkis.json` (`../kiez/holen.sh`).

1. `python3 meta.py`: alle Fotos vor den Hausfronten, in Zellen von 16 m (Dezember 2026: 789.000; mit größeren Zellen schneidet Mapillary die Liste ab), schreibt `meta.json`.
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
(brauchen nur numpy, keine Downloads, `putz.py` liest auch `material.json`):

    python3 putz.py      # Farbe, Bauart, Schmuck je Haus: farbe, stil, hof, schmuck, turm in kiez.json
    python3 waende.py    # kahle Seitenwände und Wandbilder: brand, bild in kiez.json
    python3 ../fotos/wandbilder.py    # immer danach: echte Wandbilder (wb), Wände mit Fenstern wieder frei

`putz.py`:

1. **Licht herausrechnen.** Schattenseiten sind auf den Fotos dunkler und bläulich oder grünlich, und zwar die ganze Häuserzeile. Der kühle Stich der
   Nachbarschaft (gleiche Straße, gleiche Seite, 150 m) wird abgezogen. Ein warmer Stich bleibt, Sandfarben und Ziegel sind hier die Regel.
2. **Kräftiger.** Der Unterschied zur typischen Fassade wird in OKLab 2,3-fach gezogen, der Farbton bleibt. Türkis, Blau und Lila bleiben matt.
3. **Ziegelhäuser** (`material.json`, siehe unten): Zusammenhängende Bauten bekommen eine gemeinsame Farbe, nämlich den mittleren Messwert, begrenzt auf
   Ziegelrot bis Ockergelb und dunkler als Putz. Sehr helle, blasse Messwerte werden gelber Ziegel. Ist der Messwert grau oder grünlich (Schatten) oder fehlt
   er, gilt die Farbe des nächsten Ziegelbaus mit brauchbarer Messung (87 von 184 Bauten haben eine).
4. **Fronten ohne Messung** bekommen eine Farbe aus ihrer Nachbarschaft, und zwar die, die sich am besten von den Häusern daneben abhebt.
5. **Nachbarn auseinanderziehen.** Fast gleiche Farben nebeneinander rücken in der Helligkeit etwas ab. Ziegelhäuser bleiben, wie sie sind.
6. **Bauart** (`stil`, ein Zeichen je Haus): 0 reicher Stuck, 1 ruhiger Stuck mit Bögen, 2 Klinker, 3 glatt abgeputzt, 4 zwanziger Jahre, 5 Nachkrieg,
   6 Neubau, 7 Platte. 2 folgt aus `material.json`, 4 bis 7 aus Baualter und Geschosshöhe. Ob ein Altbau 0, 1 oder 3 ist, steht in
   `schmuck.json` (siehe unten). Häuser ohne brauchbares Foto übernehmen Bauart und Balkone eines der 14 nächsten angesehenen Häuser, aber nie Erker,
   Giebel oder reichen Stuck.
7. **Wohnstadt Carl Legien:** zur Straße überall Gelb, die Hofwände je Hofpaar rot, blau oder grün (`hof`). Quelle: Landesdenkmalamt Berlin, visitberlin.de.
   Welches Hofpaar welche Farbe hat, ist geraten.

Stand vor der zweiten Durchsicht (unten): 5.170 Straßenfronten, davon 3.672 aus Fotos (71 %), der Rest geschätzt. 280 Fronten sind aus Ziegel: 196 Altbauten in Bauart 2, die übrigen 84
(Nachkrieg, Neubau, Flachbauten) behalten ihre Bauart und bekommen nur die Ziegelfarbe.

## Was wirklich aus Ziegel ist: `material.json` (2026-12-27)

Quelle: BMAT, Hanyu Yin u. a., Peking-Universität, [doi 10.6084/m9.figshare.31569370](https://doi.org/10.6084/m9.figshare.31569370), CC BY 4.0
(die Quelle steht auch auf dem Titelbild des Spiels). Je Haus das Material der Straßenfassade, von einem Bildmodell in Google-Street-View-Fotos erkannt, hier fast alle
von 2022. `material.json` enthält davon nur ein Zeichen je Haus, für 4.315 der 5.170 Straßenfronten (83 %).

Vorher war „Klinker“ aus der gemessenen Farbe geraten. Von 168 solchen Fronten waren laut BMAT 128 gar nicht aus Ziegel, meist rötlich gestrichener Putz, und von den 280
echten Ziegelfronten waren nur 28 dabei. Stichprobe an bekannten Ziegelbauten: Umspannwerke Humboldt und Koppenplatz, Felix-Mendelssohn-Bartholdy-Gymnasium,
Feuerwache Oderberger Straße, Königstadt-Brauerei, Krankenhaus Fröbelstraße, alle richtig erkannt.

`material.js` holt die Angaben neu: Seite des Datensatzes im Browser öffnen, Skript in die Konsole einfügen. Es liest von der 295 MB großen Berliner Datei nur
unseren Kiez, gut 8 MB. Aus der Cloud-Umgebung ist figshare nicht erreichbar. Die Reihenfolge ist die von `haeuser.json`: Ändert sie sich, neu holen.

Nicht benutzt: „Beton“ und „Stein“. Bei Altbauten könnten sie glatten Putz und reichen Stuck bedeuten, das ließ sich aber nicht prüfen.

`waende.py` sucht Seitenwände von Altbauten, die an einer Lücke anfangen und quer zur Straße stehen. In echt sind das kahle Brandwände, im Spiel hatten sie
Fenster. Wände, die man von der Fahrbahn gut sieht (Häuser, Bäume und das U2-Viadukt verdecken), bekommen ein Bild: zuerst den Namen des Kiezes, in dem sie
stehen, sonst ein Motiv oder eine alte Reklame, gleiche Motive weit auseinander. Die 32 Bilder malt das Spiel selbst (`wandPic`), es sind eigene Entwürfe.

Im Spiel: `facadePic` malt alle acht Bauarten in ein Bild (Rot = Wand, Grün = Stuck und Rahmen, Blau = Fensterscheibe), `fasMat` färbt es je Haus ein, würfelt
die hellen Fenster und legt das Licht der echten Straßenlaternen auf die unteren Geschosse. Nicht gemessen, nur typisch: Farbe von Stuck und Erdgeschoss
(`houseLook`), Gauben (`roofRow`), Alterung der Wände (`fasMat`). Alles aus `hsh`, nie aus `RW`.

## Nichts Erfundenes: `schmuck.json` und `ecktuerme.json` (2026-12-27)

Vorher waren Stuck, Erker, Balkone, Giebel und Ecktürme gewürfelt. Das machte den Kiez viel reicher, als er ist.

- **`schmuck.json`**: 1.769 Altbaufronten entzerrt aus Mapillary-Fotos und einzeln angesehen, 1.642 brauchbar. `{Haus: Code}`, die Ziffer ist die Bauart, dahinter
  `l m r` Balkone links, Mitte, rechts, `L M R` Erker, `g` Giebel, `z` unsaniert grau. Ergebnis: 793 glatt verputzt, 635 schlichter Stuck, nur 58 reicher Stuck
  (rund 4 %, im Spiel waren es vorher über ein Drittel), 724 mit Balkonen, 59 mit Erker, 57 mit Giebel.
- **`ecktuerme.json`**: alle 597 Häuserecken mit Luftbild (TrueDOP 2025), Oberflächenmodell (bDOM 2026) und Straßenfotos verglichen. Echt sind acht: fünf Türme und
  drei kleine Laternen auf dem Dach. Eintrag: Haus, Ecke x y, Winkel, Radius, Höhe über der Traufe, Haube (0 Zelt, 1 Kuppel), Farbe, nur auf dem Dach.
  Rund 200 erfundene sind weg.

Regel: Was hier nicht steht, wird nicht gezeichnet. Neue Bauteile nur mit Foto oder Höhenmessung.

### Zweite Durchsicht: fast alle Fronten (28. Dezember 2026)

Alle übrigen Straßenfronten entzerrt (`fronten.py`) und einzeln angesehen, auch Nachkrieg, Neubau und Platte. Von 5.176 Fronten:

| | vorher | jetzt |
|---|---|---|
| Farbe aus Fotos | 3.675 (71 %) | 4.985 (96 %), davon 4.414 gemessen und 571 mit dem Auge abgelesen |
| Bauart, Balkone, Erker, Giebel einzeln angesehen | 1.637 (32 %) | 4.795 (93 %) |

    python3 fronten.py meta.json ordner [nummern.json]   # entzerrte Bilder je Haus (nicht ins Repo) und fronten.json mit Farbwerten
    python3 uebernehmen.py obs.json neu                  # füllt nur Häuser ohne Farbe, vorhandene bleiben

- **`schmuck.json`** gilt jetzt vor jeder Schätzung aus Baualter und Geschosshöhe, auch mit den Ziffern 2 und 4 bis 7. Neu ist `p`: verputzt, obwohl
  `material.json` Ziegel sagt. Ist eine Front laut Foto Stuck und laut `material.json` Ziegel, bleibt die Ziegelfarbe (Ziegelfelder mit Stuckrahmen).
- **`gesehen.json`**: Farbe als Buchstabe (`w c g m r o y b p n`: weiß, creme, grau, matt braun, rot, orange, gelb, blau, rosa, grün). Eine Messung, die nicht
  dazu passt (Laub, Schatten, verdrehtes Foto), wird verworfen, dann gilt der Buchstabe. Das ist gröber als eine Messung.
- Balkone an Häusern nach 1920 waren im Spiel noch ausgewürfelt. Jetzt stehen sie nur, wo ein Foto sie zeigt.
- Offen: 381 Fronten ohne brauchbares Foto, 303 davon mit mindestens drei Geschossen. Die meisten stehen in Chodowieckistraße, Am Schweizer Garten,
  Lottumstraße, Kuglerstraße, Kanzowstraße, Lehderstraße und Langhansstraße. Sie bekommen Bauart und Farbe aus der Nachbarschaft.

### Häuser nach Foto nachgebaut (28. Dezember 2026)

Farbe und Bauart allein waren zu grob: Balkone, Erker und Gauben standen nicht dort, wo sie auf dem Foto stehen. Deshalb hat jedes Haus mit brauchbarem Foto
einen eigenen Bauplan in **`bau.json`**, zum Beispiel `"4348": "6x5 E16.13t B25.13 D16r"`: 6 Fensterachsen, 5 Geschosse, Erker an Achse 1 und 6 vom ersten bis
dritten Stock mit Balkon obendrauf, eiserne Balkone an Achse 2 und 5, runde Gauben über 1 und 6. Die ganze Schreibweise steht oben in `bauplan.py`.
Gezeichnet wird das in `index.html` (`bauPlan`, `bauTeile`).

    python3 bauplan.py plan.txt        # abgeschriebene Pläne prüfen und nach bau.json und schmuck.json übernehmen
    python3 putz.py                    # Farben, Bauart und Pläne nach kiez.json
    python3 waende.py                  # Wandbilder neu verteilen
    python3 ../fotos/wandbilder.py     # echte Wandbilder an ihre Wände
    python3 ../clankrieg/bauen.py      # /clans/ neu bauen
    THREE=… python3 vergleich.py ordner bild.jpg 4348 7193     # Foto über dem Haus im Spiel, zum Prüfen

- **Geprüft wird streng:** `bauplan.py` nimmt keinen Plan an, dessen Geschosse nicht zur gemessenen Haushöhe passen, dessen Achsen unmöglich breit oder schmal
  wären oder der eine Achse nennt, die es nicht gibt. Die zehnte Achse heißt `A`, nicht `10`.
- **Lange Blocks** ab 55 m zeigt kein Foto ganz. Das gesehene Stück wiederholt sich nach beiden Seiten (`44x4*18+13`).
- **Farbbuchstaben** in `gesehen.json`: klein gilt nur, wo keine Messung vorliegt, GROSS gilt auch gegen die Messung, `X` verwirft die Messung, `c+` behält sie,
  rückt sie aber an den abgelesenen Ton. Dazugekommen sind `d` dunkel, `l` lila, `i` lindgrün, `h` himmelblau, `k` mint und `f` Orangerot.
- **Immer alle Fotos eines Hauses ansehen**, nicht nur das beste: Fotos sind entlang der Straße bis zu 5 m verschoben, und dann zeigt eines das Nachbarhaus.
- **Straßenecken** sind die häufigste Fehlerquelle: Dort zeigen schräge Fotos oft das Eckhaus gegenüber oder das Haus daneben. Welches Haus welches ist, klärt die
  Reihenfolge der Fronten bis zur Querstraße, nicht ein einzelnes Foto. Beim Nachprüfen der Ecken (28. Dezember 2026) hatten 33 Häuser eine falsche Farbe, oft die eines Nachbarn.
- **`exakt.json`** legt eine Farbe fest (Haus: Farbe), sie gilt vor Messung und Buchstabe. Haus 8729 und 8727 (Ecke Paul-Robeson-/Seelower Straße) sind hellblau
  gewünscht und bleiben so: In echt sind Erker und Balkone hellblau, die Wand ist weiß.
- **Fotos suchen:** Mapillary liefert je Anfrage nur einen Teil, und bei zu vielen Anfragen auf einmal fehlen Fotos ohne Fehlermeldung (siehe `meta.py`).

| Stand 28. Dezember 2026 | Straßenfronten |
|---|---|
| insgesamt | 5.176 |
| mit eigenem Bauplan nach Foto (Achsen, Geschosse, Bauteile) | 4.625 |
| davon mit Balkon, Erker, Loggia, Giebel, Gaube, Glasband oder Fenstergitter | 2.548 |
| Bauart auf einem Foto erkannt | 4.853 |
| Farbe gemessen / vom Foto abgelesen / aus der Nachbarschaft geschätzt | 3.847 / 1.174 / 147 (acht ohne eigene Farbe) |

Die 551 Fronten ohne Plan haben entweder kein brauchbares Foto, oder Foto und Hausmaße passen nicht zusammen. Sie sehen aus wie die Nachbarn, Bauteile werden dort nicht erfunden.

Grenzen: Achsen und Balkone sind mit dem Auge abgelesen, teils von halb verdeckten oder unscharfen Fotos, sie können um eine Achse danebenliegen. Hofseiten und
Seitenflügel sind nicht erfasst. Gauben sieht man von der Straße nur selten, es gibt also mehr, als im Spiel stehen.

### Geprüft, aber nicht verwendet

- **KartaView** (Fotos CC BY-SA 4.0): Lizenz passt, aus der Cloud-Umgebung nicht erreichbar.
- **YouTube-Fahrten und „Drive & Listen“**: nur zum Ansehen gedacht, aus der Cloud-Umgebung nicht erreichbar. Eine Websuche nach einzelnen Adressen brachte keine
  brauchbaren Fassadenfotos. Panoramax hat im Gebiet knapp 1.000 Fotos, Mapillary über 500.000.
- **Google Street View und Google Earth**: Die Bedingungen verbieten, daraus eigene Daten abzuleiten, auch von Hand.

- **3D-Mesh-Modell Berlin 2025** (Befliegung Juni 2025, jede Fassade mit Foto): wäre die beste Quelle für das, was noch fehlt. Das Downloadportal
  <https://www.businesslocationcenter.de/berlin3d-downloadportal/> zeigt nur einen Wartungshinweis, zuletzt geprüft am 27. Dezember 2026, die Seite ist seit dem
  19. Oktober unverändert. Vor dem Herunterladen muss man dort die Nutzungsbedingungen annehmen. Sie stehen nirgends sonst: erst lesen, ob ein Farbwert je Haus erlaubt ist.

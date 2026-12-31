# Rundgang

Macht Bilder von der ganzen Stadt, um sie mit eigenen Augen durchzusehen, und misst die Last auf dem Handy. Braucht Node mit Playwright und `three.min.js` r128 (npm `three@0.128`), Pfad über `THREE`.

    export THREE=/pfad/three.min.js
    node tour.js ../.. bilder pers                 # 1.241 Blicke die Straßen entlang, 83 Bögen, rund 5 min
    node tour.js ../.. bilder elev                 # 1.768 Ansichten der Häuserzeilen, 127 Bögen
    node tour.js ../.. bilder luft                 # 104 Schrägbilder von oben, 18 Bögen
    node tour.js ../.. bilder pers 0 99 Danziger   # nur eine Straße
    node spot.js ../.. bild.jpg 3 520 340 "p x y dx dy" "o x y halbeBreite" "q x y h zielX zielY zielH winkel"
    node hohl.js ../.. treffer.json oben 0         # sucht Löcher in Häusern: der Boden jedes Hauses leuchtet, alles Sichtbare ist ein Loch
    node leistung.js ../.. index.html              # Handy-Emulation: Dreiecke, Aufrufe, Speicher für Netze und Bilder an 40 Stellen

In den Ansichten `elev` schneidet die Kamera nach 70 m ab. Schwarze oder schräge Kanten ganz hinten sind meistens dieser Schnitt, kein Fehler: mit `spot.js` nachsehen.

Gefälle der Straßen: `../gelaende/gefaelle.py`. Ob irgendwo eine Bodenschicht durch eine andere sticht, zeigt `boden.js`: Bilder senkrecht von oben, vor und
nach einer Änderung müssen sie gleich aussehen, denn von oben sieht man keine Höhe.

    node boden.js ../.. ordner                     # 144 Bilder, rund 25 s

## Was das Handy schont

Im Sparmodus zählen Zeichenaufrufe und Bildspeicher mehr als Dreiecke. Beim Bauen neuer Sachen daran halten:

* **Gleiche Farbe, ein Netz.** `cgb('plain', …)` und `cgb('roof', …)` landen im selben Netz (nur mit Schnee nicht), Gehweg und Boden auch. Neue Farben über die Ecken, nicht über ein neues Material.
* **Gemalte Bilder halb so groß:** `Q = SPAR ? .5 : 1`, Leinwand mal `Q`, dann `g.scale(Q, Q)`. Ein Bild von 1024 × 1024 belegt 5,6 MB, halb so groß 1,4 MB. Schwarzweiß als `LuminanceFormat` nur ein Viertel davon.
* **Kleinkram** mit `NAH.on = SPAR` vor `cgb('plain', …)` und danach wieder aus: verschwindet ab 340 m und wirft im Sparmodus keinen Schatten.
* **Schatten der geparkten Autos** wirft im Sparmodus nur ihr einfacher Umriss (`shadowCars()`): ein Netz je 280-m-Quadrat statt fünf Automarken.
* **Ladennamen** liegen auf fünf Bögen, nach Gegend sortiert (`signFields()`). Ein Bogen im Rücken wird nicht gezeichnet. In den fünften passen noch 4 Namen, danach kommt ein sechster dazu (5,6 MB).

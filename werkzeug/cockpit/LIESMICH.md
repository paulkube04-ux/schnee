# Fahrersicht von innen

Kamera 1 („Fahrersicht“) zeigt Armaturenbrett, Lenkrad, Hände und Motorhaube, bei jedem der 13 Fahrzeuge anders. Alles steht in `index.html` im Block `COCK`, es gibt keine Datei dazu.

* **Eigene kleine Szene**, die nach dem fertigen Bild darüber gezeichnet wird (`COCK.draw()` am Ende von `coopRender`). Deshalb ragt nie etwas von draußen hinein. Gezeichnet wird nur in der Fahrersicht, nicht zu zweit
  am geteilten Bildschirm, nicht in der Garage und nicht auf der Titelseite.
* **Maße:** x nach vorne, y nach oben, z nach rechts, in Metern, der Kopf des Fahrers ist 0. Gebaut wird erst beim ersten Bild und nur neu, wenn sich Auto, Lack oder Rennstreifen ändern.
* **Licht:** ist beim Bauen fest in die Farben gerechnet. Beim Fahren wird nur das Ganze heller und dunkler (`M.color`): Laternen, die vorbeiziehen (`lampAt`), Blaulicht dicht dahinter, Morgendämmerung.
* **Echt sind** Tempo, Drehzahl (gleiche Formel wie der Motorsound), Gang, Uhrzeit im Diesel, Fahrpreis im Taxi und Ladedruck im Hot Hatch. Nur gemalt sind Tank, Navi und das Bild in den Spiegeln.

## Kosten

Vier Zeichenaufrufe und 1.600 bis 3.000 Dreiecke, eine Textur von 512 × 512 Pixeln, am Handy 256 × 256 (0,35 MB). Alles, was sich bewegt (Zeiger, Ziffern, Ärmel), liegt in einem Netz, das je Bild neu geschrieben wird.
Beim Erweitern daran halten: keine Lampen, keine zweite Textur, kein echter Rückspiegel (der würde die ganze Stadt ein zweites Mal zeichnen).

## Ein neues Fahrzeug

1. Zeile in `KIND`: Farben (`top` oben, `mid` Front, `low` unten, `trim` Zierleiste), `w` Lenkrad (Radius, Dicke, Speichen, Farbe), `ux` die Uhren (Name aus `UHR`).
2. Eine Funktion in `EXTRA` mit dem einen Ding, das nur dieses Fahrzeug hat (darf leer sein).
3. Die Haube kommt von selbst aus `SHAPE` und der Lackfarbe. `hoch` für hohe Autos, `tief` für flache, `buckel`, `falz`, `kotfl` für die Form.

Keine echten Marken, Logos oder Figuren auf Hauben, Lenkrädern und Bildschirmen.

## Prüfen

    export NODE_PATH=$(npm root -g)
    node werkzeug/cockpit/test-cockpit.js . three.min.js                          # auch mit online/index.html oder clans/index.html, dahinter handy
    node werkzeug/cockpit/bild.js . three.min.js bilder taxi super                # Bilder, ohne Namen alle 13, mit „handy“ im Handyformat

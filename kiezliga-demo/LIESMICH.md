# Kiezliga – Konzept-Demo

Eigenständige Demo für das neue Online-Konzept (Crews, Tour des Tages, Wochenliga).
Sie hängt nicht am Spiel: `index.html` und `online/index.html` bleiben unberührt.

- `index.html` – die Demo (eine Datei, kein Server, Mitspieler sind simuliert, Stand im localStorage)
- `stadt.js` – Straßen, Häuser und Parks, erzeugt aus `../map.json`
- `bauen.js` – erzeugt `stadt.js` neu: `node kiezliga-demo/bauen.js`

`index.html?auto=1` lässt das Auto zum Testen selbst fahren.
Kartendaten: © OpenStreetMap-Mitwirkende.

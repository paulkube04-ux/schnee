# Prüfen vor dem Pull Request

    source werkzeug/pruefen/umgebung.sh      # einmal je Sitzung: Playwright, three.js r128, Browser. Setzt NODE_PATH, THREE und THREE_JS
    bash werkzeug/pruefen/alles.sh           # alles nacheinander, 10 bis 20 Minuten, am Ende eine Zeile je Prüfung

| Geändert wurde … | mindestens |
| --- | --- |
| Text, Farbe, Knopf | `lint.sh`, `starts.js`, Bild am Rechner und im Handyformat |
| Fahren, Polizei, Aufträge, Garage | dazu `einfuehrung.js`, `rennen.js`, `zuzweit.js` |
| Häuser, Zäune, Durchfahrten, Straßen, Bahn | dazu `../robo/robo.js . fahrt`, `hindernis.js`, Bilder mit `vergleich.js` |
| alles Sichtbare | dazu `../rundgang/leistung.js` vorher und nachher |
| Start, Grafik, neue Browserfunktion | dazu `../safari/start.py` für alle drei Fassungen |
| Clankrieg | die Tests in `../clankrieg` (brauchen PostgreSQL, siehe dort) |

| Datei | Was sie tut |
| --- | --- |
| `nachziehen.py` | überträgt die Änderung aus `index.html` in `online/index.html` und baut `clans/`. Basis ist der gemeinsame Vorfahr mit `origin/main`, sonst als Argument. Danach `git diff online/index.html` überfliegen |
| `lint.sh` | Schreibfehler, und Variablen, die benutzt werden, bevor es sie gibt (daran ist das Spiel auf iPhones schon einmal nicht gestartet) |
| `starts.js` | alle drei Fassungen, Rechner und Handy: Start ohne Fehler, Nacht läuft |
| `einfuehrung.js` | die erste Nacht mit Kalle von Anfang bis Bon |
| `rennen.js` | Rennmenü: gegen den Computer, zu zweit, eigene Strecke |
| `zuzweit.js` | geteilter Bildschirm: Spieler 2 steigt ein, Werkzeug, Mate, Werkstatt |
| `hindernis.js alt neu` | steht jetzt etwas Festes auf einer Fahrbahn, was vorher nicht da war? |
| `vergleich.js alt neu blicke.json bild.jpg` | dieselben Blicke vorher und nachher nebeneinander |

`alt` und `neu` sind Ordner mit dem Spiel. Den alten Stand holt man am schnellsten so: `git worktree add /tmp/alt origin/main`.

Eine Prüfung ist langsam oder bricht ab? Erst einzeln wiederholen: Auf kleinen Rechnern stören sich mehrere Browser gegenseitig.

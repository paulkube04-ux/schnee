# Kulturbrauerei in echten Häusern

    python3 werkzeug/orte/kulti.py        # braucht shapely, gibt die Liste KUTEILE für index.html aus

In `map.json` ist die Kulturbrauerei ein einziger Umriss mit einem Dach. `kulti.py` schneidet ihn in 48 Teile, so wie die Häuser wirklich stehen. Der Umriss selbst und damit alles, woran man
anstößt, bleibt gleich, auch die drei Durchfahrten.

| Was | Quelle |
| --- | --- |
| Grenzen der Häuser | OpenStreetMap (ODbL), mit dem TrueDOP Sommer 2025 verglichen |
| Höhen der Wände und Dächer | Oberflächenmodell bDOM 2026, Geoportal Berlin (dl-de/zero-2.0), im Spiel 80 % |
| Roter oder gelber Backstein, Dachformen, Fenster, Schriftzüge | Fotos aus Wikimedia Commons, nur angeschaut, nichts davon übernommen |
| Schornsteine | OpenStreetMap: der gelbe an der Sredzkistraße, der dunkle am Maschinenhaus |

Im Spiel: `kultiNeu()` baut Wände und Dächer aus `KUTEILE`, `kuVorn()` die bekannten Fronten (Maschinenhaus, Tonnenhallen, Uhrenhaus, Flaschenbier-Abteilung, Tor an der Knaackstraße, Theater,
Remise, Ladehalle, Wasserturm, Sudhaus), `kuSchrift()` alle Schriftzüge auf einem Bild, `kuHof()` was in den Höfen steht. Mit Weihnachten an bleibt der Platz für den Markt frei.
Die Farbe der Fassaden an der Knaackstraße ist angenommen, davon gab es kein Foto. Der Turm an der Ecke Schönhauser Allee ist der alte aus `kbCorner()`.
Keine Zufallszahlen aus `RW` oder `RC`: `buildBlocks()` verbraucht für den alten Umriss dieselben wie vorher.

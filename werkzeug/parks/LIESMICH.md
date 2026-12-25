# Parks und Plätze

    python3 parks.py <anlagenbaeume.json>      # aus ../kiez/holen.sh, rund 5 s, schreibt den Schlüssel `pk` in kiez.json

Der Aufbau von `pk` steht oben in `parks.py`. Alle Lagen sind im Luftbild 2025, in den Höhenmodellen und im Gebäudebestand des Geoportals Berlin (dl-de/zero-2.0) gemessen.

* Bauwerke stehen in `index.html` im Block "parks": Wasserturm mit Weinberg, Thälmann-Denkmal, Planetarium, Märchenbrunnen, Stierbrunnen, Zions-, Gethsemane- und Bartholomäuskirche. Alles liegt in den gemeinsamen Netzen (`cgb`), kein eigenes Netz je Bauteil, und verbraucht keine Zufallszahlen aus `RW`.
* Der Wasserturmberg kommt aus `../gelaende/huegel.py`, wie die anderen Hügel.
* Märchenbrunnen und Arnswalder Platz liegen seit diesem Stand innerhalb der Grenzmauer (`VON_HAND` in `../robo/rand.py`).
* Schwache Geräte zeigen nur jeden zweiten der zusätzlichen Bäume.
* Fehlt `pk`, baut das Spiel die Parks wie vorher.

Nach Änderungen: Prüfroboter (`../robo`) und `../revierkampf/karte-online.js` laufen lassen.

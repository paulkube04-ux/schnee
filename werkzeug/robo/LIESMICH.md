# Prüfroboter

Öffnet das fertige Spiel ohne Bildschirm und fährt es ab. Nach jeder Änderung an Häusern, Zäunen, Durchfahrten, Hügeln oder am Kartenrand laufen lassen.
Braucht Node mit Playwright und `three.min.js` r128 (npm `three@0.128`).

    node robo.js ../.. flut  three.min.js            # rund 10 s: Grenze dicht, alle Straßen und Durchfahrten frei?
    node robo.js ../.. blick three.min.js            # rund 15 s: steht in einer Durchfahrt eine gemalte Wand? (läuft bei flut und fahrt mit)
    node robo.js ../.. fahrt three.min.js            # rund 1 min: ein Auto fährt auf alle Hügel, durch alle Durchfahrten, 300 zufällige Wege
    node robo.js ../.. welt  three.min.js welt.json  # Straßen, Sperren und Wände für die Grenzmauer
    python3 rand.py welt.json                        # Grenzmauer neu rechnen, danach ../kiez/kiez.py

Gut ist: `durchfahrtZu`, `blickZu`, `passagenHaengt` und `wegeHaengt` leer, `erreichbarAussen` höchstens ein paar einzelne Meter an der Mauer,
`zufallswert` 0.09782592812553048 (sonst haben sich Bäume, Autos und Aufträge verschoben).

`blick` schaut durch jede Durchfahrt von beiden Seiten. Die Wände, an denen man anstößt, und die gezeichneten Häuser entstehen getrennt; `blickZu` meldet jede
gezeichnete Wand und jeden Pfosten, wo ein Auto frei durchkommt. Auch für `online/index.html` und `clans/index.html` laufen lassen, Seite als letztes Argument:

    node robo.js ../.. blick three.min.js aus.json online/index.html

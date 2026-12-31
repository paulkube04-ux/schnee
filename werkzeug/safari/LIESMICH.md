# In Safaris Technik prüfen

Alle Browser auf dem iPhone laufen mit WebKit, auch Chrome. Die anderen Tests hier benutzen Chromium und sehen deshalb nicht, wenn nur das iPhone stolpert (so wie bei „Cannot access uninitialized variable“).
`start.py` öffnet das Spiel in WebKit, beginnt eine Nacht und stellt das Auto in 40 Straßen.

    sudo apt-get install --no-install-recommends webkit2gtk-driver xvfb libgl1-mesa-dri     # Ubuntu oder Debian, einmalig
    export THREE=/pfad/three.min.js
    python3 start.py ../.. index.html handy bild.png
    python3 start.py ../.. online/index.html handy
    python3 start.py ../.. clans/index.html handy

Je Seite rund eine Minute. Gut ist: `Start gut`, `fehler` und `shaderKaputt` leer, `glFehler` 0. Bei einem Fehler steht die Zeile dabei.

Was es nicht kann: Tempo messen (die Grafik rechnet hier der Prozessor), Ton, Speichergrenzen und alles, was am Gerät hängt. Ein echtes iPhone ersetzt es nicht.

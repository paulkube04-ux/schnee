# Schneetreiben

Browserspiel, Satire, ab 18: Nachtschicht von 22 bis 6 Uhr in einem 3D-Nachbau von Prenzlauer Berg. Man fährt offiziell Taxi und nebenbei Päckchen aus, hängt Streifen und Banden ab, tunt Autos, übernimmt Reviere.
three.js r128, kein Framework, kein Bauschritt: Was in `main` liegt, ist über GitHub Pages sofort live (<https://paulkube04-ux.github.io/schnee/>). **Alles, was Spieler sehen, ist Deutsch, auch Pull Requests und Commits.** Kommentare im Code sind Englisch.

## Was wo liegt

| Ort | Was |
| --- | --- |
| `index.html` | das ganze Offline-Spiel in einer Datei (rund 1,7 MB, ein großes Skript) |
| `online/index.html` | Online-Fassung: dasselbe Spiel plus Runden unter Freunden (Revierkampf). Eigene Kopie, wird **nachgezogen** (siehe unten) |
| `clans/index.html` | Clankrieg. **Nie von Hand ändern**, wird von `werkzeug/clankrieg/bauen.py` aus der Online-Fassung gebaut |
| `fahrtest/`, `handytest/` | gebaute Testseiten mit eigenen Speicherständen |
| `map.json` | Straßen, Läden, Bäume, Orte (OpenStreetMap/BBBike). `haeuser.json` 13.500 echte Häuser, `kiez.json` Farben, Zäune, Laternen, Ampeln, Durchfahrten, `bahn.json` Ringbahn, `strasse.json` Schilder, Hausnummern, Läden, Erdgeschosse, Pflaster |
| `music/` | Radiosender als MP3-Stücke |
| `supabase*.sql`, `supabase/` | Datenbank für Spielstände, Bestenliste, Revierkampf, Clankrieg |
| `werkzeug/*/LIESMICH.md` | **die Anleitungen**: Zu fast jedem Teil der Stadt steht dort, woher die Daten kommen, was echt und was geschätzt ist und welches Skript in welcher Reihenfolge läuft. Vor dem Anfassen lesen |

Zurechtfinden in `index.html`: `grep -n '^/\* [-=]' index.html` listet rund 200 Abschnitte mit einer Zeile Beschreibung. Wichtige Namen: `W` Welt, `PL` Auto des Spielers, `PL2` zweiter Spieler, `G` laufende Nacht, `P` Karriere-Spielstand, `GAR` Garage (`P.g`),
`CAM` Kamera, `OPT` Einstellungen, `SPAR` Handy-/Sparmodus, `CARS`/`SHAPE` Autos, `cgb(art, x, y)` gibt das gemeinsame Netz der Gegend, `coopRender()` zeichnet jedes Bild. Koordinaten in Spielmetern, x nach Osten, y nach Norden; in three.js (x, Höhe, -y).

## So läuft eine Änderung

1. `git fetch`, neuer Zweig `claude/<thema>` von `origin/main`. **Offene Pull Requests ansehen:** An diesem Repo arbeiten zwei Claude-Accounts gleichzeitig. Nicht dieselbe Stelle bauen, nicht auf fremde Zweige pushen.
2. In `index.html` ändern (bei Daten: über das Skript im Werkzeugordner, nie die JSON von Hand).
3. `python3 werkzeug/pruefen/nachziehen.py` überträgt die Änderung in `online/` und baut `clans/` neu. Beim zweiten Mal an derselben Stelle: `--neu`.
4. Prüfen, siehe unten. Bei allem, was man sieht: Bilder machen und **selbst ansehen**, vorher und nachher.
5. Ein Pull Request je Thema gegen `main`. Text auf Deutsch, kurz, für jemanden, der nicht programmiert: was neu ist, was es am Handy kostet (Tabelle vorher/nachher), was geprüft ist und **was nicht** („nicht auf einem echten Handy getestet“).
6. Direkt vor dem Mergen `main` hineinholen, `nachziehen.py` bzw. `bauen.py` noch einmal, kurz prüfen. Konflikte in `clans/` nie von Hand lösen, sondern neu bauen. Gemerged wird nur, wenn Paul es sagt.
7. Nach dem Mergen dauert es ein, zwei Minuten. Live ist es, wenn <https://paulkube04-ux.github.io/schnee/clans/version.txt?neu=1> (Zahl jedes Mal ändern) dasselbe sagt wie `clans/version.txt` in `main`.

`gh pr …` geht in Cloud-Sitzungen nicht, `gh api repos/paulkube04-ux/schnee/pulls …` schon.

## Feste Regeln

* **Keine Geheimnisse ins Repo.** Im Spiel steht nur der öffentliche Supabase-Schlüssel (`sb_publishable_…`). Der `service_role`/`sb_secret_…`-Schlüssel gehört nirgendwohin, auch nicht in einen Chat.
* **Nichts, was anderen gehört:** keine Charts-Songs, keine Fotos, Karten- oder Videobilder im Repo, keine Logos, Maskottchen oder nachgebauten Kunstwerke. Fotos nur ansehen, Maße aus offenen Daten nehmen, Quelle in LIESMICH und auf die Titelseite. Echte Ladennamen nur in eigener Schrift und nur, wenn „Erfundene Ladennamen“ aus ist.
* **Der Zufall der Welt bleibt gleich.** `RW()` und `RC()` würfeln die Stadt in fester Reihenfolge. Neues nimmt `hsh(x, y)`, sonst stehen alle Bäume, Autos und Aufträge woanders. Prüfwert im Roboter: `zufallswert` 0.09782592812553048.
* **Das Handy ist am Limit.** Zeichenaufrufe und Bildspeicher zählen mehr als Dreiecke. Jede sichtbare Änderung mit `werkzeug/rundgang/leistung.js` messen, was mehr kostet, woanders einsparen. Wie: `werkzeug/rundgang/LIESMICH.md`, Abschnitt „Was das Handy schont“.
* **Alte Spielstände müssen laden.** Neue Felder in `newProfile()` und `fixProfile()` ergänzen, nichts umbenennen.
* **Datenbank:** SQL nur ergänzend und mehrfach ausführbar. Paul führt es selbst in Supabase aus, und zwar **vor** dem Mergen. Im Pull Request ganz oben sagen, welche Datei.
* **Weggelassen auf Pauls Wunsch:** Stolpersteine, Haltestellen in der Straßenmitte, grüne Mittelstreifen, Straßennamen auf der Fahrbahn. Die Straßenmitte bleibt frei zum Fahren. Die Ziegelhäuser bleiben.

## Prüfen

    source werkzeug/pruefen/umgebung.sh          # richtet Playwright, three.js und Browser ein, auch in einer leeren Umgebung
    bash werkzeug/pruefen/alles.sh               # die ganze Reihe, 10 bis 20 Minuten
    node werkzeug/pruefen/starts.js .            # nur: starten alle drei Fassungen?
    node werkzeug/pruefen/vergleich.js <alt> <neu> blicke.json bild.jpg      # vorher und nachher nebeneinander

Was wann nötig ist, steht in `werkzeug/pruefen/LIESMICH.md`. Nach Änderungen am Start oder an der Grafik zusätzlich `werkzeug/safari` (auf iPhones läuft jeder Browser mit WebKit).
Die Testrechner haben keine Grafikkarte: Aufrufe, Dreiecke und Speicher sind verlässlich, Bilder pro Sekunde nicht.

## Fallen, in die schon jemand getappt ist

* `st.w` ist die **halbe** Straßenbreite.
* `const`/`let` benutzen, bevor es dran war: Chrome merkt es oft nicht, auf dem iPhone startet das Spiel nicht mehr. `lint.sh` findet es.
* Bodenschichten liegen nur Zentimeter übereinander (Nebenstraße .098, Pflaster .114, Hauptstraße .118). Wer eine Höhe ändert, vergleicht von oben mit `werkzeug/rundgang/boden.js`.
* Ein Haus besteht zweimal: die Wand, an der man anstößt, und die gezeichnete. Nach Änderungen an Häusern oder Durchfahrten `robo.js blick` und `fahrt`.
* Nach `strasse.py` immer `werkzeug/fotos/einbauen.py`, nach `kiez.py` immer `uebernehmen.py`, `putz.py`, `waende.py`, sonst fehlen die Farben oder Erdgeschosse.
* Im Sparmodus steht das Bild hinter Fenstern still. Was sich dort bewegen soll, muss das wissen (`still` in `frame()`).
* Ein Test, der nur Zahlen prüft, sieht nicht, dass etwas in der Luft hängt. Bilder ansehen.

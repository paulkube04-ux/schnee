#!/bin/bash
# alles.sh [Repo-Ordner]     die ganze Reihe vor einem Pull Request, 10 bis 20 Minuten. Ausgaben in /tmp/pruefen, am Ende eine Zeile je Prüfung
H="$(cd "$(dirname "$0")" && pwd)"; R="$(cd "${1:-$H/../..}" && pwd)"; source "$H/umgebung.sh"; O=/tmp/pruefen; rm -rf $O; mkdir -p $O; cd "$R"
lauf() { local n=$1; shift; timeout 1200 "$@" > $O/$n.txt 2>&1; local c=$?; if [ $c = 0 ] && ! grep -q -E "^FEHLER|PAGEERR" $O/$n.txt; then echo "gut      $n"; else echo "FEHLER   $n  (Einzelheiten: $O/$n.txt)"; fi; }
lauf lint bash "$H/lint.sh" index.html online/index.html clans/index.html
lauf starts node "$H/starts.js" .
lauf roboter bash -c "node werkzeug/robo/robo.js . fahrt $THREE $O/robo.json; node -e 'const r = JSON.parse(require(\"fs\").readFileSync(\"$O/robo.json\")); const l = [\"durchfahrtZu\", \"blickZu\", \"passagenHaengt\", \"wegeHaengt\"].filter(k => (r[k] || []).length); console.log(l.length || r.zufallswert !== 0.09782592812553048 ? \"FEHLER: \" + l + \" Zufallswert \" + r.zufallswert : \"ok\")'"
lauf einfuehrung node "$H/einfuehrung.js" .
lauf rennen node "$H/rennen.js" .
lauf zuzweit node "$H/zuzweit.js" .
lauf cockpit node werkzeug/cockpit/test-cockpit.js . $THREE
lauf trennung node werkzeug/revierkampf/test-trennung.js "$R"
lauf proberunde node werkzeug/revierkampf/test-proberunde.js "$R" $O/probe online/index.html
lauf karte node werkzeug/revierkampf/karte-online.js "$R" ecken $THREE
lauf handylast node werkzeug/rundgang/leistung.js "$R" index.html; grep -h -o '"dreieckeMittel.*' $O/handylast.txt

"""Baut fahrtest/index.html: das Offline-Spiel aus dem angegebenen Stand mit zwei Knöpfen für Probefahrten (Auto, Sterne).
   python3 bauen.py <index.html> <Ziel>
   Eigene Speichernamen (fahrtest-…) und kein Online-Konto: echte Spielstände bleiben unberührt."""
import datetime, os, re, sys, zoneinfo
STAND = datetime.datetime.now(zoneinfo.ZoneInfo('Europe/Berlin')).strftime('%d.%m. %H:%M')      # steht auf dem Startknopf
s = open(sys.argv[1], encoding='utf8').read()
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, b)
s, n = re.subn(r"'schneetreiben-", "'fahrtest-", s); assert n > 15 and 'schneetreiben-' not in s, n
s, n = re.subn(r"const CLOUD = \{ url: '[^']*', key: '[^']*' \};", "const CLOUD = { url: '', key: '' };", s); assert n == 1
r("fetch(n ? 'map.json?neu=' + Date.now() : 'map.json'", "fetch(n ? '../map.json?neu=' + Date.now() : '../map.json'")
r("fetch('haeuser.json')", "fetch('../haeuser.json')"); r("fetch('kiez.json')", "fetch('../kiez.json')"); s = s.replace("fetch('bahn.json')", "fetch('../bahn.json')").replace("fetch('strasse.json')", "fetch('../strasse.json')")
r("{ length: n }, (_, i) => 'music/' +", "{ length: n }, (_, i) => '../music/' +"); r("const f = 'music/' + S.id", "const f = '../music/' + S.id")
s = s.replace("replace('music/', '')", "replace('../music/', '../')")
r('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-512.png"><link rel="icon" href="icon-192.png">', '<meta name="robots" content="noindex"><link rel="apple-touch-icon" href="../icon-512.png"><link rel="icon" href="../icon-192.png">')
r('<title>Schneetreiben V3.3</title>', '<title>Schneetreiben Fahrtest</title>')
j = s.rindex('</body>')
s = s[:j] + """<div id="ft" style="position:fixed;z-index:99999;left:50%;transform:translateX(-50%);bottom:max(4px,env(safe-area-inset-bottom));display:flex;gap:6px"></div>
<script>
/* Probefahrt: startet mit dem voll getunten Supersportler; Auto und Sterne wechseln per Knopf */
(() => {
  const STAND = '@STAND@';      // hat das Handy noch eine alte Fassung gespeichert, holt sich die Seite einmal die neue
  fetch('stand.txt?' + Date.now(), { cache: 'no-store' }).then(q => q.ok ? q.text() : STAND).then(t => { t = t.trim(); const v = 'v=' + encodeURIComponent(t); if (t !== STAND && !location.search.includes(v)) location.replace('?' + v); }).catch(() => { });
  const box = document.getElementById('ft'), AUTOS = ['super', 'muscle', 'hatch', 'taxi'], STERNE = [0, 1, 3, 5]; let a = 0, st = 0;
  const knopf = f => { const b = document.createElement('button'); b.type = 'button'; b.style.cssText = 'font:600 13px/1.2 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.75);border:1px solid rgba(255,255,255,.5);border-radius:14px;padding:9px 13px;white-space:nowrap'; b.onclick = e => { e.stopPropagation(); f(); zeig(); }; box.append(b); return b; };
  const auto = () => { const k = AUTOS[a]; GAR.cur = k; GAR.lv[k] = Object.assign({}, GAR.lv[k], { motor: 3, fahrwerk: 3, panzer: 3 }); applyCar(); };
  const los = knopf(() => { startShift(true); ADM.open = false; renderAdmin(); a = st = 0; auto(); mate(); });
  const mate = () => { G.mate = 1; };      // zum Ausprobieren: Platz im Becherhalter, damit Pfandflaschen welche geben
  const wagen = knopf(() => { a = (a + 1) % AUTOS.length; auto(); }), sterne = knopf(() => { st = (st + 1) % STERNE.length; adminAct('heat' + STERNE[st]); });
  const zeig = () => { const da = window.READY === 1, f = da && G.mode === 'play' && G.admin; los.textContent = 'Probefahrt starten (Stand ' + STAND + ')'; los.style.display = da && G.mode === 'title' ? '' : 'none'; wagen.style.display = sterne.style.display = f ? '' : 'none'; if (f) { wagen.textContent = 'Auto: ' + CARS[GAR.cur].n; sterne.textContent = 'Sterne: ' + G.heat; } };
  zeig(); setInterval(zeig, 300);
})();
</script>
""" + s[j:]
open(sys.argv[2], 'w', encoding='utf8').write(s.replace('@STAND@', STAND))
open(os.path.join(os.path.dirname(sys.argv[2]) or '.', 'stand.txt'), 'w').write(STAND + '\n')

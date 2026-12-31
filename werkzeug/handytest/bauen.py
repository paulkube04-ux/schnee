"""Baut den Handytest: das Offline-Spiel zweimal, neu (handytest/index.html) und so wie es live ist (handytest/alt.html),
   mit einem Knopf unten, der zwischen beiden wechselt und zeigt, wie viele Bilder pro Sekunde gerade laufen.
   python3 bauen.py <neue index.html> <index.html von main> <Zielordner>
   Eigene Speichernamen (handytest-…) und kein Online-Konto: echte Spielstände bleiben unberührt. Beide Fassungen teilen sich den Test-Spielstand."""
import re, sys
def bau(quelle, neu):
    s = open(quelle, encoding='utf8').read()
    def r(a, b):
        nonlocal s
        assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, b)
    s, n = re.subn(r"'schneetreiben-", "'handytest-", s); assert n > 15 and 'schneetreiben-' not in s, n
    s, n = re.subn(r"const CLOUD = \{ url: '[^']*', key: '[^']*' \};", "const CLOUD = { url: '', key: '' };", s); assert n == 1
    r("fetch(n ? 'map.json?neu=' + Date.now() : 'map.json'", "fetch(n ? '../map.json?neu=' + Date.now() : '../map.json'")
    r("fetch('haeuser.json')", "fetch('../haeuser.json')"); r("fetch('kiez.json')", "fetch('../kiez.json')"); s = s.replace("fetch('bahn.json')", "fetch('../bahn.json')").replace("fetch('strasse.json')", "fetch('../strasse.json')")
    r("{ length: n }, (_, i) => 'music/' +", "{ length: n }, (_, i) => '../music/' +"); r("const f = 'music/' + S.id", "const f = '../music/' + S.id")
    s = s.replace("replace('music/', '')", "replace('../music/', '../')")
    r('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-512.png"><link rel="icon" href="icon-192.png">', '<meta name="robots" content="noindex"><link rel="apple-touch-icon" href="../icon-512.png"><link rel="icon" href="../icon-192.png">')
    r('<title>Schneetreiben V3.3</title>', '<title>Schneetreiben Handytest</title>')
    if neu: assert 'const SHARP = ' in s and 'const AA = ' in s
    j = s.rindex('</body>')
    s = s[:j] + """<button id="vgl" type="button" style="position:fixed;z-index:99999;left:50%;transform:translateX(-50%);bottom:max(4px,env(safe-area-inset-bottom));font:600 12px/1.2 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.5);border-radius:14px;padding:7px 12px;white-space:nowrap"></button>
<script>
(() => {
  const NEU = __NEU__, b = document.getElementById('vgl'), draw = coopRender, last = []; let n = 0, t = performance.now();
  coopRender = function () { n++; return draw.apply(this, arguments); };
  b.onclick = e => { e.stopPropagation(); b.textContent = 'Lädt …'; try { saveGame(); } catch (x) { } setTimeout(() => location.replace(NEU ? 'alt.html' : './'), 200); };
  const show = () => {
    const d = performance.now(), q = Math.round(n * 1000 / (d - t)); n = 0; t = d; let r = '', low = '';
    try { if (G.mode === 'play') { last.push(q); if (last.length > 20) last.shift(); } else last.length = 0; if (last.length > 4) low = ' (tiefster ' + Math.min(...last) + ')'; } catch (x) { }
    try { if (NEU) r = ' · ' + (AA.fb ? 'Kanten glatt' : 'Kanten roh') + ' · Dichte ' + renderer.getPixelRatio().toFixed(2).replace('.', ','); } catch (x) { }
    b.textContent = (NEU ? 'NEU' : 'ALT') + ' · ' + q + ' Bilder/s' + low + r + ' · wechseln';
  };
  show(); setInterval(show, 1000);
})();
</script>
""".replace('__NEU__', 'true' if neu else 'false') + s[j:]
    return s
neu, alt, ziel = sys.argv[1:4]
open(ziel + '/index.html', 'w', encoding='utf8').write(bau(neu, True))
open(ziel + '/alt.html', 'w', encoding='utf8').write(bau(alt, False))

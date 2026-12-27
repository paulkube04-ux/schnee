"""Baut handytest/index.html: das Offline-Spiel mit einem Knopf, der zwischen alter und neuer Schärfe wechselt.
   python3 bauen.py <index.html mit SHARP> <Ziel>
   Eigene Speichernamen (handytest-…) und kein Online-Konto: echte Spielstände bleiben unberührt."""
import re, sys
s = open(sys.argv[1], encoding='utf8').read()
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:70]); s = s.replace(a, b)
s, n = re.subn(r"'schneetreiben-", "'handytest-", s); assert n > 15 and 'schneetreiben-' not in s, n
s, n = re.subn(r"const CLOUD = \{ url: '[^']*', key: '[^']*' \};", "const CLOUD = { url: '', key: '' };", s); assert n == 1
r("fetch(n ? 'map.json?neu=' + Date.now() : 'map.json'", "fetch(n ? '../map.json?neu=' + Date.now() : '../map.json'")
r("fetch('haeuser.json')", "fetch('../haeuser.json')"); r("fetch('kiez.json')", "fetch('../kiez.json')")
r("{ length: n }, (_, i) => 'music/' +", "{ length: n }, (_, i) => '../music/' +"); r("const f = 'music/' + S.id", "const f = '../music/' + S.id")
s = s.replace("replace('music/', '')", "replace('../music/', '../')")
r('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-512.png"><link rel="icon" href="icon-192.png">', '<meta name="robots" content="noindex"><link rel="apple-touch-icon" href="../icon-512.png"><link rel="icon" href="../icon-192.png">')
r('<title>Schneetreiben V3.3</title>', '<title>Schneetreiben Handytest</title>')
r("S.on = SPAR && PHONE;", "S.on = SPAR && PHONE && !window.__ALT;")
i = s.index('<script src="https://cdnjs')
s = s[:i] + "<script>try { window.__ALT = localStorage.getItem('handytest-vergleich') === 'alt'; } catch (e) { }</script>\n" + s[i:]
j = s.rindex('</body>')
s = s[:j] + """<button id="vgl" type="button" style="position:fixed;z-index:99999;left:50%;transform:translateX(-50%);bottom:max(4px,env(safe-area-inset-bottom));font:600 12px/1.2 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.5);border-radius:14px;padding:7px 12px;white-space:nowrap"></button>
<script>
(() => {
  const b = document.getElementById('vgl'), draw = coopRender; let n = 0, t = performance.now();
  coopRender = function () { n++; return draw.apply(this, arguments); };
  b.onclick = e => { e.stopPropagation(); try { localStorage.setItem('handytest-vergleich', window.__ALT ? 'neu' : 'alt'); } catch (x) { } b.textContent = 'Lädt neu …'; try { saveGame(); } catch (x) { } setTimeout(() => location.reload(), 200); };
  const show = () => { const d = performance.now(), q = Math.round(n * 1000 / (d - t)); n = 0; t = d; let r = ''; try { r = ' · Schärfe ' + renderer.getPixelRatio().toFixed(2).replace('.', ','); } catch (x) { } b.textContent = (window.__ALT ? 'ALT' : 'NEU') + ' · ' + q + ' Bilder/s' + r + ' · wechseln'; };
  show(); setInterval(show, 1000);
})();
</script>
""" + s[j:]
open(sys.argv[2], 'w', encoding='utf8').write(s)

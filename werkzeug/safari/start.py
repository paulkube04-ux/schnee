"""Startet das Spiel in WebKit, der Technik hinter Safari, und fährt 40 Straßen ab. Findet Fehler, die Chrome nicht zeigt.

    export THREE=/pfad/three.min.js                     # r128, npm three@0.128
    python3 start.py ../.. index.html handy bild.png    # wie ein iPhone im Sparmodus
    python3 start.py ../.. online/index.html            # wie Safari am Mac

Rückgabewert 0: gestartet, keine Fehler. Einrichten: siehe LIESMICH.md"""
import base64, http.server, json, os, re, subprocess, sys, threading, time, urllib.error, urllib.request

ROOT, SEITE = os.path.abspath(sys.argv[1]), sys.argv[2]
HANDY = 'handy' in sys.argv[3:]
BILD = next((a for a in sys.argv[3:] if a.endswith('.png')), None)
THREE = open(os.environ.get('THREE', 'three.min.js'), 'rb').read()
BROWSER = os.environ.get('MINIBROWSER', '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser')

# kommt vor alles andere in die Seite: Fehler sammeln, Einstellungen setzen, am "Handy" nur ein Finger statt Maus
OPT = json.dumps({'v': 3, 'mob': 1, 'spar': HANDY, 'fake': False, 'xmas': False, 'xq': True})
FEHLER = """window.FEHLER = [];
addEventListener('error', e => FEHLER.push(e.message + ' @ Zeile ' + e.lineno + ':' + e.colno + ' ' + String(e.error && e.error.stack || '').slice(0, 400)));
addEventListener('unhandledrejection', e => FEHLER.push('Promise: ' + String(e.reason && (e.reason.stack || e.reason)).slice(0, 400)));
if (!localStorage.getItem('wk')) { localStorage.setItem('wk', 1); for (const k of ['schneetreiben-opt', 'schnee-online-opt']) localStorage.setItem(k, '%s'); }
""" % OPT
IPHONE = """const mm = matchMedia.bind(window), nix = () => { };
window.matchMedia = q => /pointer/.test(q) ? { matches: /coarse/.test(q), media: q, addEventListener: nix, removeEventListener: nix, addListener: nix, removeListener: nix } : mm(q);
Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
"""
NACHT = """if ($('xask')) $('xask').hidden = true; P.tut = 2; P.night = 8; P.depotSeen = true; P.seen = Object.assign({ kalle: 1 }, P.seen || {});
P.g.owned.taxi = true; P.g.cur = 'taxi'; startShift(false); return G.mode;"""
RUNDE = """const pts = [];
for (const s of W.streets) { const g = s.segs[Math.floor(s.segs.length / 2)]; if (g && !g.out) pts.push([(g.ax + g.bx) / 2, (g.ay + g.by) / 2, Math.atan2(g.dy, g.dx)]); }
const orte = pts.filter((_, i) => i % Math.ceil(pts.length / 40) === 0); let auf = 0;
for (const [x, y, w] of orte) {
  PL.x = x; PL.y = y; PL.a = w; PL.vf = 12; PL.vx = Math.cos(w) * 12; PL.vy = Math.sin(w) * 12; G.heat = G.dmg = 0;
  if (G.mode !== 'play') { G.mode = 'play'; for (const id of ['info', 'dialog', 'talk']) $(id).hidden = true; }
  for (let i = 0; i < 12; i++) simulate(1 / 30);
  coopRender(); auf = Math.max(auf, renderer.info.render.calls);
}
const kaputt = renderer.info.programs.filter(p => p.diagnostics && !p.diagnostics.runnable).map(p => p.name + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 300));
return { orte: orte.length, meisteAufrufe: auf, sparmodus: SPAR, webgl2: renderer.capabilities.isWebGL2, glFehler: renderer.getContext().getError(), shaderKaputt: kaputt, fehler: FEHLER.slice(0, 8) };"""


class Seite(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path.split('?')[0]
        if p == '/three.min.js': b, t = THREE, 'application/javascript'
        elif p.endswith('.html'):
            h = open(ROOT + p, encoding='utf-8').read()
            h = h.replace('<head>', '<head><script>' + FEHLER + (IPHONE if HANDY else '') + '</script>', 1)
            h = re.sub(r'<script[^>]*src="https://cdnjs\.cloudflare\.com/[^"]*three\.min\.js"[^>]*>', '<script src="/three.min.js">', h)
            b, t = h.encode(), 'text/html; charset=utf-8'
        else: return super().do_GET()
        self.send_response(200); self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)


n = os.getpid() % 400; srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Seite); threading.Thread(target=srv.serve_forever, daemon=True).start()
env = {k: v for k, v in os.environ.items() if not k.lower().endswith('_proxy')}; env.update(DISPLAY=':%d' % (100 + n), LIBGL_ALWAYS_SOFTWARE='1', GDK_BACKEND='x11')
schirm = subprocess.Popen(['Xvfb', env['DISPLAY'], '-screen', '0', '1280x800x24'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
fahrer = subprocess.Popen(['WebKitWebDriver', '--port=%d' % (9600 + n)], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
netz = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def ruf(art, pfad, daten=None):
    q = urllib.request.Request('http://127.0.0.1:%d%s' % (9600 + n, pfad), method=art, data=None if daten is None else json.dumps(daten).encode(), headers={'Content-Type': 'application/json'})
    try: return json.loads(netz.open(q, timeout=400).read())['value']
    except urllib.error.HTTPError as e: raise SystemExit('WebKit: ' + e.read().decode()[:800])


gut = False
try:
    s = ruf('POST', '/session', {'capabilities': {'alwaysMatch': {'webkitgtk:browserOptions': {'binary': BROWSER, 'args': ['--automation']}}}}); S = '/session/' + s['sessionId']
    js = lambda code: ruf('POST', S + '/execute/sync', {'script': code, 'args': []})
    ruf('POST', S + '/timeouts', {'script': 390000, 'pageLoad': 200000}); ruf('POST', S + '/window/rect', {'width': 900, 'height': 480} if HANDY else {'width': 1280, 'height': 800}); t0 = time.time()
    ruf('POST', S + '/url', {'url': 'http://127.0.0.1:%d/%s' % (srv.server_port, SEITE)})
    while True:
        z = js('return [window.READY || 0, window.FEHLER || [], (document.getElementById("start-why") || {}).textContent || ""]')
        if z[0] or time.time() - t0 > 180: break
        time.sleep(1)
    print('WebKit', s['capabilities'].get('browserVersion'), '| Start', 'gut' if z[0] == 1 else 'GESCHEITERT', 'nach %.0f s' % (time.time() - t0), *z[1], z[2])
    if z[0] == 1:
        js(NACHT); time.sleep(3)
        if BILD: open(BILD, 'wb').write(base64.b64decode(ruf('GET', S + '/screenshot')))
        e = js(RUNDE); gut = not (e['fehler'] or e['shaderKaputt'] or e['glFehler']); print(json.dumps(e, ensure_ascii=False, indent=1))
    ruf('DELETE', S)
finally:
    fahrer.terminate(); schirm.terminate(); srv.shutdown()
sys.exit(0 if gut else 1)

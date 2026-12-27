"""Entzerrte Fotos aller Straßenfronten (Mapillary, CC BY-SA 4.0) und ein Farbwert je Foto. Grundlage für schmuck.json und die Fronten, die farben.py nicht messen konnte.
Lockerer als farben.py: verdeckt ist eine Front nur, wenn in echt (ALKIS) ein Haus davorsteht, nicht wenn im Spiel eins davorsteht, und es genügt, wenn die halbe Front zu sehen ist.
Aufruf: python3 fronten.py META.json ORDNER [nummern.json]   (Fotos bleiben im Ordner, sie gehören nicht ins Repo)
Ergebnis: ORDNER/<Haus>_<n>.jpg (von links nach rechts, wie man davorsteht) und ORDNER/fronten.json {Haus: [[Foto, Fahrt, Farbe, Anteil Wand, Schärfe, n], …]}"""
import sys, os, json, math, time, io, contextlib, urllib.request, concurrent.futures as cf
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); META, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
src = open(HERE + '/putz.py').read(); PZ = {'__file__': HERE + '/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(src[:src.index('# ---- 1. Licht')], PZ)          # dieselben Fronten wie in putz.py
src = open(HERE + '/farben.py').read(); FB = {'__file__': HERE + '/farben.py', '__name__': 'fronten'}; arg = sys.argv; sys.argv = ['farben.py', META, '']
exec(src[:src.index('# ---- street fronts')], FB); sys.argv = arg                                    # Kameras und Kameramodell
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree
from shapely import make_valid
H, FR, meta, CP, ctree, to_ll, project = PZ['H'], PZ['FR'], FB['meta'], FB['CP'], FB['ctree'], FB['to_ll'], FB['project']
ap = []
for ft in json.load(open('/tmp/geo2/alkis.json'))['features']:
    if ft['properties'].get('bezeich') != 'AX_Gebaeude' or ft['properties'].get('bezofl'): continue
    g = ft['geometry']
    for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]): ap.append(make_valid(Polygon((np.array(poly[0])[:, :2] - FB['c0']) @ FB['Ri'].T + FB['off'])))
atree = STRtree(ap)
def echt(i):
    """die Front dort, wo sie wirklich steht: links und rechts vom Betrachter aus, Richtung nach außen, eigenes Gebäude"""
    m, o, _, (a, b), l = FR[i]; sh = 0; own = set(); pt = Point(m - o * .8)
    for j in atree.query(pt):
        if not ap[j].contains(pt): continue
        own.add(int(j)); q = ap[j].intersection(LineString([m - o * .8, m + o * 12])); ls = [g for g in getattr(q, 'geoms', [q]) if g.geom_type == 'LineString']
        if ls: sh = max(sh, min(ls, key=lambda g: g.distance(pt)).length - .8)
    a, b = a + o * max(0, sh), b + o * max(0, sh); r = np.array([-o[1], o[0]])                          # von vorn gesehen nach rechts
    return (a, b, o, own) if (b - a) @ r > 0 else (b, a, o, own)
def hoehe(i): return max(5, H[i][3] / 10 / .8)
def punkte(a, b, us, zs): return np.array([a + (b - a) * u for z in zs for u in us]), np.array([z for z in zs for u in us], float)
def pixel(r, P2, Z, iw, ih):
    lw = to_ll(P2); lc = np.array(r['computed_geometry']['coordinates']); cl = math.cos(math.radians(lc[1]))
    uv, ok = project(r, np.c_[(lw[:, 0] - lc[0]) * 111320 * cl, (lw[:, 1] - lc[1]) * 111132, Z - 2.0]); s = max(iw, ih); px = uv[:, 0] * s + iw / 2; py = uv[:, 1] * s + ih / 2
    if r['camera_type'] in ('spherical', 'equirectangular'): px = px % iw
    return px, py, ok & (px > 2) & (px < iw - 3) & (py > 2) & (py < ih - 3)
def frei(cam, p, own):
    s = LineString([cam, p]); return not any(int(j) not in own and ap[j].intersection(s).length > .5 for j in atree.query(s))
def waehle(i, n=5):
    a, b, o, own = echt(i); m = (a + b) / 2; E = hoehe(i); P2, Z = punkte(a, b, np.linspace(.03, .97, 9), np.linspace(1.5, E, 6)); out = []
    for j in ctree.query_ball_point(m, 60):
        v = CP[j] - m; d = np.linalg.norm(v); al = v @ o
        if al < 4 or al / d < .35: continue
        r = meta[j]; mo = time.gmtime(r['captured_at'] / 1000).tm_mon; w = 1 if mo in (12, 1, 2, 3) else .85 if mo in (4, 11) else .5
        out.append(((.2 + al / d) * w * (1 - abs(d - 19) / 80) * (1.15 if r['captured_at'] > 1.6e12 else 1) * (.75 if r['camera_type'] in ('spherical', 'equirectangular') else 1), j))
    out.sort(reverse=True); erg = []; seq = set()
    for s, j in out[:500]:
        r = meta[j]; w, h = r.get('width') or 4, r.get('height') or 3; k = 1024 / max(w, h); ok = pixel(r, P2, Z, w * k, h * k)[2].mean()
        if ok < .5 or r['sequence'] in seq: continue
        fr = np.mean([frei(CP[j], a + (b - a) * u + o * .6, own) for u in (.1, .3, .5, .7, .9)])
        if fr < .5: continue
        erg.append((s * ok ** 3 * fr ** 2, j)); seq.add(r['sequence'])
        if len(erg) >= n * 3: break
    return [j for s, j in sorted(erg, reverse=True)[:n]]
def lade(r):
    k = 'thumb_2048_url'
    for t in range(3):
        try:
            u = json.load(urllib.request.urlopen('https://graph.mapillary.com/%s?fields=%s' % (r['id'], k), timeout=40))[k]
            return cv2.imdecode(np.frombuffer(urllib.request.urlopen(u, timeout=60).read(), np.uint8), 1)
        except Exception: time.sleep(1 + 2 * t)
def farbe(im, ok, hz, rd):
    """Wandfarbe oberhalb des Erdgeschosses: ohne Laub, Himmel, Fenster; davon die hellere Hälfte, dort ist Putz"""
    H0 = im.shape[0]; z = im[int(H0 * hz[0]):int(H0 * hz[1]), int(im.shape[1] * rd):int(im.shape[1] * (1 - rd))]; k0 = ok[int(H0 * hz[0]):int(H0 * hz[1]), int(im.shape[1] * rd):int(im.shape[1] * (1 - rd))]
    c = cv2.blur(z, (3, 3))[::3, ::3][k0[::3, ::3]].astype(float)[:, ::-1]
    if len(c) < 60: return None, 0
    r, g, b = c.T; l = .3 * r + .59 * g + .11 * b; q = ~(((g > r + 4) & (g > b + 14)) | ((b > r + 18) & (b >= g) & (l > 110)) | (l > 246) | (l < 30)); c = c[q]; l = l[q]
    if len(c) < 40: return None, 0
    lo, hi = np.quantile(l, [.5, .92]); return [round(float(x), 1) for x in np.median(c[(l >= lo) & (l <= hi)], 0)], round(float(q.mean() * k0.mean()), 2)
PM, RAND = 14, 5                                                                                        # Bildpunkte je Meter, Meter Nachbarhaus links und rechts (die Lage der Fotos ist bis zu 4 m ungenau)
def front(i):
    a, b, o, own = echt(i); l = np.linalg.norm(b - a); E = hoehe(i); top = E + 3; m = RAND / l; w = int(min(60, l + 2 * RAND) * PM); h = int(top * PM); erg = []
    us, zs = np.linspace(-m, 1 + m, 40), np.linspace(top, 0, 30); P2, Z = punkte(a, b, us, zs)
    for n, j in enumerate(waehle(i)):
        r = meta[j]; im = lade(r)
        if im is None: continue
        ih, iw = im.shape[:2]; px, py, ok = pixel(r, P2, Z, iw, ih); gx = px.reshape(30, 40).astype(np.float32); gy = py.reshape(30, 40).astype(np.float32)
        if r['camera_type'] in ('spherical', 'equirectangular') and np.ptp(gx) > iw / 2: gx = np.where(gx < iw / 2, gx + iw, gx).astype(np.float32); im = np.hstack([im, im])
        mx, my = cv2.resize(gx, (w, h)), cv2.resize(gy, (w, h)); q = cv2.remap(im, mx, my, cv2.INTER_LINEAR); k = cv2.resize(ok.reshape(30, 40).astype(np.uint8), (w, h)) > 0; q[~k] = 255
        c, s = farbe(q, k, (3.4 / top, max(.45, 1 - 3.8 / top) if E > 9 else 1 - 1.2 / top), (RAND + l * .15) / (l + 2 * RAND)); cv2.imwrite('%s/%d_%d.jpg' % (OUT, i, n), q, [1, 82]); sf = float(cv2.Laplacian(cv2.cvtColor(q[:int(h * .8), int(w * .2):int(w * .8)], cv2.COLOR_BGR2GRAY), cv2.CV_32F)[k[:int(h * .8), int(w * .2):int(w * .8)]].std()) if k.any() else 0; erg.append([r['id'], r['sequence'], c, s, round(sf, 1), n])
    return i, erg
if __name__ == '__main__':
    todo = list(FR) if len(arg) < 4 else [i for i in json.load(open(arg[3])) if i in FR]; F = OUT + '/fronten.json'; res = json.load(open(F)) if os.path.exists(F) else {}; todo = [i for i in todo if str(i) not in res]; t0 = time.time(); print('Fronten', len(todo), flush=True)
    with cf.ThreadPoolExecutor(20) as ex:
        for k, (i, e) in enumerate(ex.map(front, todo)):
            res[str(i)] = e
            if k % 100 == 0: print(k, sum(1 for v in res.values() if v), round(time.time() - t0), flush=True); json.dump(res, open(F, 'w'))
    json.dump(res, open(F, 'w')); print('fertig', len(res), 'mit Foto', sum(1 for v in res.values() if v))

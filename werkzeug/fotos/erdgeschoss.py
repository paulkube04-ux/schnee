"""Entzerrte Erdgeschosse aus Mapillary-Fotos (CC BY-SA 4.0), nur zum Anschauen: die unteren 5 m jeder Straßenfront, so scharf wie das Original hergibt.
Aufruf: python3 erdgeschoss.py META.json ORDNER [nummern.json] [Fotos je Front, Standard 9]      (REPO=… für einen anderen Stand der Karte)
Ergebnis: ORDNER/<Haus>_<n>.jpg, neueste zuerst, je Foto eine andere Fahrt, von links nach rechts wie man davorsteht, unten ein Maßband in Metern
(0 = linke Hausecke, grün = Haustür aus kiez.json, blau = Laden aus map.json), ORDNER/<Haus>_bogen.jpg mit bis zu 9 Bildern und ORDNER/erdgeschoss.json
{Haus: [[Foto, Fahrt, Datum, Abstand m, n], …]}. Die Fotos gehören nicht ins Repo."""
import sys, os, json, math, time, io, contextlib, urllib.request, concurrent.futures as cf
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.environ.get('REPO', os.path.join(HERE, '..', '..')); FA = REPO + '/werkzeug/farben'
META, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); N9 = int(sys.argv[4]) if len(sys.argv) > 4 else 9; ARG = sys.argv
FO = {'__file__': FA + '/fronten.py', '__name__': 'eg'}; sys.argv = ['fronten.py', META, OUT]
with contextlib.redirect_stdout(io.StringIO()): exec(open(FA + '/fronten.py').read(), FO)
sys.argv = ARG
FR, meta, CP, ctree, echt, punkte, pixel, frei = (FO[k] for k in ('FR', 'meta', 'CP', 'ctree', 'echt', 'punkte', 'pixel', 'frei'))
KD = json.load(open(REPO + '/kiez.json')); MP = json.load(open(REPO + '/map.json')); T = KD['tuer']; RG = FO['PZ']['H']
def ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v, float).reshape(-1, 2) / 10
TU = {}
for i in range(0, len(T), 4): TU.setdefault(T[i], []).append(T[i + 1:i + 4])
JAHR = {2026: 1, 2025: .93, 2024: .8, 2023: .65, 2022: .55, 2021: .45, 2020: .4}      # neueste zuerst; nah dran zählt mit, weil dann keine parkenden Autos im Bild stehen
RAND, UNTEN, OBEN = 4, -.9, 6.3                                         # Meter Nachbarhaus je Seite (Lage der Fotos ist einige Meter ungenau), Meter unter und über dem Gehweg
def waehle(i, n):
    a, b, o, own = echt(i); m = (a + b) / 2; P2, Z = punkte(a, b, np.linspace(0, 1, 9), np.linspace(.3, 4.2, 4)); out = []
    for j in ctree.query_ball_point(m, 34):
        v = CP[j] - m; d = np.linalg.norm(v); al = v @ o
        if al < 3.5 or al / d < .5: continue
        r = meta[j]; y = time.gmtime(r['captured_at'] / 1000).tm_year; out.append((JAHR.get(y, .25) * (.25 + al / d) * (1 - abs(d - 10) / 32), j))
    out.sort(reverse=True); erg = []; seq = set()
    for s, j in out[:700]:
        r = meta[j]
        if r['sequence'] in seq: continue
        w, h = r.get('width') or 4, r.get('height') or 3; ok = pixel(r, P2, Z, w, h)[2].mean()
        if ok < .6: continue
        fr = np.mean([frei(CP[j], a + (b - a) * u + o * .6, own) for u in (.1, .5, .9)])
        if fr < .6: continue
        erg.append((s * ok ** 3 * fr, j)); seq.add(r['sequence'])
        if len(erg) >= n * 3: break
    return [j for s, j in sorted(erg, reverse=True)[:n]]
def lade(r):
    for t in range(3):
        try:
            u = json.load(urllib.request.urlopen('https://graph.mapillary.com/%s?fields=thumb_original_url' % r['id'], timeout=40))['thumb_original_url']
            return cv2.imdecode(np.frombuffer(urllib.request.urlopen(u, timeout=60).read(), np.uint8), 1)
        except Exception: time.sleep(1 + 2 * t)
def marken(i, a, b):
    """Türen und Läden der Karte als Meter ab der linken Hausecke"""
    d = (b - a) / np.linalg.norm(b - a); rg = ring(RG[i][7][0]); m = []
    for k, ab, st in TU.get(i, []):
        p, q = rg[k], rg[(k + 1) % len(rg)]; m.append(((p + (q - p) / np.linalg.norm(q - p) * ab / 10 - a) @ d, 'T', (0, 170, 0)))
    for s in MP['shops']:
        v = np.array(s[1:3]) / 10 - a
        if -1 < v @ d < np.linalg.norm(b - a) + 1 and abs(v @ np.array([-d[1], d[0]])) < 9: m.append((v @ d, s[5].encode('ascii', 'replace').decode(), (200, 60, 0)))
    return m
def front(i):
    a, b, o, own = echt(i); l = np.linalg.norm(b - a); br = min(l, 60) + 2 * RAND; PM = min(80, 1900 / br); w, h = int(br * PM), int((OBEN - UNTEN) * PM); m = RAND / l; erg = []; bl = []
    e = m if l <= 60 else m; us = np.linspace(-m, (min(l, 60) + RAND) / l, 60); zs = np.linspace(OBEN, UNTEN, 16); P2, Z = punkte(a, b, us, zs); mk = marken(i, a, b)
    for j in waehle(i, N9):
        r = meta[j]; im = lade(r)
        if im is None: continue
        ih, iw = im.shape[:2]; px, py, ok = pixel(r, P2, Z, iw, ih); gx = px.reshape(16, 60).astype(np.float32); gy = py.reshape(16, 60).astype(np.float32)
        if r['camera_type'] in ('spherical', 'equirectangular') and np.ptp(gx) > iw / 2: gx = np.where(gx < iw / 2, gx + iw, gx).astype(np.float32); im = np.hstack([im, im])
        q = cv2.remap(im, cv2.resize(gx, (w, h)), cv2.resize(gy, (w, h)), cv2.INTER_CUBIC); q[cv2.resize(ok.reshape(16, 60).astype(np.uint8), (w, h)) == 0] = 255
        s = np.full((44, w, 3), 255, np.uint8); n = len(erg); dt = time.strftime('%Y-%m', time.gmtime(r['captured_at'] / 1000)); ab = float(np.linalg.norm(CP[j] - (a + b) / 2))
        for t in range(-RAND, int(min(l, 60)) + RAND + 1): x = int((t + RAND) * PM); cv2.line(s, (x, 0), (x, 12 if t % 5 == 0 else 6), (0, 0, 0), 2 if t % 5 == 0 else 1); t % 5 == 0 and cv2.putText(s, str(t), (x + 3, 14), 0, .42, (0, 0, 0), 1)
        for t in (0, l): x = int((t + RAND) * PM); cv2.line(s, (x, 0), (x, 44), (0, 0, 255), 3)
        for c, (t, nm, fb) in enumerate(mk): x = int((t + RAND) * PM); cv2.line(s, (x, 0), (x, 20), fb, 3); cv2.putText(s, nm, (max(0, x - 5), 28 + 12 * (c % 2)), 0, .4, fb, 1)
        cv2.putText(q, '%d #%d %s %.0fm' % (i, n, dt, ab), (6, 18), 0, .6, (0, 0, 0), 4); cv2.putText(q, '%d #%d %s %.0fm' % (i, n, dt, ab), (6, 18), 0, .6, (0, 255, 255), 1)
        q = np.vstack([q, s]); cv2.imwrite('%s/%d_%d.jpg' % (OUT, i, n), q, [1, 90]); bl.append(q); erg.append([r['id'], r['sequence'], dt, round(ab, 1), n])
    if bl:
        W = 940; z = [cv2.resize(q, (W, int(q.shape[0] * W / q.shape[1])), interpolation=cv2.INTER_AREA) for q in bl]; sp = 2 if br > 16 else 3
        if sp == 3: z = [cv2.resize(q, (630, int(q.shape[0] * 630 / q.shape[1])), interpolation=cv2.INTER_AREA) for q in bl]
        while len(z) % sp: z.append(np.full_like(z[0], 255))
        cv2.imwrite('%s/%d_bogen.jpg' % (OUT, i), np.vstack([np.hstack(z[k:k + sp]) for k in range(0, len(z), sp)]), [1, 88])
    return i, erg
if __name__ == '__main__':
    cv2.setNumThreads(1); F = OUT + '/erdgeschoss.json'; res = json.load(open(F)) if os.path.exists(F) else {}
    todo = [i for i in (json.load(open(ARG[3])) if len(ARG) > 3 else FR) if i in FR and str(i) not in res]; t0 = time.time(); print('Fronten', len(todo), flush=True)
    with cf.ThreadPoolExecutor(12) as ex:
        for k, (i, e) in enumerate(ex.map(front, todo)):
            res[str(i)] = e
            if k % 20 == 0: print(k, round(time.time() - t0), flush=True); json.dump(res, open(F, 'w'))
    json.dump(res, open(F, 'w')); print('fertig', len(res), 'mit 3 Fotos', sum(len(v) > 2 for v in res.values()), round(time.time() - t0))

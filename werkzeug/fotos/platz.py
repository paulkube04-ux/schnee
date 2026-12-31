"""Entzerrte Ansicht einer beliebigen senkrechten Fläche aus Mapillary-Fotos, für Tore, Plätze, Kioske und Denkmäler ohne eigene Hausfront. Nur zum Anschauen.
Aufruf: python3 platz.py META.json BILD.jpg AX AY BX BY [Höhe 7] [Fotos 6] [von-Abstand 4] [bis-Abstand 45]
A ist das linke, B das rechte Ende, wie man davorsteht (Spielkoordinaten). META.json schreibt werkzeug/farben/meta.py. Unten ein Maßband in Metern ab A."""
import sys, os
import numpy as np, cv2, time, concurrent.futures as cf
A = sys.argv; sys.argv = ['x', A[1], '/tmp/platz']; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'erdgeschoss.py')).read().split("if __name__")[0])
a, b = np.array([float(A[3]), float(A[4])]), np.array([float(A[5]), float(A[6])]); W = lambda i, d: float(A[i]) if len(A) > i else d
H, n, d0, d1 = W(7, 7), int(W(8, 6)), W(9, 4), W(10, 45); l = np.linalg.norm(b - a); t = (b - a) / l; o = np.array([t[1], -t[0]]); m = (a + b) / 2          # nach vorn: rechts von A nach B
P2, Z = punkte(a, b, np.linspace(0, 1, 60), np.linspace(H, -.9, 16)); c = []
for j in ctree.query_ball_point(m, d1):
    v = CP[j] - m; al = v @ o; d = np.linalg.norm(v)
    if al < d0 or al / d < .5: continue
    r = meta[j]; ok = pixel(r, P2, Z, r.get('width') or 4, r.get('height') or 3)[2].mean()
    if ok > .55: c.append((time.gmtime(r['captured_at'] / 1000).tm_year * .12 + ok + al / d - d / 60, j))
c.sort(reverse=True); seq = set(); J = []
for s, j in c:
    if meta[j]['sequence'] not in seq: seq.add(meta[j]['sequence']); J.append(j)
J = J[:n]; PM = 900 / l; w, h = 900, int((H + .9) * PM); B = []
with cf.ThreadPoolExecutor(6) as ex: I = list(ex.map(lambda j: lade(meta[j]), J))
for j, im in zip(J, I):
    if im is None: continue
    r = meta[j]; ih, iw = im.shape[:2]; px, py, ok = pixel(r, P2, Z, iw, ih); gx = px.reshape(16, 60).astype(np.float32); gy = py.reshape(16, 60).astype(np.float32)
    if r['camera_type'] in ('spherical', 'equirectangular') and np.ptp(gx) > iw / 2: gx = np.where(gx < iw / 2, gx + iw, gx).astype(np.float32); im = np.hstack([im, im])
    q = cv2.remap(im, cv2.resize(gx, (w, h)), cv2.resize(gy, (w, h)), cv2.INTER_AREA); s = np.full((24, w, 3), 255, np.uint8)
    for k in range(0, int(l) + 1): cv2.line(s, (int(k * PM), 0), (int(k * PM), 12 if k % 5 == 0 else 5), 0, 1); k % 5 == 0 and cv2.putText(s, str(k), (int(k * PM) + 3, 20), 0, .45, 0, 1)
    cv2.putText(q, '%s %s %.0fm' % (r['id'], time.strftime('%Y-%m', time.gmtime(r['captured_at'] / 1000)), np.linalg.norm(CP[j] - m)), (6, 18), 0, .55, (0, 0, 255), 2); B.append(np.vstack([q, s]))
while len(B) % 2: B.append(np.full_like(B[0], 255))
cv2.imwrite(A[2], np.vstack([np.hstack(B[k:k + 2]) for k in range(0, len(B), 2)]), [1, 88]); print(len(c), 'möglich,', len(J), 'gezeigt')

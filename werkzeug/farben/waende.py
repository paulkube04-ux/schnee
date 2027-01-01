"""Sucht die kahlen Seitenwände (Brandwände an Baulücken) und verteilt darauf die Wandbilder: `brand` und `bild` in kiez.json.
Aufruf: python3 waende.py   (nach putz.py; braucht nur numpy), danach immer ../fotos/wandbilder.py: echte Wandbilder, und Wände mit Fenstern bleiben frei. Die Bilder selbst malt das Spiel (wandPic in index.html)."""
import json, math, os, collections
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
H = json.load(open(REPO + '/haeuser.json')); K = json.load(open(REPO + '/kiez.json')); M = json.load(open(REPO + '/map.json')); AL, ST = K['alter'], K['stil']
def hsh(x, y): v = math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - math.floor(v)
def ring(a):
    o = []
    for i, v in enumerate(a): o.append(v if i < 2 else o[i - 2] + v)
    return np.array(o, float).reshape(-1, 2) / 10
nd = np.array(M['nodes'], float).reshape(-1, 2) / 10; SW = [s[2] for s in M['st']]
SG = np.array([(*nd[a], *nd[b], i) for i, s in enumerate(M['st']) if s[1] < 4 for a, b in zip(s[5], s[5][1:])])
def near(p):
    ax, ay, bx, by, si = SG.T; dx, dy = bx - ax, by - ay; t = np.clip(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); d = np.hypot(p[0] - ax - dx * t, p[1] - ay - dy * t); i = int(d.argmin()); return d[i], int(si[i])
def kanten(h):                                         # alle Wände: Nummer (wie im Spiel gezählt), Anfang, Ende, Länge, Richtung nach außen, Höhe des Nachbarn (Brandwand) oder None
    e = 0; P = {h[8][i]: h[8][i + 2] / 10 for i in range(0, len(h[8]), 3)}
    for ri, q in enumerate(h[7]):
        r = ring(q); n = len(r); ar = (r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]).sum()
        for k in range(n):
            a, b = r[k], r[(k + 1) % n]; l = math.hypot(*(b - a))
            if l > .25: yield e, a, b, l, np.array([b[1] - a[1], a[0] - b[0]]) / l * (1 if (ar > 0) == (ri == 0) else -1), P.get(e)
            e += 1
W = [(hi, *x) for hi, h in enumerate(H) for x in kanten(h)]; A = np.array([[*x[2], *x[3]] for x in W]); D = A[:, 2:] - A[:, :2]
def frei(p, o):                                        # wie weit man von der Wand aus freie Sicht hat
    q = o[0] * D[:, 1] - o[1] * D[:, 0]; q[np.abs(q) < 1e-9] = 1e-9; w = A[:, :2] - p; t = (w[:, 0] * D[:, 1] - w[:, 1] * D[:, 0]) / q; u = (w[:, 0] * o[1] - w[:, 1] * o[0]) / q; k = (t > .05) & (u >= 0) & (u <= 1); return t[k].min() if k.any() else 200.
# ---- wie gut man eine Wand von der Fahrbahn aus sieht: Straßenpunkte alle 6 m, von denen aus kein Haus davorsteht; hinter Bäumen zählt es kaum
RP = np.array([(ax + (bx - ax) * t, ay + (by - ay) * t) for ax, ay, bx, by, i in SG for t in np.arange(0, 1, 6 / max(6, math.hypot(bx - ax, by - ay)))])
TR = np.vstack([np.array(M['osm']['tree'], float).reshape(-1, 3)[:, :2] / 10, np.array(K['tn'], float).reshape(-1, 3)[:, :2] / 10]); MA = (A[:, :2] + A[:, 2:]) / 2
VI = np.array(M['via'], float).reshape(-1, 2) / 10; VI = np.hstack([VI[:-1], VI[1:]])                # das Viadukt der U2 verdeckt die andere Straßenseite
def kreuzt(p, q, B):                                   # welche Strecken p-q[i] von einer der Wände B geschnitten werden
    d = q - p; e = B[:, 2:] - B[:, :2]; z = d[:, None, 0] * e[None, :, 1] - d[:, None, 1] * e[None, :, 0]; z[np.abs(z) < 1e-9] = 1e-9; w = B[None, :, :2] - p
    t = (w[..., 0] * e[None, :, 1] - w[..., 1] * e[None, :, 0]) / z; u = (w[..., 0] * d[:, None, 1] - w[..., 1] * d[:, None, 0]) / z; return ((t > .01) & (t < .99) & (u >= 0) & (u <= 1)).any(1)
def sicht(m, o):
    p = m + o * .4; v = RP - p; d = np.hypot(*v.T); c = v @ o / (d + 1e-9); k = (d > 9) & (d < 75) & (c > .35)
    if not k.any(): return 0, m
    Q = RP[k]; B = np.vstack([A[np.hypot(*(MA - m).T) < 95], VI]); f = ~kreuzt(p, Q, B); T = TR[np.hypot(*(TR - m).T) < 60]; g = np.zeros(len(Q))
    for j in np.nonzero(f)[0]:
        w = Q[j] - p; l = np.hypot(*w); t = (T - p) @ w / l; q = np.abs((T - p) @ np.array([-w[1], w[0]]) / l); baum = ((t > 1) & (t < l - 5) & (q < 3)).any(); g[j] = c[k][j] / (1 + d[k][j] / 45) * (.12 if baum else 1)
    return g.sum(), Q[int(g.argmax())]
tuer = {(K['tuer'][i], K['tuer'][i + 1]) for i in range(0, len(K['tuer']), 4)}; durch = {(d[0], d[2][i]) for d in K['durch'] for i in range(0, len(d[2]), 3)}
byh = collections.defaultdict(list)
for x in W: byh[x[0]].append(x)
x0, y0, x1, y1 = M['play']; brand = []; C = []         # C: Wände, die ein Bild tragen können: Wert, Haus, Wand, Mitte, Breite, Höhe, Richtung
for hi, L in byh.items():
    h = H[hi]; E = h[3] / 10
    if h[1] > 1 or E < 9.5 or ST[hi] not in '0123': continue
    F = []
    for _, e, a, b, l, o, p in L:
        if p is None and l >= 6:
            d, si = near((a + b) / 2 + o * 4)
            if d < SW[si] + 9: F.append((e, a, b, o))
    if not F: continue
    for _, e, a, b, l, o, p in L:
        m = (a + b) / 2; inn = x0 + 15 < m[0] < x1 - 15 and y0 + 15 < m[1] < y1 - 15
        if p is not None:                             # Brandwand über einem niedrigeren Nachbarn
            if inn and E - p > 7.5 and 9 < l < 26:
                d, si = near(m)
                if d < SW[si] + 24 and frei(m, o) > 10: C.append([0, hi, e, m, l, E - p, o])
            continue
        if not 7 <= l <= 21 or any(e == f[0] for f in F) or (hi, e) in tuer or (hi, e) in durch: continue
        if not any(abs(o @ f[3]) < .35 and min(math.hypot(*(u - v)) for u in (a, b) for v in (f[1], f[2])) < 2.5 for f in F): continue      # sie muss an der Straßenfront anfangen und quer dazu stehen
        t = frei(m, o)
        if t < 7: continue
        if E > 11 and l > 8.5 and t > 11 and inn: C.append([0, hi, e, m, l, E, o])
        if hsh(m[0] * .7, m[1] * .3) < .78: brand.append((hi, e))
for c in C: v, q = sicht(c[3], c[6]); c[0] = v * min(c[4], c[5], 11.5) / 11.5; c.append(q)
C = [c for c in C if c[0] > 1.2]; C.sort(key=lambda c: -c[0]); print('kahle Seitenwände', len(brand), 'davon für Bilder geeignet', len(C))
# ---- Kieznamen dort, wo der Kiez ist; Bilder und alte Reklame auf den Rest, gleiche Motive weit auseinander
KIEZ = [((0, -560), 330, 4), ((40, 330), 330, 5), ((1080, -950), 400, 5), ((500, -720), 300, 4), ((-820, 830), 380, 5), ((-600, 1260), 340, 4), ((190, 1010), 340, 5), ((-690, -430), 330, 4), ((-1010, -640), 300, 3), ((-600, -970), 290, 3), ((-900, 300), 430, 3), ((720, 160), 380, 3), ((-900, 1480), 380, 3), ((-950, -1400), 420, 3), ((-1320, 60), 380, 3), ((1180, 1230), 420, 3)]
bild = []; pos = []
def nimm(c, k): bild.append((c[1], c[2], k)); pos.append((c[3], k, c[6], c[7], c[0]))
ECHT = {6, 8, 10, 12, 13, 14, 20, 23, 25, 29, 31}          # diese Felder im Bilderbogen gehören den echten Wandbildern (werkzeug/fotos/wandbilder.json)
for k, (z, R, n) in enumerate(KIEZ):
    if k in ECHT: continue
    for c in [c for c in C if math.hypot(*(c[3] - z)) < R]:
        if n and all(math.hypot(*(c[3] - p)) > (110 if q == k else 45) for p, q, *_ in pos): nimm(c, k); n -= 1
FREI = [k for k in range(16, 32) if k not in ECHT]
for c in C:
    if len(bild) >= 100: break
    if any(math.hypot(*(c[3] - p)) < 85 for p, *_ in pos): continue
    w = [min([math.hypot(*(c[3] - p)) for p, q, *_ in pos if q == k] or [9e3]) + hsh(k, c[1]) * 40 for k in FREI]; nimm(c, FREI[int(np.argmax(w))])
brand = sorted(set(brand) | {(h, e) for h, e, _ in bild})
K['brand'] = [v for b in brand for v in b]; K['bild'] = [v for b in bild for v in b]
json.dump(K, open(REPO + '/kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('Bilder', len(bild), collections.Counter(b[2] for b in bild), 'kleinster Abstand', round(min(math.hypot(*(p[0] - q[0])) for i, p in enumerate(pos) for q in pos[:i])))
json.dump([[int(b[0]), int(b[1]), b[2], [round(float(v), 1) for v in p[0]], [round(float(v), 2) for v in p[2]], [round(float(v), 1) for v in p[3]], round(float(p[4]), 1)] for b, p in zip(bild, pos)], open('/tmp/bilder.json', 'w'))

"""Schließt schmale Spalten zwischen zwei Häusern (unter 1,7 m), durch die man von der Straße in die Häuser hinein oder hindurch sah: `fugen` in kiez.json.
Eintrag: [Haus mit der Farbe, Höhe dm, Umriss (dm, ab dem 3. Wert als Differenz), [offene Seiten ax, ay, bx, by, … dm]]. Durchfahrten bleiben frei.
Aufruf: python3 fugen.py   (nach heilen.py)"""
from heilen import *
H = json.load(open(REPO + 'haeuser.json')); K = json.load(open(REPO + 'kiez.json')); W = .85
P = [poly(h[7]) for h in H]; hoch = [i for i, h in enumerate(H) if h[3] > 45 and h[1] < 4]; T = STRtree([P[i] for i in hoch])
weg = unary_union([Polygon([(r[k] / 10, r[k + 1] / 10) for k in range(0, len(r), 2)]).buffer(1.5) for d in K['durch'] for r in d[4] if len(r) > 5] + [LineString([(d[5][0] / 10, d[5][1] / 10), (d[5][2] / 10, d[5][3] / 10)]).buffer(3.4) for d in K['durch']])
out = []; seen = set()
# Kachelweise schließen: aufblasen und wieder schrumpfen füllt genau die Spalten, die schmaler als 2 W sind
U = unary_union([P[i].buffer(.01) for i in hoch]); S = unary_union([P[i].buffer(W, join_style=2, mitre_limit=2) for i in hoch]).buffer(-W, join_style=2, mitre_limit=2).difference(U.buffer(.03, join_style=2))
for g in polys(S):
    g = g.buffer(-.03).buffer(.08, join_style=2)
    for q in polys(g):
        if q.area < .12 or q.intersects(weg): continue
        nb = [hoch[j] for j in T.query(q.buffer(.3)) if P[hoch[j]].distance(q) < .2]
        if len(nb) < 2: continue
        # breite Restflächen (Ecken eines Hofs) sind keine Spalten
        if q.area / max(q.length / 2, .1) > 1.3: continue
        N = unary_union([P[j].buffer(.16) for j in nb]); o = q.exterior.difference(N); L = []
        for s in ([o] if o.geom_type == 'LineString' else getattr(o, 'geoms', [])):
            if s.length > .1: c = s.simplify(.1).coords; L += [v for a, b in zip(c, c[1:]) for v in (round(a[0] * 10), round(a[1] * 10), round(b[0] * 10), round(b[1] * 10))]
        if not L: continue
        nb.sort(key=lambda j: H[j][3]); r = raster(q); r = max(polys(r), key=lambda p: p.area, default=None)
        if r is None: continue
        out.append([nb[0], H[nb[0]][3], ints(list(orient(r, 1.).exterior.coords)[:-1]), L])
K['fugen'] = out; json.dump(K, open(REPO + 'kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('Spalten', len(out), 'offene Seiten', sum(len(o[3]) // 4 for o in out), 'Breite', np.percentile([math.dist(o[3][:2], o[3][2:4]) / 10 for o in out], [10, 50, 90, 99]).round(2))

"""Häuser, die in echt über einem Weg stehen: Beim Freischneiden der Straßen blieb dort eine Lücke in der Häuserzeile, obwohl es nur eine Durchfahrt gibt.
Aufruf: python3 ueberbau.py      ändert haeuser.json, kiez.json und die Listen in ../kiez und ../farben. Zweimal laufen lassen schadet nicht.

Gaudystraße 15 bis 18, Ecke Sonnenburger Straße (Fotos vom Dezember 2026): ein Riegel, 91 m lang und 11,5 m tief, sechs Geschosse. Die Sonnenburger Straße endet an seiner
Rückseite, eine Durchfahrt führt weiter zur Gaudystraße. Die drei Hausteile behalten ihre Nummern: 13255 der Westen, 13510 die Mitte mit der Durchfahrt, 13256 der Osten."""
import json, os
import numpy as np
from shapely.geometry import Polygon, LineString, Point
from shapely import make_valid
from bauen import bauen
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'; HALF = 2.6
lies = lambda p: json.load(open(ROOT + p)); schreib = lambda p, d: json.dump(d, open(ROOT + p, 'w'), ensure_ascii=False, separators=(',', ':'))
H, K = lies('haeuser.json'), lies('kiez.json'); vorher = json.dumps(H[13256])
ring = lambda v: [tuple(p) for p in np.array(v, float).reshape(-1, 2).cumsum(0) / 10]
O, e, n = np.array([-790.8, 589.5]), np.array([.9636, .2673]), np.array([-.2673, .9636]); P = lambda s, o: tuple(O + e * s + n * o)          # s an der Gaudystraße entlang nach Osten, o in die Tiefe
S, T = 14.4, 11.53                                      # so lang ist der Westteil, so tief der Riegel
ost = ring(H[13256][7][0])
teile = {13255: [(-790.8, 589.5), P(S, 0), P(S, T), (-793.9, 600.6), (-793.0, 597.4), (-792.8, 597.1), (-792.2, 594.6)],
         13510: [P(S, 0), (-746.1, 601.9), (-744.7, 607.5), (-744.0, 614.5), P(S, T)], 13256: ost}
for i in (13255, 13510): H[i][3:5] = H[13256][3:5]; H[i][6] = H[13256][6]          # Traufe, First und Dachfarbe wie der Ostteil: es ist ein Haus
old = [make_valid(Polygon(ring(h[7][0]), [ring(r) for r in h[7][1:]])) for h in H]
H = bauen(H, old, [dict(poly=Polygon(p), aog=6, fest=i) for i, p in teile.items()])
assert ring(H[13256][7][0]) == ost, 'Kanten des Ostteils haben sich verschoben'
# das Dach über der schrägen Naht zwischen Mitte und Ostteil: beide Hälften enden genau auf ihr, sonst bliebe ein Schlitz. Schräge je 4 m tief, dazwischen flach
def ganz(r): v = [int(round(c * 10)) for q in r for c in q]; return [v[k] if k < 2 else v[k] - v[k - 2] for k in range(len(v))]
naht = [(-746.1, 601.9), (-744.7, 607.5), (-744.0, 614.5)]; so = lambda q: (float((np.array(q) - O) @ e), float((np.array(q) - O) @ n)); ns = [so(q) for q in naht]; bei = lambda o: P(np.interp(o, [q[1] for q in ns], [q[0] for q in ns]), o)
V, HI = bei(4.), bei(7.5); ende = so((-703.2, 613.8))[0]
H[13510][9] = [[ganz([V, naht[1], HI, P(S, 7.5), P(S, 4)])]]; H[13510][10] = [[ganz([P(S, 0), naht[0], V, P(S, 4)])], [ganz([P(S, 7.5), HI, naht[2], P(S, T)])]]
H[13256][9] = [[ganz([naht[1], V, P(ende, 4), P(ende, 7.5), HI])]]; H[13256][10] = [[ganz([naht[0], (-703.2, 613.8), P(ende, 4), V])], [ganz([HI, P(ende, 7.5), (-706.3, 625.0), naht[2]])]]
# die Durchfahrt: auf dem Weg der Karte, gerade durch das Haus
a, b = np.array([-753., 586.]), np.array([-758., 609.]); d = (b - a) / np.hypot(*(b - a)); m = LineString([a - d * 30, b + d * 30]).intersection(Polygon(teile[13510])); a, b = np.array(m.coords[0]), np.array(m.coords[-1])
if a[1] > b[1]: a, b = b, a
a, b = a - d * .2, b + d * .2; q = np.array([-d[1], d[0]]); kor = LineString([a, b]).buffer(HALF, cap_style=2); rg = ring(H[13510][7][0]); haus = Polygon(rg); kanten, seiten = [], []
for k in range(len(rg)):
    l = LineString([rg[k], rg[(k + 1) % len(rg)]]); x = l.intersection(kor)
    if x.length > .05: t = sorted(l.project(Point(c)) / l.length for c in x.coords); kanten += [k, round(t[0] * 1000), round(t[-1] * 1000)]
for sg in (1, -1): x = LineString([a + q * sg * HALF, b + q * sg * HALF]).intersection(haus); seiten += [round(v * 10) for c in (x.coords[0], x.coords[-1]) for v in c]
satz = [13510, 43, kanten, seiten, [[round(v * 10) for c in list(kor.intersection(haus).exterior.coords)[:-1] for v in c]], [round(v * 10) for v in (*a, *b)]]
D = [r for r in lies('werkzeug/kiez/durch.json') if r[0] != 13510] + [satz]; K['durch'] = D
# an der Rückwand, wo die Sonnenburger Straße endet: Gehweg über dem Straßenende, davor zwei Hecken wie auf dem Foto
dm = lambda *p: [round(v * 10) for q in p for v in q]
K['steig'] = [[*dm(P(25, T), P(49.5, T)), 36]]
hecken = [[2, dm(P(25.5, T + 1.4), P(31.2, T + 1.4))], [2, dm(P(42, T + 1.4), P(48.8, T + 1.4))]]
alt = [json.dumps(h) for h in hecken]; Z = [z for z in lies('werkzeug/kiez/zaun.json') if json.dumps(z) not in alt] + hecken; K['zaun'] = Z
# Farbe und Fassade nach den Fotos: heller Putz, weiße Balkone mit fester Brüstung, über der Durchfahrt ein Fenster
vorn = lambda i, p: next(k for k, c in enumerate(ring(H[i][7][0])) if np.hypot(c[0] - p[0], c[1] - p[1]) < .15)
plan = {13255: (vorn(13255, P(0, 0)), '5x6 S3-4.15'), 13510: (vorn(13510, P(S, 0)), '11x6 S2-36-79-A.15'), 13256: (vorn(13256, (-746.1, 601.9)), '15x6 S3-47-8B-C.15')}
B = K['bau']; B = [v for k in range(0, len(B), 4) if B[k] not in plan for v in B[k:k + 4]]
for i in sorted(plan): B += [i, plan[i][0], 0, plan[i][1]]
K['bau'] = [v for r in sorted(zip(*[iter(B)] * 4), key=lambda r: r[0]) for v in r]
s = K['schmuck']; art = dict(zip(s[0::2], s[1::2])); [art.__setitem__(i, 2) for i in plan]; K['schmuck'] = [v for i in sorted(art) for v in (i, art[i])]          # 2: Balkone in der Mitte
K['farbe'][13510] = K['farbe'][13255] = K['farbe'][13256]; al = list(K['alter']); al[13510] = al[13256]; K['alter'] = ''.join(al)
bj, sj = lies('werkzeug/farben/bau.json'), lies('werkzeug/farben/schmuck.json'); [bj.__setitem__(str(i), p[1]) for i, p in plan.items()]; [sj.__setitem__(str(i), '5m') for i in plan]
print('Ostteil unverändert bis auf Brandwand und Dach:', json.loads(vorher)[7] == H[13256][7], '| Durchfahrt', satz)
schreib('haeuser.json', H); schreib('kiez.json', K); schreib('werkzeug/kiez/durch.json', D); schreib('werkzeug/kiez/zaun.json', Z); schreib('werkzeug/farben/bau.json', bj); schreib('werkzeug/farben/schmuck.json', sj)

#!/usr/bin/env python3
"""Kartenrand: eine geschlossene Mauer rund ums Spielgebiet.
   python3 rand.py welt.json      welt.json kommt aus "node robo.js <Spielordner> welt" (Straßen, Sperren, Wände des gebauten Spiels)
Innen liegt alles, was offene Straßen umschließen oder berühren. Die Linie läuft 5 m hinter der vorderen Hauskante, zu sehen ist die Mauer also nur dort,
wo zwischen den Häusern Luft ist. An gesperrten Straßen liegt sie genau auf der Sperre. Danach prüft eine Flutung, dass niemand mehr hinaus kommt."""
import json, sys, os
import numpy as np
from shapely.geometry import LineString, MultiLineString, Polygon, Point, box
from shapely import make_valid
from shapely.ops import unary_union, polygonize, linemerge
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../..'
W = json.load(open(sys.argv[1])); P = W['play']
seg = [s for s in W['segs'] if s[6] < 4 and (s[0], s[1]) != (s[2], s[3])]; offen = [s for s in seg if not s[7]]; zu = [s for s in seg if s[7]]
L = lambda s: LineString([(s[0], s[1]), (s[2], s[3])])
TIEF = 5
fahr = unary_union([L(s).buffer(s[4] + s[5]) for s in offen])
# gehört dazu, obwohl keine offene Straße außen herum führt: Märchenbrunnen, Arnswalder Platz, Volkspark Friedrichshain, Ringbahn-Einschnitt am Gleimviertel, Weg am nördlichen Mauerpark
VON_HAND = [Polygon(p) for p in ([(524, -1383), (610, -1345), (650, -1355), (655, -1468), (640, -1460), (600, -1437), (560, -1414)], [(1280, -700), (1338, -742), (1345, -760), (1345, -830), (1290, -905), (1210, -850)], [(610, -1345), (655, -1468), (1325, -1468), (1338, -1215), (1278, -1200), (1072, -1245), (738, -1315)], [(-870, 880), (-300, 880), (-300, 1015), (-860, 1015)], [(-1225, 660), (-1165, 660), (-1165, 850), (-1225, 770)])]
blau = unary_union([L(s).buffer(s[4] + s[5] + TIEF, cap_style=1) for s in offen]); nblau = unary_union([L(s) for s in offen]); rot = unary_union([L(s).buffer(s[4] + s[5] + TIEF, cap_style=2) for s in zu])
# Flächen, die ganz oder zum größten Teil von offenen Straßen umschlossen sind
netz = unary_union([L(s) for s in seg]); fl = []; nb = nblau.buffer(.1)
for f in polygonize(netz):
    u = f.exterior; a = u.intersection(nb).length / u.length
    if a > .62: fl.append(f)
R = unary_union([unary_union(fl).difference(rot), blau, *VON_HAND])
R = R.intersection(box(P['x0'] + 2, P['y0'] + 2, P['x1'] - 2, P['y1'] - 2))
tore = []
for g in W['gates']:                                              # an der Sperre: davor innen, dahinter außen
    d = np.array([g['dx'], g['dy']]); n = np.array([-d[1], d[0]]); c = np.array([g['x'], g['y']]); lo, hi = g['lo'], g['hi']
    q = lambda a, b, u, v: Polygon([c + n * a + d * u, c + n * b + d * u, c + n * b + d * v, c + n * a + d * v])
    R = R.union(q(lo, hi, -8, 0)); R = R.difference(q(lo - TIEF, hi + TIEF, 0, 45).difference(fahr))
    tore.append(LineString([c + n * lo, c + n * hi]))
print('Teile', [(round(g.area), [round(v) for v in g.bounds]) for g in getattr(R, 'geoms', [R])])
R = R.buffer(.5).buffer(-.5); R = max(getattr(R, 'geoms', [R]), key=lambda g: g.area); R = Polygon(R.exterior).simplify(.4)
# feste Häuser (ohne ihre Durchfahrten)
ring = lambda v: np.array(v, float).reshape(-1, 2).cumsum(0) / 10; roh = lambda v: np.array(v, float).reshape(-1, 2) / 10
H = json.load(open(ROOT + '/haeuser.json')); M = json.load(open(ROOT + '/map.json')); durch = json.load(open(ROOT + '/werkzeug/kiez/durch.json'))
hs = [make_valid(Polygon(ring(h[7][0]), [ring(r) for r in h[7][1:]])) for h in H] + [make_valid(Polygon(roh(b['w'][0]))) for b in M['blocks'] if b['t'] == 2]
rd = R.exterior; near = [h for h in hs if h.distance(rd) < 12]; fest = unary_union(near).difference(unary_union([LineString([(q[5][0] / 10, q[5][1] / 10), (q[5][2] / 10, q[5][3] / 10)]).buffer(2.7, cap_style=2) for q in durch]))
frei = rd.difference(fest).difference(unary_union([t.buffer(.6, cap_style=2) for t in tore])); frei = linemerge(frei) if frei.geom_type == 'MultiLineString' else frei
out = []
for l in getattr(frei, 'geoms', [frei]):
    if l.length < .3: continue
    c = [np.array(p) for p in l.simplify(.5).coords]                # ein Stück ins Haus hinein, damit an der Ecke keine Ritze bleibt
    for i, j in ((0, 1), (-1, -2)): v = c[i] - c[j]; c[i] = c[i] + v / max(np.hypot(*v), .01) * .8
    out.append([round(v * 10) for p in c for v in p])
json.dump({'mauer': out, 'innen': [round(v * 10) for p in list(R.simplify(1.5).exterior.coords)[:-1] for v in p]}, open(HERE + '/rand.json', 'w'), separators=(',', ':'))
print('Mauerstücke', len(out), 'Meter', round(frei.length), 'Umfang', round(rd.length), 'Ecken innen', len(R.simplify(1.5).exterior.coords))
if '-bild' in sys.argv:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.collections import LineCollection
    f = plt.figure(figsize=(16, 16)); a = f.add_axes([0, 0, 1, 1]); E = np.array(W['ex']).reshape(-1, 2, 2); a.add_collection(LineCollection(E, colors='#aaa', lw=.4)); a.add_collection(LineCollection([list(L(s).coords) for s in offen], colors='#88f', lw=1)); a.add_collection(LineCollection([list(L(s).coords) for s in zu], colors='#f99', lw=1))
    a.plot(*rd.xy, color='#0a0', lw=1)
    for o in out: a.plot(o[::2] and [v / 10 for v in o[::2]], [v / 10 for v in o[1::2]], 'r', lw=2.5)
    for t in tore: a.plot(*t.xy, 'm', lw=3)
    a.set_aspect('equal'); a.set_xlim(-1480, 1480); a.set_ylim(-1590, 1580); f.savefig('/tmp/work/rand.png', dpi=95)

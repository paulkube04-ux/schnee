#!/usr/bin/env python3
"""Echte Hügel in Parks und auf Friedhöfen aus dem Berliner Höhenmodell DGM1 (Geoportal Berlin, dl-de/zero-2.0).
   python3 huegel.py <Ordner mit den entpackten dgm1_33_*.xyz>       schreibt huegel.json, kiez.py übernimmt es als "huegel"
   Kacheln: https://gdi.berlin.de/data/dgm1/atom/DGM1_{390,392,394}_{5820,5822}.zip
Das Straßennetz bleibt im Spiel flach. Gespeichert wird deshalb nur, wie weit der Boden über der Höhe der Straßen ringsum liegt.
Mauerpark, Stadion und Wasserturm sind im Spiel von Hand gebaut und bleiben außen vor.
Datensatz: [x0, y0, Schritt, nx, ny, [Höhen in dm, Lauf von n Nullen als -n]]"""
import sys, os, glob, json
import numpy as np, pandas as pd, shapely
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter, binary_erosion, distance_transform_edt
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'
L = json.load(open(ROOT + 'werkzeug/kiez/lage.json')); Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off')); M = json.load(open(ROOT + 'map.json')); N = np.array(M['nodes'], float).reshape(-1, 2) / 10
E0, N0 = 390000, 5820000; G = np.full((4000, 6000), np.nan, np.float32)
for f in glob.glob(sys.argv[1] + '/*.xyz'):
    a = pd.read_csv(f, sep=r'\s+', header=None).values; G[(a[:, 1] - N0).astype(int), (a[:, 0] - E0).astype(int)] = a[:, 2]
def hoehe(p): q = (np.asarray(p, float) - off) @ np.linalg.inv(Ri.T) + c0; return map_coordinates(G, [q[:, 1] - N0 - .5, q[:, 0] - E0 - .5], order=1, mode='nearest')
poly = lambda r: shapely.make_valid(Polygon(np.array(r, float).reshape(-1, 2) / 10)); fl = [(a['n'], a['k'], poly(a['r'])) for a in M['areas']]; gruen = unary_union([p for _, k, p in fl if k in 'PSC'])
pts = []; seg = []
for s in M['st']:
    if s[1] > 3 or len(s[5]) < 2: continue
    q = N[s[5]]; seg.append(LineString(q).buffer(s[2] + s[3] + 2))
    for a, b in zip(q[:-1], q[1:]): n = max(1, int(np.hypot(*(b - a)) / 15)); pts += [a + (b - a) * k / n for k in range(n + 1)]
pts = np.unique(np.round(np.array(pts), 1), axis=0); H0 = hoehe(pts)
e = np.linspace(-1700, 1700, 60); rand = np.vstack([np.c_[e, 0 * e - 1700], np.c_[e, 0 * e + 1700], np.c_[0 * e - 1700, e], np.c_[0 * e + 1700, e]]); d, i = cKDTree(pts).query(rand, k=4)      # draußen geht die Höhe der letzten Straßen weiter
basis = LinearNDInterpolator(np.vstack([pts, rand]), np.r_[H0, H0[i].mean(1)])
ring = lambda v: np.array(v, float).reshape(-1, 2).cumsum(0) / 10
HS = json.load(open(ROOT + 'haeuser.json')); HS = HS['h'] if isinstance(HS, dict) else HS; haus = [shapely.make_valid(Polygon(ring(h[7][0]))) for h in HS]; tree = shapely.STRtree(haus); strasse = unary_union(seg)
wasser = unary_union([poly(p[0]) for p in M['osm']['water']])
NICHT = {'Mauerpark', 'Friedrich-Ludwig-Jahn-Sportpark', 'Wasserturmplatz'}; out = []
for name, k, p in fl:
    if name in NICHT or k not in 'PC' or p.area < 4000: continue
    x0, y0, x1, y1 = p.intersection(shapely.box(-1350, -1470, 1350, 1460)).bounds if p.intersects(shapely.box(-1350, -1470, 1350, 1460)) else (0, 0, 0, 0)
    if x1 - x0 < 30: continue
    st = 4 if p.area > 150000 else 3; gx = np.arange(x0 - st, x1 + 2 * st, st); gy = np.arange(y0 - st, y1 + 2 * st, st); A, B = np.meshgrid(gx, gy); q = np.c_[A.ravel(), B.ravel()]
    sperr = unary_union([strasse.intersection(shapely.box(x0 - 9, y0 - 9, x1 + 9, y1 + 9)), wasser] + [haus[j].buffer(2.5) for j in tree.query(p)])
    frei = (shapely.contains_xy(p, *q.T) & ~shapely.contains_xy(sperr, *q.T)).reshape(A.shape); frei[0] = frei[-1] = False; frei[:, 0] = frei[:, -1] = False
    h = gaussian_filter(hoehe(q).reshape(A.shape), .8) - basis(q).reshape(A.shape) - .15
    w = np.clip(distance_transform_edt(frei) * st / 9, 0, 1); w = w * w * (3 - 2 * w); h = np.clip(h, 0, 30) * w; steil = .42
    for _ in range(80):                                                              # nirgends steiler als 42 %, sonst kommt kein Auto hinauf
        o = h; v = np.pad(h, 1); h = np.minimum.reduce([h] + [v[1 + a:v.shape[0] - 1 + a, 1 + b:v.shape[1] - 1 + b] + steil * st * np.hypot(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b])
        if np.abs(o - h).max() < .01: break
    #                      # zum Rand hin läuft der Hügel weich aus
    if np.percentile(h[frei], 98) < .6 if frei.any() else True: continue
    gy_, gx_ = np.gradient(h, st); z = np.round(h * 10).astype(int).ravel(); r = []; n = 0
    for v in z:
        if v <= 0: n += 1; continue
        if n: r.append(-n); n = 0
        r.append(int(v))
    if n: r.append(-n)
    out.append([round(float(gx[0]), 1), round(float(gy[0]), 1), st, len(gx), len(gy), r]); print(f'{name:45s} {h.max():5.1f} m, steilste Stelle {np.hypot(gx_, gy_).max() * 100:4.0f} %, {len(r)} Werte')
json.dump(out, open(HERE + '/huegel.json', 'w'), separators=(',', ':')); print(len(out), 'Hügelgitter', os.path.getsize(HERE + '/huegel.json') // 1000, 'kB')

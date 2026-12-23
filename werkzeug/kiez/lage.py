"""Lage EPSG:25833 -> Spielkoordinaten (Meter): Ähnlichkeitsabbildung, eingepasst über die Hausecken aus haeuser.json und ALKIS.
Schreibt lage.json. Restfehler im Median 4 cm."""
import json, sys, os, numpy as np
from scipy.spatial import cKDTree
GEO = sys.argv[1] if len(sys.argv) > 1 else '/tmp/geo2'
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
H = json.load(open(os.path.join(REPO, 'haeuser.json')))
G = np.vstack([np.array(r, float).reshape(-1, 2).cumsum(0) / 10 for h in H for r in h[7]])
U = np.vstack([np.array(r)[:, :2] for f in json.load(open(GEO + '/gebaeude.json'))['features'] for p in f['geometry']['coordinates'] for r in p])
c0 = np.array([392789.671, 5822365.29]); u = U - c0; T = cKDTree(G)
a = np.radians(2.3); A = np.c_[[[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]], [60., 32.]]      # grober Startwert aus einer Suche über Verschiebungen
sel = u[(abs(u) < 1550).all(1)]
for lim in (4, 3, 2, 1.5, 1, .8, .6, .5, .5, .5):
    d, i = T.query(sel @ A[:, :2].T + A[:, 2], distance_upper_bound=lim); k = np.isfinite(d)
    A = np.linalg.lstsq(np.c_[sel[k], np.ones(k.sum())], G[i[k]], rcond=None)[0].T
print('Restfehler (Median, m):', np.median(d[k]).round(3), 'Treffer:', k.mean().round(2))
json.dump({'Ri': A[:, :2].tolist(), 'c0': c0.tolist(), 'off': A[:, 2].tolist()}, open(os.path.join(HERE, 'lage.json'), 'w'))

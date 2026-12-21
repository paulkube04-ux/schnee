# facade colours from OpenStreetMap (via Overture Maps buildings, ODbL): building:colour where someone mapped it
import json, numpy as np, pyarrow.parquet as pq, collections
from shapely import wkb
from shapely.geometry import Polygon
from shapely.strtree import STRtree
from shapely.ops import transform
from pyproj import Transformer
xf = json.load(open('/tmp/work/xf2.json')); Ri = np.array(xf['Ri']); c0 = np.array(xf['c0']); off = np.array(xf['off'])
T = Transformer.from_crs(4326, 25833, always_xy=True)
def togame(x, y):
    e, n = T.transform(x, y); v = (np.stack([np.atleast_1d(e), np.atleast_1d(n)], 1) - c0) @ Ri.T + off
    return v[:, 0], v[:, 1]
src = []
for r in pq.read_table('/tmp/geo/ov/buildings.parquet', columns=['facade_color', 'geometry']).to_pylist():
    c = r['facade_color']
    if not c or c.upper() == '#778899': continue          # that grey sits on hundreds of houses at once: a bulk import, not a look at the house
    g = wkb.loads(r['geometry']); src.append((transform(togame, g), c.upper()))
print('coloured OSM buildings', len(src))
hs = json.load(open('/tmp/work/hs.json'))
def ring(a):
    v = list(a[:2])
    for i in range(2, len(a)): v.append(v[i - 2] + a[i])
    return [(v[i] / 10, v[i + 1] / 10) for i in range(0, len(v), 2)]
polys = []
for h in hs:
    try: polys.append(Polygon(ring(h[7][0])).buffer(0))
    except Exception: polys.append(None)
tree = STRtree([p for p in polys if p is not None]); idx = [i for i, p in enumerate(polys) if p is not None]
n = 0; cnt = collections.Counter()
for g, c in src:
    if g.is_empty: continue
    for k in tree.query(g):
        i = idx[k]; p = polys[i]
        if p.area < 1: continue
        a = p.intersection(g).area
        if a > .5 * p.area or a > .5 * g.area:
            while len(hs[i]) < 11: hs[i].append([])
            if len(hs[i]) == 11: hs[i].append(c[1:]); n += 1; cnt[c] += 1
print('houses with a colour', n, cnt.most_common(12))
json.dump(hs, open('/tmp/work/hs_fc.json', 'w'), separators=(',', ':'))

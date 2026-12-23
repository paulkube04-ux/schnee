"""Echte Durchfahrten (Hoftore, Passagen) aus OpenStreetMap über Overture Maps (transportation/segment, Merkmal is_tunnel).
Für jede Durchfahrt ein gerader Korridor durch das Haus; das Spiel schneidet ihn aus Wand und Grundriss aus und zieht Seitenwände und Decke ein.
Aufruf (nach ../haeuser/ruecken.py, vor kiez.py):
    python3 ../haeuser/overture.py transportation segment id,geometry,class,subclass,road_flags /tmp/ov/seg.parquet
    python3 durchfahrt.py /tmp/ov/seg.parquet            schreibt durch.json
Datensatz: [Haus (-1 = Kulturbrauerei), Höhe dm, [Kante, t0 ‰, t1 ‰, …], [Seitenwände x0,y0,x1,y1 dm, …], [Decke: Ringe dm], Mitte [x0,y0,x1,y1 dm]]"""
import sys, os, json, math, collections
import numpy as np, shapely, pyarrow.parquet as pq
from pyproj import Transformer
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import substring, unary_union
from shapely import make_valid, STRtree
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = HERE + '/../..'
L = json.load(open(HERE + '/lage.json')); Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off')); T = Transformer.from_crs(4326, 25833, always_xy=True)
M = json.load(open(REPO + '/map.json')); H = json.load(open(REPO + '/haeuser.json')); N = np.array(M['nodes'], float).reshape(-1, 2) / 10
ring = lambda v: np.array(v, float).reshape(-1, 2).cumsum(0) / 10
KB = max((b for b in M['blocks'] if b['n'] == 'Kulturbrauerei'), key=lambda b: len(b['w'][0]))
HS = [dict(i=i, rings=[ring(r) for r in h[7]], E=h[3] / 10, party=set(h[8][::3]), t=h[1]) for i, h in enumerate(H)]
HS.append(dict(i=-1, rings=[np.array(w, float).reshape(-1, 2) / 10 for w in KB['w']], E=9.6, party=set(), t=2))
P = [make_valid(Polygon(h['rings'][0], h['rings'][1:])) for h in HS]; tree = STRtree(P)
fest = [make_valid(Polygon(np.array(b['w'][0], float).reshape(-1, 2) / 10)) for b in M['blocks'] if b['t'] == 2 and b is not KB] + [make_valid(Polygon(np.array(s['r'], float).reshape(-1, 2) / 10)) for s in M['spec']]
rail = unary_union([make_valid(Polygon(np.array(r, float).reshape(-1, 2) / 10)) for r in M['rail']])
play = box(M['play'][0] + 8, M['play'][1] + 8, M['play'][2] - 8, M['play'][3] - 8); HALF = 2.6; why = collections.Counter(); out = []; used = unary_union([])
hits = lambda g: [int(j) for j in tree.query(g, predicate='intersects')]
# Wege, die zwischen oder unter den Häusern der breiteren Spielstraßen sonst keinen Platz hätten: von der Marie zur Winsstraße
# führt in einen geschlossenen Hof, in den kein Auto passt
WEG = [(-906.7, -1391.5)]
EXTRA = [((504, -543.5), (576, -583))]
def weg(a, b, js, kor):
    """alle Datensätze eines Korridors, None wenn ein Haus zu niedrig ist"""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.hypot(*(b - a)); n = np.array([-d[1], d[0]]); recs = []
    for j in js:
        h = HS[j]; hg = min(4.3 if j != len(H) else 4.6, h['E'] - .5)
        if hg < 2.3: return None
        k2 = []; ei = 0
        for rg in h['rings']:
            m = len(rg)
            for k in range(m):
                p0, p1 = rg[k], rg[(k + 1) % m]; e = LineString([p0, p1]); x = e.intersection(kor)
                if e.length > .05 and x.length > .05:
                    t = sorted(e.project(Point(c)) / e.length for c in x.coords); k2 += [ei, round(t[0] * 1000), round(t[-1] * 1000)]
                ei += 1
        si = []
        for sg in (1, -1):
            x = LineString([a + n * sg * HALF, b + n * sg * HALF]).intersection(P[j])
            for g in getattr(x, 'geoms', [x]):
                if g.geom_type == 'LineString' and g.length > .1: si += [round(v * 10) for c in (g.coords[0], g.coords[-1]) for v in c]
        de = [[round(v * 10) for c in list(g.exterior.coords)[:-1] for v in c] for x in [kor.intersection(P[j])] for g in getattr(x, 'geoms', [x]) if g.geom_type == 'Polygon' and g.area > .3]
        recs.append([h['i'], round(hg * 10), k2, si, de, [round(v * 10) for v in (*a, *b)]])
    return recs
for a, b in EXTRA:
    kor = LineString([a, b]).buffer(HALF, cap_style=2); used = used.union(kor.buffer(1)); r = weg(a, b, hits(kor), kor); print('fest', a, b, [(q[0], q[1]) for q in r or []]); out += r or []
for r in pq.read_table(sys.argv[1]).to_pylist():
    fl = [f for f in (r['road_flags'] or []) if 'is_tunnel' in (f['values'] or [])]
    if not fl or r['class'] in ('steps', 'tertiary', 'residential', 'rail', 'secondary', 'primary') or r['subclass'] == 'sidewalk': continue
    q = (np.array(T.transform(*np.array(shapely.from_wkb(r['geometry']).coords).T)).T - c0) @ Ri.T + off; line = LineString(q)
    for f in fl:
        s = substring(line, *(f['between'] or (0, 1)), normalized=True)
        if s.geom_type != 'LineString' or s.length < 2 or not play.contains(s): continue
        a, b = np.array(s.coords[0]), np.array(s.coords[-1]); l = np.hypot(*(b - a))
        if l < 2 or s.hausdorff_distance(LineString([a, b])) > 2.2: why['krumm'] += 1; continue
        d = (b - a) / l
        def frei(p, d):                                                  # straight on until the way is clear of houses
            for t in np.arange(0, 26, .5):
                if not hits(LineString([p + d * t, p + d * (t + 2.5)]).buffer(1.5, cap_style=2)): return p + d * (t + .2)
        # start in the middle of the passage: the houses of the game may stand further back than the real ones
        a2, b2 = frei(a, -d), frei(b, d)
        if a2 is None or b2 is None: why['endet im Haus'] += 1; continue
        ax = LineString([a2, b2]); kor = ax.buffer(HALF, cap_style=2); js = hits(ax)
        if not js: why['kein Haus'] += 1; continue
        js = hits(kor)
        if any(kor.intersects(g) for g in fest) or kor.intersects(rail): why['Sonderbau'] += 1; continue
        if kor.intersects(used): why['doppelt'] += 1; continue
        if ax.length > 48: why['zu lang'] += 1; continue
        if any(HS[j]['t'] in (4, 5) for j in js): why['Kirche'] += 1; continue
        recs = weg(a2, b2, js, kor)
        if recs is None: why['zu niedrig'] += 1; continue
        if any(np.hypot(*(np.array(q) - w)) < 1 for q in (a2, b2) for w in WEG): why['Sackgasse'] += 1; continue
        used = used.union(kor.buffer(1)); out += recs; why['gut'] += 1
print(dict(why), 'Hausteile', len(out)); json.dump(out, open(HERE + '/durch.json', 'w'), separators=(',', ':'))

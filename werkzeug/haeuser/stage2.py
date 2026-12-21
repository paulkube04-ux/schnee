"""Houses for the game from Berlin's LoD2 model: one record per house (parts of one building with about the same height merged),
real outline, real heights at 80 %, roof kind, party walls marked, roof colour from the TrueDOP 2025 summer orthophoto."""
import json, pickle, math, collections, sys
import numpy as np
from shapely.geometry import Polygon, MultiPolygon, LineString, MultiLineString, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid
from shapely.geometry.polygon import orient
from PIL import Image

SCALE = 0.8
m = json.load(open('/home/user/schnee/map.json'))
xf = json.load(open('/tmp/work/xf2.json'))
Ri = np.array(xf['Ri']); c0 = np.array(xf['c0']); off = np.array(xf['off']); Rm = np.linalg.inv(Ri)
parts = pickle.load(open('/tmp/geo/parts.pkl', 'rb'))
dec = lambda w: np.array(w, float).reshape(-1, 2) / 10

# ---- old blocks that stay as they are: industrial brick (Kulturbrauerei and co.) and the hill round the Max-Schmeling-Halle
def centroid(r):
    p = Polygon(r); c = p.centroid; return c.x, c.y
hs = [s for s in m['spec'] if s['k'] == 'halle']
hc = centroid(dec(hs[0]['r'])) if hs else None
keep = set()
for i, b in enumerate(m['blocks']):
    w = dec(b['w'][0])
    if b['t'] == 2: keep.add(i)
    if hc and w[:, 0].min() < hc[0] < w[:, 0].max() and w[:, 1].min() < hc[1] < w[:, 1].max(): keep.add(i)
print('kept old blocks', sorted(keep), [m['blocks'][i]['n'] for i in keep])
specs = [make_valid(Polygon(dec(s['r']))) for s in m['spec']]

def ptype(p):
    tw = collections.Counter()
    for bi, a in p['ov'].items(): tw[m['blocks'][bi]['t']] += a
    return tw.most_common(1)[0][0] if tw else 0

sel = []
for p in parts:
    if p['frac'] < 0.4 or p['poly'].area < 6: continue
    kov = sum(a for bi, a in p['ov'].items() if bi in keep)
    if kov > 0.3 * p['poly'].area: continue
    c = p['poly'].representative_point()
    if any(s.contains(c) for s in specs): continue
    e = (p['ez'] - p['gz']); r = (p['rz'] - p['gz'])
    if r < 1.5: continue
    rise = r - e
    flat = p['rt'] in ('1000',) or rise < 1.5
    p['e'] = e; p['r'] = e if flat else r; p['flat'] = flat; p['t'] = ptype(p)
    sel.append(p)
print('selected parts', len(sel))

# ---- merge parts of one building that stand at about the same height
houses = []
byb = collections.defaultdict(list)
for p in sel: byb[p['b']].append(p)
bid = {b: i for i, b in enumerate(sorted(byb))}
for b, ps in byb.items():
    n = len(ps); par = list(range(n))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for i in range(n):
        for j in range(i + 1, n):
            a, c = ps[i], ps[j]
            if a['flat'] != c['flat'] or abs(a['e'] - c['e']) > 1.2 or abs(a['r'] - c['r']) > 1.2: continue
            if a['poly'].distance(c['poly']) > 0.05: continue
            par[f(i)] = f(j)
    grp = collections.defaultdict(list)
    for i in range(n): grp[f(i)].append(ps[i])
    for g in grp.values():
        u = unary_union([q['poly'].buffer(0.02, join_style=2) for q in g]).buffer(-0.02, join_style=2)
        A = sum(q['poly'].area for q in g)
        e = sum(q['e'] * q['poly'].area for q in g) / A; r = sum(q['r'] * q['poly'].area for q in g) / A
        tw = collections.Counter()
        for q in g: tw[q['t']] += q['poly'].area
        geoms = list(u.geoms) if u.geom_type == 'MultiPolygon' else [u]
        rts = collections.Counter(q['rt'] for q in g).most_common(1)[0][0]
        for gp in geoms:
            if gp.geom_type != 'Polygon' or gp.area < 6: continue
            houses.append(dict(b=bid[b], poly=gp, e=e, r=r, flat=g[0]['flat'], t=tw.most_common(1)[0][0], rt=rts))
print('houses', len(houses))

# ---- clean outlines: drop collinear points, round to decimetres
def clean(poly):
    poly = poly.simplify(0.08, preserve_topology=True)
    def rr(cs): return [(round(x, 1), round(y, 1)) for x, y in cs]
    q = Polygon(rr(poly.exterior.coords), [rr(h.coords) for h in poly.interiors if Polygon(h).area > 4])
    q = make_valid(q)
    if q.geom_type != 'Polygon': q = max([g for g in getattr(q, 'geoms', []) if g.geom_type == 'Polygon'], key=lambda g: g.area, default=None)
    if q is not None and not q.is_empty: q = orient(q, 1.0)
    return q
def polys_of_(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']
hh = []
for h in houses:
    q = clean(h['poly'])
    if q is None or q.is_empty or q.area < 6: continue
    h['poly'] = q; hh.append(h)
houses = hh

# ---- keep the street clear: nothing stands on the carriageway or the pavement (as in the old map, the house front is at most at the back of the pavement)
SEG = json.load(open('/tmp/work/segs.json'))
street = unary_union([LineString([(a, b), (c, d)]).buffer(w + sw, quad_segs=6) for a, b, c, d, w, sw, cl, out in SEG])
stree = STRtree([street]) if False else None
hh = []
for h in houses:
    P = h['poly']
    if P.intersects(street):
        P = P.difference(street)
        for g in polys_of_(P):
            g = clean(g)
            if g is not None and not g.is_empty and g.area >= 6: hh.append(dict(h, poly=g))
    else: hh.append(h)
print('after street clip', len(houses), '->', len(hh))
houses = hh

# ---- churches (ALKIS function "Kirche"): brick, a real steep roof, towers get a spire. Where the game already builds its own church (map lm), the house goes
alk2 = json.load(open('/tmp/geo/alkis.json')); KIR = []
for ft in alk2['features']:
    pr = ft['properties']
    if pr['bezeich'] == 'AX_Gebaeude' and pr['bezgfk'] == 'Kirche':
        for poly in ft['geometry']['coordinates']:
            KIR.append(make_valid(Polygon((np.array(poly[0]) - c0) @ Ri.T + off)))
LMK = [Point(l['p'][0] / 10, l['p'][1] / 10) for l in m['lm'] if l['k'] == 'kirche']
drop = set()
for hi, h in enumerate(houses):
    for k in KIR:
        if h['poly'].intersection(k).area > 0.3 * h['poly'].area:
            if any(k.distance(p) < 30 for p in LMK): drop.add(hi); break
            h['t'] = 5 if (h['e'] > 28 and h['poly'].area < 200) else 4
            if h['t'] == 4: h['church'] = True
            break
houses = [h for hi, h in enumerate(houses) if hi not in drop]
print('church houses', sum(1 for h in houses if h['t'] in (4, 5)), 'dropped (game church there)', len(drop))

# ---- floors from ALKIS (number of storeys above ground)
alk = json.load(open('/tmp/geo/alkis.json'))
apolys, aog = [], []
for ft in alk['features']:
    pr = ft['properties']
    if pr['bezeich'] != 'AX_Gebaeude' or not pr['aog']: continue
    for poly in ft['geometry']['coordinates']:
        try: g = make_valid(Polygon((np.array(poly[0]) - c0) @ Ri.T + off))
        except Exception: continue
        apolys.append(g); aog.append(pr['aog'])
atree = STRtree(apolys)
for h in houses:
    c = h['poly'].representative_point(); fl = None
    for j in atree.query(c):
        if apolys[j].contains(c): fl = aog[j]; break
    h['f'] = fl

# ---- party walls: which stretches of every outline touch another house
tree = STRtree([h['poly'] for h in houses])
def ring_edges(poly):
    rings = [list(poly.exterior.coords)[:-1]] + [list(i.coords)[:-1] for i in poly.interiors]
    return rings
for hi, h in enumerate(houses):
    P = h['poly']
    rings = ring_edges(P)
    if not Polygon(rings[0]).exterior.is_ccw: pass
    nbrs = [j for j in tree.query(P.buffer(0.5)) if j != hi]
    nb_b = [(j, houses[j]['poly'].buffer(0.35)) for j in nbrs]
    out_rings = []; party = []   # party: (edge index, j list)
    ei = 0
    for ring in rings:
        nr = []
        n = len(ring)
        for k in range(n):
            a = np.array(ring[k]); b = np.array(ring[(k + 1) % n]); L = np.linalg.norm(b - a)
            if L < 1e-6: continue
            iv = []
            for j, nb in nb_b:
                inter = LineString([a, b]).intersection(nb)
                if inter.is_empty: continue
                segs = [inter] if inter.geom_type == 'LineString' else [g for g in getattr(inter, 'geoms', []) if g.geom_type == 'LineString']
                for s in segs:
                    t = sorted(np.dot(np.array(pt) - a, b - a) / L / L for pt in s.coords)
                    if (t[-1] - t[0]) * L > 0.4: iv.append((max(0, t[0]), min(1, t[-1]), j))
            # cut the edge where the cover changes
            cuts = sorted(set([0.0, 1.0] + [x for s, e_, j in iv for x in (s, e_) if 0.02 < x < 0.98]))
            # merge cuts closer than 0.3 m
            cc = [cuts[0]]
            for x in cuts[1:]:
                if (x - cc[-1]) * L < 0.3: continue
                cc.append(x)
            if cc[-1] != 1.0: cc[-1] = 1.0
            for s0, s1 in zip(cc[:-1], cc[1:]):
                mid = (s0 + s1) / 2
                js = sorted(set(j for s, e_, j in iv if s <= mid <= e_))
                p0 = a + (b - a) * s0
                nr.append((round(p0[0], 1), round(p0[1], 1)))
                if js: party.append((ei, js))
                ei += 1
        out_rings.append(nr)
    h['rings'] = out_rings; h['party'] = party

# ---- neighbours at nearly the same height get the same height: fewer little steps, a calmer roofscape
pairs = set()
for hi, h in enumerate(houses):
    for _, js in h['party']:
        for j in js:
            a, b = min(hi, j), max(hi, j)
            if houses[a]['flat'] == houses[b]['flat'] and houses[a]['t'] < 4 and houses[b]['t'] < 4: pairs.add((a, b))
pairs = sorted(pairs, key=lambda p: abs(houses[p[0]]['e'] - houses[p[1]]['e']) + abs(houses[p[0]]['r'] - houses[p[1]]['r']))
par = list(range(len(houses))); rng = {i: [h['e'], h['e'], h['r'], h['r'], h['poly'].area, h['e'] * h['poly'].area, h['r'] * h['poly'].area] for i, h in enumerate(houses)}
def fnd(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for a, b in pairs:
    ra, rb = fnd(a), fnd(b)
    if ra == rb: continue
    A, B = rng[ra], rng[rb]
    lo_e, hi_e, lo_r, hi_r = min(A[0], B[0]), max(A[1], B[1]), min(A[2], B[2]), max(A[3], B[3])
    if hi_e - lo_e > 1.0 or hi_r - lo_r > 1.0: continue
    par[rb] = ra; rng[ra] = [lo_e, hi_e, lo_r, hi_r, A[4] + B[4], A[5] + B[5], A[6] + B[6]]
for i, h in enumerate(houses):
    g = rng[fnd(i)]; h['e'] = g[5] / g[4]; h['r'] = max(h['e'], g[6] / g[4])


# ---- free lines and the rounded roof: a sloped band along every free wall, a flat top in the middle
def free_lines(h):
    segs = []; ps = {e for e, _ in h['party']}; ei = 0
    for ring in h['rings']:
        n = len(ring)
        for k in range(n):
            if ei not in ps: segs.append(LineString([ring[k], ring[(k + 1) % n]]))
            ei += 1
    return segs
def polys_of(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']
def rnd_poly(p):
    p = orient(p, 1.0)
    rr = lambda cs: [(round(x, 1), round(y, 1)) for x, y in cs]
    return [rr(list(p.exterior.coords)[:-1])] + [rr(list(i.coords)[:-1]) for i in p.interiors]
for h in houses:
    E = h['e'] * SCALE; R = h['r'] * SCALE
    h['E'] = E
    if h['flat'] or R - E < 0.9:
        h['R'] = E; h['top'] = []; h['band'] = []; h['d'] = 0; continue
    rise = min(R - E, 12.0 if h.get('church') else 4.0)
    fl = free_lines(h)
    if not fl:
        h['R'] = E; h['top'] = []; h['band'] = []; h['d'] = 0; continue
    FL = unary_union(fl)
    P = Polygon(*([h['rings'][0], h['rings'][1:]] if len(h['rings']) > 1 else [h['rings'][0]]))
    P = make_valid(P)
    d = 4.5 if h['rt'] == '5000' else 5.0
    if h.get('church'): d = max(4.0, P.minimum_rotated_rectangle.exterior.length / 8)
    top = None
    while d >= 1.6:
        top = P.difference(FL.buffer(d, quad_segs=3))
        if top.area > 0.22 * P.area: break
        d *= 0.8
    tops = [t for t in polys_of(top) if t.area > 2]
    if not tops:
        h['R'] = E; h['top'] = []; h['band'] = []; h['d'] = 0; continue
    top = unary_union(tops).simplify(0.15)
    band = P.difference(top)
    h['R'] = E + rise; h['d'] = d
    h['top'] = [rnd_poly(t) for t in polys_of(top)]
    h['band'] = [rnd_poly(b) for b in polys_of(band) if b.area > 0.2]

# ---- pinned heights where hand-built landmarks sit on a house front
PIN = [(-366.6, 813.3, 12.8), (-510.5, -285.5, 12.8), (-497.8, -67.9, 12.8)]
for x, y, H in PIN:
    pt = Point(x, y)
    for j in tree.query(pt.buffer(4)):
        hj = houses[j]
        if hj['poly'].distance(pt) < 4:
            k = H / max(hj['E'], .1)
            hj['E'] = H; hj['R'] = H + (hj['R'] - hj['e'] * SCALE) if hj['band'] else H
            print('pinned', x, y, j)


pickle.dump(houses,open('/tmp/geo/houses.pkl','wb'))

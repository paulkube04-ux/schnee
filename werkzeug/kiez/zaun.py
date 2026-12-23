"""Zäune, Mauern und Hecken aus OpenStreetMap (über Overture Maps, Lizenz ODbL) für das Spiel: zaun.json, das kiez.py in kiez.json übernimmt.
Vorher holen (siehe ../haeuser/overture.py):
    python3 ../haeuser/overture.py base infrastructure id,geometry,subtype,class,height,surface,source_tags /tmp/ov/infra.parquet
Die Straßen im Spiel sind breiter als in echt. Ein Zaun, der dadurch auf dem Gehweg stünde, rückt an die Hinterkante des Gehwegs.
Wo ein Weg oder ein Tor ist, bleibt der Zaun offen. Was schon in map.json (osm.fence) steht, kommt nicht doppelt."""
import json, os, sys, math, collections, numpy as np
import pyarrow.parquet as pq, shapely
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon, box, MultiLineString
from shapely.ops import unary_union, substring
from shapely.strtree import STRtree
from shapely import make_valid
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
L = json.load(open(HERE + '/lage.json')); Ri = np.array(L['Ri']); c0 = np.array(L['c0']); off = np.array(L['off'])
T = Transformer.from_crs(4326, 25833, always_xy=True)
def tf(cs):
    a = np.asarray(cs, float); e, n = T.transform(a[:, 0], a[:, 1]); return (np.c_[e, n] - c0) @ Ri.T + off
M = json.load(open(REPO + '/map.json')); H = json.load(open(REPO + '/haeuser.json'))
dec = lambda w: np.array(w, float).reshape(-1, 2) / 10
X0, Y0, X1, Y1 = M['box']; BOX = box(X0 + 4, Y0 + 4, X1 - 4, Y1 - 4)
def ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v).reshape(-1, 2) / 10

rows = pq.read_table(sys.argv[1] if len(sys.argv) > 1 else '/tmp/ov/infra.parquet').to_pylist()
KIND = {'fence': 0, 'hedge': 2, 'wall': 3}
raw = []; gates = []
for r in rows:
    if r['subtype'] != 'barrier': continue
    g = shapely.from_wkb(r['geometry']); c = r['class']
    if g.geom_type == 'Point':
        if c in ('gate', 'lift_gate', 'swing_gate', 'entrance', 'kissing_gate', 'sally_port', 'bollard', 'cycle_barrier', 'chain'): gates.append(Point(tf([g.coords[0]])[0]))
        continue
    if c in ('gate', 'lift_gate', 'swing_gate'):
        gates.append(Point(tf([g.centroid.coords[0]])[0])); continue
    if c not in KIND: continue
    k = KIND[c]; h = r['height'] or 0
    if k == 0 and h >= 1.9: k = 1
    if k == 3 and 0 < h < 0.7: continue                               # knee-high kerb walls: not worth a collision
    for ln in ([g] if g.geom_type == 'LineString' else [g.exterior] if g.geom_type == 'Polygon' else []):
        q = LineString(tf(ln.coords))
        if q.intersects(BOX): raw.append((k, q.intersection(BOX)))
print('barriers', len(raw), 'gates', len(gates), 'length', round(sum(q.length for _, q in raw)))

# ---- the game's streets, paths, houses, old fences
N = np.array(M['nodes']).reshape(-1, 2) / 10
SL = []; SW = []; PATH = []
for st in M['st']:
    if len(st[5]) < 2: continue
    ln = LineString(N[st[5]])
    if st[1] < 4: SL.append(ln); SW.append((st[2], st[3]))
    else: PATH.append(ln.buffer(st[2] + 1.0))
stree = STRtree(SL)
for p in M['osm']['path']: PATH.append(LineString(dec(p[2])).buffer(p[1] / 20 + 0.9, cap_style=2))
ptree = STRtree(PATH)
hp = [make_valid(Polygon(ring(h[7][0]))).buffer(0.25) for h in H]; htree = STRtree(hp)
oldf = [LineString(dec(f[1])).buffer(1.3) for f in M['osm']['fence'] if len(f[1]) >= 4]; ftree = STRtree(oldf)
block = [make_valid(Polygon(dec(s['r']))).buffer(3) for s in M['spec']] + [make_valid(Polygon(dec(p[0]))) for p in M['osm']['water']]
block += [make_valid(Polygon(dec(r))) for r in M.get('rail', [])]
btree = STRtree(block); gtree = STRtree(gates)
pitch = [make_valid(Polygon(dec(p[1]))).buffer(3) for p in M['osm']['pitch']]; pitree = STRtree(pitch)

def street_fix(q):
    """points in a street corridor: pushed to the back of the pavement when the fence runs along the street, dropped when it crosses"""
    n = max(1, int(math.ceil(q.length / 1.5))); P = [np.array(q.interpolate(i / n, normalized=True).coords[0]) for i in range(n + 1)]
    out = []; cur = []
    for i, p in enumerate(P):
        d0 = P[min(i + 1, n)] - P[max(i - 1, 0)]; dl = np.linalg.norm(d0) or 1; d0 = d0 / dl
        pt = Point(p); ok = True
        for _ in range(2):
            pt = Point(p); hit = None
            for j in stree.query(pt.buffer(SW[0][0] + 12)):
                d = SL[j].distance(pt); w, s = SW[j]
                if d < w + s + .3 and (hit is None or d < hit[1]): hit = (j, d)
            if hit is None: break
            j, d = hit; w, s = SW[j]; t = SL[j].project(pt); f = np.array(SL[j].interpolate(t).coords[0]); g = np.array(SL[j].interpolate(min(SL[j].length, t + 1)).coords[0]) - np.array(SL[j].interpolate(max(0, t - 1)).coords[0])
            g = g / (np.linalg.norm(g) or 1)
            if abs(g @ d0) < .8 or d < w * .5 or d < 1e-6: ok = False; break
            p = f + (p - f) / d * (w + s + .45)
        else:
            if any(SL[j].distance(Point(p)) < SW[j][0] + SW[j][1] + .25 for j in stree.query(Point(p).buffer(22))): ok = False
        if ok: cur.append(tuple(p))
        else:
            if len(cur) > 1: out.append(LineString(cur))
            cur = []
    if len(cur) > 1: out.append(LineString(cur))
    return out
def cut(q, tree, geoms, pad=0):
    js = [j for j in tree.query(q) if geoms[j].intersects(q)]
    if not js: return [q]
    r = q.difference(unary_union([geoms[j] for j in js]))
    return [g for g in (r.geoms if hasattr(r, 'geoms') else [r]) if g.geom_type == 'LineString' and not g.is_empty]

out = []; stat = collections.Counter()
for k, q0 in raw:
    for q in (q0.geoms if hasattr(q0, 'geoms') else [q0]):
        if q.geom_type != 'LineString' or q.length < 1.5: continue
        if k == 0 and any(pitch[j].intersects(q) for j in pitree.query(q)) and q.length > 20: k = 1
        for a in street_fix(q):
            ps = [a]
            for tree, geoms in ((htree, hp), (ftree, oldf), (btree, block), (ptree, PATH)):
                ps = [c for b in ps for c in cut(b, tree, geoms)]
            for b in ps:
                gs = [gates[j].buffer(1.9) for j in gtree.query(b.buffer(1.2)) if gates[j].distance(b) < 1.2]
                if gs:
                    r = b.difference(unary_union(gs)); bs = [g for g in (r.geoms if hasattr(r, 'geoms') else [r]) if g.geom_type == 'LineString']
                else: bs = [b]
                for c in bs:
                    c = c.simplify(0.35)
                    if c.length < 2.2: continue
                    out.append([k, [int(round(v * 10)) for p in c.coords for v in p]]); stat[k] += c.length
# the same stretch mapped twice (a hedge behind a fence): the later one goes
keep = []; done = []; dtree = None
out.sort(key=lambda o: (o[0] != 3, o[0] != 2))
kept = []
for o in out:
    ln = LineString(np.array(o[1]).reshape(-1, 2) / 10)
    if kept:
        tr = STRtree(kept) if len(kept) % 200 == 0 or dtree is None else dtree; dtree = tr
    near = False
    if dtree is not None:
        b = ln.buffer(0.9); cov = sum(dtree.geometries[j].intersection(b).length for j in dtree.query(b))
        near = cov > 0.6 * ln.length
    if not near: keep.append(o); kept.append(ln)
print('pieces', len(out), '->', len(keep), {['Zaun', 'hoher Zaun', 'Hecke', 'Mauer'][k]: round(v) for k, v in stat.items()})

# ---- the rest of the street front: where no house stands at the back of the pavement and nothing is mapped, what is there in real life is
# still hardly ever open ground. Small parks and playgrounds get a railing, cemeteries a wall, a gap between two houses a yard wall with a gateway.
# Left open: big parks, squares, front lawns of set-back rows, long open estate greens.
def areas(lst): return [make_valid(Polygon(dec(p[0]))) for p in lst]
PARK = areas(M['osm']['park']); PLAYG = areas(M['osm']['play']); OPEN = areas(M['osm']['plaza']) + areas(M['osm'].get('cobble', [])) + [make_valid(Polygon(dec(p[1]))) for p in M['osm']['pitch']]
LAWN = areas(M['osm']['lawn']); ltree = STRtree(LAWN)
AR = [(a['k'], make_valid(Polygon(dec(a['r'])))) for a in M['areas']]
htree2 = STRtree([g for g in hp]); 
have = [LineString(np.array(o[1]).reshape(-1, 2) / 10) for o in keep] + [LineString(dec(f[1])) for f in M['osm']['fence'] if len(f[1]) >= 4]
have += [LineString(np.vstack([dec(r), dec(r)[:1]])) for r in M.get('verge', [])]
havet = STRtree(have)
def kind_at(pt):
    for g in OPEN:
        if g.contains(pt): return None
    for g in PLAYG:
        if g.contains(pt): return 0
    for g in PARK:
        if g.contains(pt): return 0 if g.area < 35000 else None
    for k, g in AR:
        if g.contains(pt): return {'P': 0 if g.area < 35000 else None, 'C': 3, 'S': 1, 'I': 3, 'G': 0}[k]
    for j in ltree.query(pt):
        if LAWN[j].contains(pt): return 2                           # a lawn up to the pavement: a hedge
    return 'hof'
PLAY = box(*M['play'])
rand = []; rstat = collections.Counter(); DBG = []
def emit(run):
    if len(run) < 3: return
    ks = collections.Counter(q[2] for q in run).most_common(1)[0][0]; deep = np.median([q[3] for q in run]); Ln = len(run); kk = ks
    if ks == 'hof': kk = None if Ln > 60 else (1 if Ln < 7 else 3)
    if kk is None: return
    pts = [q[:2] for q in run]
    parts = [pts[:len(pts) // 2 - 1], pts[len(pts) // 2 + 3:]] if (kk == 3 and Ln >= 7) else [pts]      # the gateway into the yard
    for pp in parts:
        if len(pp) >= (6 if kk == 3 else 3):
            c = LineString(pp).simplify(0.3); rand.append([kk, [int(round(v * 10)) for p in c.coords for v in p]]); rstat[kk] += c.length
for si, ln in enumerate(SL):
    w, s_ = SW[si]
    for side in (1, -1):
        n = int(ln.length); S = []
        for i in range(1, n):
            f = np.array(ln.interpolate(i).coords[0]); g = np.array(ln.interpolate(min(ln.length, i + .5)).coords[0]) - np.array(ln.interpolate(i - .5).coords[0]); g = g / (np.linalg.norm(g) or 1)
            nrm = np.array([-g[1], g[0]]) * side; p = f + nrm * (w + s_ + .45); pt = Point(p)
            if not PLAY.contains(pt): S.append('o'); continue
            if any(j != si and SL[j].distance(pt) < SW[j][0] + SW[j][1] + .4 for j in stree.query(pt.buffer(22))) or ln.distance(pt) < w + s_ + .3: S.append('s'); continue
            if any(PATH[j].contains(pt) for j in ptree.query(pt)) or any(block[j].contains(pt) for j in btree.query(pt)): S.append('p'); continue
            ray = LineString([p - nrm * .3, p + nrm * 14]); d = 14
            for j in htree2.query(ray):
                if hp[j].intersects(ray): d = min(d, max(0, hp[j].distance(pt)))
            if d < 9: S.append('h'); continue                               # a house right behind: a front garden, stays open
            if any(have[j].distance(pt) < 5 for j in havet.query(pt.buffer(5))): S.append('e'); continue
            if any(gates[j].distance(pt) < 2 for j in gtree.query(pt.buffer(2))): S.append('g'); continue
            k = kind_at(Point(p + nrm * 4))
            if k is None: S.append('n'); continue
            S.append((p[0], p[1], k, d))
        DBG.append(''.join(q if isinstance(q, str) else str(q[2])[0] for q in S))
        run = []
        for q in S:
            if isinstance(q, str) or (run and run[-1][2] != q[2]): emit(run); run = []
            if not isinstance(q, str): run.append(q)
        emit(run)
print('Straßenrand', len(rand), {['Zaun', 'hoher Zaun', 'Hecke', 'Mauer'][k]: round(v) for k, v in rstat.items()})
keep += rand
s = json.dumps(keep, separators=(',', ':')); open(HERE + '/zaun.json', 'w').write(s); print('zaun.json', len(s) // 1000, 'kB')

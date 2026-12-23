"""Fassadenfarben aus Straßenfotos (Mapillary, Lizenz der Fotos CC BY-SA 4.0; hier wird nur je Hausfront ein Farbwert abgeleitet).
Braucht meta.json (meta.py) und einen Mapillary-Zugang. Je Hausfront: die besten Fotos suchen (nah, frontal, möglichst ohne Laub),
Punkte der Fassade oberhalb des Erdgeschosses ins Foto rechnen (Kameramodell von Mapillary/OpenSfM), Farbe als Median ohne Fenster, Laub, Himmel.
Ergebnis: farben.json {Hausnummer: 'rrggbb'} und zum Prüfen proben/*.jpg.
Aufruf: python3 farben.py META.json AUS.json [nur jede n-te Front, zum Testen]"""
import json, sys, os, io, math, time, collections, urllib.request, concurrent.futures as cf
import numpy as np
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, LineString, Point
from shapely.strtree import STRtree
from shapely import make_valid
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
META = sys.argv[1]; OUT = sys.argv[2]; STEP = int(sys.argv[3]) if len(sys.argv) > 3 else 1
CACHE = os.path.dirname(os.path.abspath(META)) + '/img'; os.makedirs(CACHE, exist_ok=True)
L = json.load(open(HERE + '/../kiez/lage.json')); Ri = np.array(L['Ri']); Rm = np.linalg.inv(Ri); c0 = np.array(L['c0']); off = np.array(L['off'])
TF = Transformer.from_crs(4326, 25833, always_xy=True); TB = Transformer.from_crs(25833, 4326, always_xy=True)
M = json.load(open(REPO + '/map.json')); H = json.load(open(REPO + '/haeuser.json'))
def ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v, float).reshape(-1, 2) / 10
def to_ll(p):
    u = (np.atleast_2d(p) - off) @ Rm.T + c0; lo, la = TB.transform(u[:, 0], u[:, 1]); return np.c_[lo, la]

# ---- cameras
meta = [r for r in json.load(open(META)) if 'computed_rotation' in r and 'computed_geometry' in r and r.get('camera_type') in ('perspective', 'fisheye', 'spherical', 'equirectangular')]
ll = np.array([r['computed_geometry']['coordinates'] for r in meta]); e, n = TF.transform(ll[:, 0], ll[:, 1]); CP = (np.c_[e, n] - c0) @ Ri.T + off
ctree = cKDTree(CP); print('cameras', len(meta), flush=True)
def rodrigues(r):
    r = np.array(r, float); th = np.linalg.norm(r)
    if th < 1e-9: return np.eye(3)
    k = r / th; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(th) * K + (1 - math.cos(th)) * K @ K
def project(r, P):
    """P: points as east, north, up in metres relative to the camera. Returns normalised image coordinates (x right, y down, unit = longer side) and a validity mask"""
    q = P @ rodrigues(r['computed_rotation']).T; t = r['camera_type']
    if t in ('spherical', 'equirectangular'):
        lon = np.arctan2(q[:, 0], q[:, 2]); lat = np.arctan2(-q[:, 1], np.hypot(q[:, 0], q[:, 2])); return np.c_[lon / (2 * math.pi), -lat / (2 * math.pi)], np.ones(len(q), bool)
    f, k1, k2 = (r.get('camera_parameters') or [0.85, 0, 0])[:3]
    if t == 'perspective':
        ok = q[:, 2] > .5; z = np.where(ok, q[:, 2], 1); x = q[:, 0] / z; y = q[:, 1] / z; r2 = x * x + y * y; d = 1 + r2 * (k1 + k2 * r2); return np.c_[f * d * x, f * d * y], ok & (r2 < 4)
    l = np.hypot(q[:, 0], q[:, 1]); th = np.arctan2(l, q[:, 2]); ok = th < 1.45; l = np.where(l < 1e-9, 1e-9, l); d = th * (1 + th * th * (k1 + k2 * th * th)); return np.c_[f * d * q[:, 0] / l, f * d * q[:, 1] / l], ok

# ---- street fronts: free walls of a house that look onto a street
N = np.array(M['nodes']).reshape(-1, 2) / 10
SL = [LineString(N[st[5]]) for st in M['st'] if st[1] < 4 and len(st[5]) > 1]; SW = [st[2] + st[3] for st in M['st'] if st[1] < 4 and len(st[5]) > 1]; stree = STRtree(SL)
hp = [make_valid(Polygon(ring(h[7][0]))) for h in H]; htree = STRtree(hp)
fronts = []
for hi, h in enumerate(H):
    if h[1] >= 4: continue
    rg = ring(h[7][0]); n_ = len(rg); party = set(h[8][0::3]); best = None
    for k in range(n_):
        if k in party: continue
        a, b = rg[k], rg[(k + 1) % n_]; Ln = np.linalg.norm(b - a)
        if Ln < 4: continue
        m = (a + b) / 2; d = (b - a) / Ln; nrm = np.array([d[1], -d[0]])                   # ring runs anticlockwise: outside is to the right
        pt = Point(m); j = stree.nearest(pt); ds = SL[j].distance(pt)
        if ds > SW[j] + 9: continue
        f = np.array(SL[j].interpolate(SL[j].project(pt)).coords[0])
        if (f - m) @ nrm < 1: continue                                                    # the wall has to look at the street
        sc = Ln - ds * .3
        if best is None or sc > best[0]: best = (sc, a, b, nrm, Ln)
    if best: fronts.append((hi, best[1], best[2], best[3], best[4]))
print('fronts', len(fronts), flush=True)

# the game's streets are wider than the real ones, so many fronts were cut back: move the wall forward again to where it really stands (ALKIS)
ap = []
for ft in json.load(open('/tmp/geo2/alkis.json'))['features']:
    if ft['properties'].get('bezeich') != 'AX_Gebaeude' or ft['properties'].get('bezofl'): continue
    g = ft['geometry']
    for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]): ap.append(make_valid(Polygon((np.array(poly[0])[:, :2] - c0) @ Ri.T + off)))
atree = STRtree(ap); moved = 0
for i, (hi, a, b, nrm, Ln) in enumerate(fronts):
    m = (a + b) / 2; pt = Point(m - nrm * .8); sh = 0
    for j in atree.query(pt):
        if not ap[j].contains(pt): continue
        q = ap[j].intersection(LineString([m - nrm * .8, m + nrm * 12]))
        g0 = q if q.geom_type == 'LineString' else min((g for g in getattr(q, 'geoms', []) if g.geom_type == 'LineString'), key=lambda g: g.distance(pt), default=None)
        if g0 is not None: sh = max(sh, g0.length - .8)
    if sh > .3: moved += 1; fronts[i] = (hi, a + nrm * sh, b + nrm * sh, nrm, Ln)
print('fronts moved to the real line', moved, flush=True)

def month_score(ms):
    mth = time.gmtime(ms / 1000).tm_mon; return 1.0 if mth in (11, 12, 1, 2, 3) else .75 if mth in (4, 10) else .45
def grid(hi, a, b):
    E = H[hi][3] / 10 / .8                                                                 # real eaves height
    ts = np.linspace(.1, .9, 15); zs = np.linspace(min(5.2, E * .45), max(min(E - 1.6, 17), E * .6), 9)
    P2 = np.array([a + (b - a) * t for z in zs for t in ts]); Z = np.array([z for z in zs for t in ts], float); return to_ll(P2), Z
def pixels(r, lw, Z, iw=None, ih=None):
    if iw is None: w, h = r.get('width') or 4, r.get('height') or 3; iw = round(1024 * w / max(w, h)); ih = round(1024 * h / max(w, h))
    lc = np.array(r['computed_geometry']['coordinates']); cl = math.cos(math.radians(lc[1]))
    P = np.c_[(lw[:, 0] - lc[0]) * 111320 * cl, (lw[:, 1] - lc[1]) * 111132, Z - 2.0]
    uv, ok = project(r, P); sc = max(iw, ih); px = uv[:, 0] * sc + iw / 2; py = uv[:, 1] * sc + ih / 2
    if r['camera_type'] in ('spherical', 'equirectangular'): px = px % iw
    return px, py, ok & (px > 3) & (px < iw - 4) & (py > 3) & (py < ih - 4)
def candidates(hi, a, b, nrm, Ln):
    m = (a + b) / 2; out = []; lw, Z = grid(hi, a, b)
    for j in ctree.query_ball_point(m, 48):
        v = CP[j] - m; dist = np.linalg.norm(v); along = v @ nrm
        if along < 5 or dist < 7: continue
        cosi = along / dist
        if cosi < .26: continue
        r = meta[j]; s = (.35 + cosi) * (1 - abs(dist - 18) / 50) * month_score(r['captured_at']) * (1.1 if r['captured_at'] > 1.6e12 else 1)
        out.append((s, j))
    out.sort(reverse=True); pick = []; seqs = set()
    for s, j in out[:60]:                                                                  # not three frames of the same drive
        if meta[j].get('sequence') in seqs: continue
        px, py, ok = pixels(meta[j], lw, Z)
        if ok.mean() < .7: continue                                                        # the camera has to see most of the front
        seg = LineString([m + nrm * .6, CP[j]])
        if any(hp[q].intersects(seg) for q in htree.query(seg) if q != hi): continue      # another house stands in between
        seqs.add(meta[j].get('sequence')); pick.append(j)
        if len(pick) == 6: break
    return pick
def image(r):
    fn = '%s/%s.jpg' % (CACHE, r['id'])
    if not os.path.exists(fn):
        for k in range(3):
            try:
                u = json.load(urllib.request.urlopen('https://graph.mapillary.com/%s?fields=thumb_1024_url' % r['id'], timeout=40))['thumb_1024_url']
                open(fn, 'wb').write(urllib.request.urlopen(u, timeout=60).read()); break
            except Exception as ex: time.sleep(1 + 2 * k)
        else: return None
    try: return np.asarray(Image.open(fn).convert('RGB'))
    except Exception: return None
def sample(hi, a, b, nrm, Ln, j, dbg=None):
    r = meta[j]; im = image(r)
    if im is None: return None
    ih, iw = im.shape[:2]; lw, Z = grid(hi, a, b); px, py, ok = pixels(r, lw, Z, iw, ih)
    if ok.sum() < 50: return None
    xs = px[ok].astype(int); ys = py[ok].astype(int)
    cols = np.array([im[y - 1:y + 2, x - 1:x + 2].reshape(-1, 3).mean(0) for x, y in zip(xs, ys)])
    if dbg is not None: dbg.append((im, xs, ys))
    return cols
def clean(cols):
    """wall colour of one photo: no leaves, sky, windows or branches; of what is left the brighter part, where the plaster itself shows"""
    r, g, b = cols[:, 0], cols[:, 1], cols[:, 2]; lum = .3 * r + .59 * g + .11 * b
    leaf = (g > r + 4) & (g > b + 14); sky = ((b > r + 18) & (b >= g) & (lum > 110)) | (lum > 246); dark = lum < 30
    k = ~(leaf | sky | dark); c = cols[k]
    if len(c) < 24: return None, 0
    l2 = lum[k]; lo, hi = np.quantile(l2, [.5, .92]); c = c[(l2 >= lo) & (l2 <= hi)]
    return np.median(c, 0), k.mean()
def front_colour(fr):
    hi, a, b, nrm, Ln = fr; res = []
    for j in candidates(hi, a, b, nrm, Ln):
        cols = sample(hi, a, b, nrm, Ln, j)
        if cols is None: continue
        c, share = clean(cols)
        if c is not None and share > .45: res.append([meta[j]['id'], meta[j].get('sequence'), [round(float(v), 1) for v in c], round(float(share), 2)])
    return hi, res
def solve(obs):
    """every drive has its own light and white balance. log colour = house + drive, solved in turn with medians, so a house in the shade
    or under a blue sky is measured against the other houses of the same drive"""
    lin = lambda c: np.log(np.maximum((np.array(c) / 255) ** 2.2, 1e-4))
    rows = [(hi, q[1], lin(q[2]), q[3]) for hi, l in obs.items() for q in l]; S = collections.defaultdict(lambda: np.zeros(3)); Hc = {}
    for it in range(12):
        t = collections.defaultdict(list)
        for hi, sq, c, w in rows: t[hi].append(c - S[sq])
        Hc = {k: np.median(v, 0) for k, v in t.items()}
        t = collections.defaultdict(list)
        for hi, sq, c, w in rows: t[sq].append(c - Hc[hi])
        S = collections.defaultdict(lambda: np.zeros(3), {k: np.median(v, 0) * len(v) / (len(v) + 3) for k, v in t.items()})
    spread = {}
    t = collections.defaultdict(list)
    for hi, sq, c, w in rows: t[hi].append(c - S[sq])
    for k, v in t.items():
        v = np.array(v) - Hc[k]; v = v - v.mean(1, keepdims=True); spread[k] = float(np.median(np.abs(v).max(1)))      # how far the photos disagree about the hue
    return Hc, spread
if __name__ == '__main__':
    todo = fronts[::STEP]; obs = {}; t0 = time.time()
    if len(sys.argv) > 4: nur = set(json.load(open(sys.argv[4]))); todo = [f for f in fronts if f[0] in nur]; obs = json.load(open(OUT)) if os.path.exists(OUT) else {}      # nur neue oder geänderte Häuser nachmessen
    with cf.ThreadPoolExecutor(14) as ex:
        for k, (hi, res) in enumerate(ex.map(front_colour, todo)):
            if res: obs[str(hi)] = res
            if k % 200 == 0: print(k, len(obs), round(time.time() - t0), flush=True)
    json.dump(obs, open(OUT, 'w')); print('fronts', len(todo), 'measured', len(obs), 'photos', sum(len(v) for v in obs.values()))

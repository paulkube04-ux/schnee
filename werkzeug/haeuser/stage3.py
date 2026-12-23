import json,pickle,math,collections,numpy as np
from shapely.geometry import Point
from PIL import Image
xf=json.load(open('/tmp/work/xf2.json'));Ri=np.array(xf['Ri']);c0=np.array(xf['c0']);off=np.array(xf['off']);Rm=np.linalg.inv(Ri)
houses=pickle.load(open('/tmp/geo/houses.pkl','rb'))
# ---- roof colour from the orthophoto
tiles = {}
def tile(e, n):
    k = (e, n)
    if k not in tiles:
        try: tiles[k] = np.asarray(Image.open('/tmp/geo/dop/d_%d_%d.jpg' % k).convert('RGB'))
        except Exception: tiles[k] = None
    return tiles[k]
def sample(poly):
    q = poly.buffer(-0.8)
    if q.is_empty: q = poly
    minx, miny, maxx, maxy = q.bounds; pts = []
    step = max(0.5, math.sqrt(q.area / 400))
    for gx in np.arange(minx, maxx, step):
        for gy in np.arange(miny, maxy, step):
            if not q.contains(Point(gx, gy)): continue
            u = Rm @ (np.array([gx, gy]) - off) + c0
            e, n = int(u[0] // 1000), int(u[1] // 1000); T = tile(e, n)
            if T is None: continue
            col = int((u[0] - e * 1000) / 0.5); row = int(((n + 1) * 1000 - u[1]) / 0.5)
            if 0 <= row < 2000 and 0 <= col < 2000: pts.append(T[row, col])
    return np.array(pts) if pts else None
# roof classes, as the colour reads from above; the game draws them in its own night tones
NAMES = ['tile', 'tile_dark', 'brown', 'slate', 'grey', 'light', 'green', 'black']
def klass(p):
    r, g, b = float(p[0]), float(p[1]), float(p[2]); L = .3 * r + .59 * g + .11 * b; red = r - (g + b) / 2
    if L < 40: return -1                                   # shadow: no vote
    if g > r + 6 and g > b + 4: return 6
    if red > 22: return 0 if L > 115 else 1
    if red > 10: return 2
    if L < 70: return 7
    if L < 120: return 3
    if L < 170: return 4
    return 5
cnt = collections.Counter()
for h in houses:
    s = sample(h['poly'])
    if s is None or len(s) < 4: h['rc'] = 4; continue
    v = collections.Counter(k for k in (klass(p) for p in s) if k >= 0)
    if not v: h['rc'] = 3; continue
    # a red roof with skylights and chimneys is still a red roof: reds win at 35 %
    reds = v[0] + v[1]; tot = sum(v.values())
    if reds > .35 * tot: best = 0 if v[0] >= v[1] else 1
    else: best = v.most_common(1)[0][0]
    h['rc'] = best; cnt[NAMES[best]] += 1
print('roof classes', cnt)

# ---- write
def ints(r):
    v = [int(round(c * 10)) for p in r for c in p]; o = v[:2]
    for i in range(2, len(v)): o.append(v[i] - v[i - 2])
    return o
out = []
for h in houses:
    party = []
    for e_, js in h['party']:
        ne = min(houses[j]['E'] for j in js); nt = min(houses[j]['R'] for j in js)
        party += [e_, int(round(ne * 10)), int(round(nt * 10))]
    fl = h['f'] or max(1, round(h['e'] / 3.4))
    out.append([h['b'], int(h['t']), int(fl), int(round(h['E'] * 10)), int(round(h['R'] * 10)), int(round(h['d'] * 10)), h['rc'],
                [ints(r) for r in h['rings']], party,
                [[ints(r) for r in t] for t in h['top']], [[ints(r) for r in b] for b in h['band']]])
json.dump(out, open('/tmp/work/hs.json', 'w'), separators=(',', ':'))
import os; print('hs.json', os.path.getsize('/tmp/work/hs.json'))

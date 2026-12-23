"""Aus Grundrissen fertige Datensätze für haeuser.json machen: Typ und Höhe wie die Nachbarn, Brandwände, abgerundetes Dach, Dachfarbe aus dem TrueDOP.
bauen(H, old, new): H und old (Umrisse dazu) bleiben in der Reihenfolge, new wird hinten angehängt. new[i] = dict(poly, aog, fest?):
fest = Nummer eines vorhandenen Hauses, dessen Datensatz ersetzt wird (Höhe, Typ und Dachfarbe bleiben)."""
import json, math, os, collections, io, urllib.request, concurrent.futures as cf
import numpy as np
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid
from shapely.geometry.polygon import orient
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', ''); SCALE = 0.8
L = json.load(open(ROOT + 'werkzeug/kiez/lage.json')); Ri = np.array(L['Ri']); c0 = np.array(L['c0']); off = np.array(L['off']); Rm = np.linalg.inv(Ri)

def clean(poly):
    poly = poly.simplify(0.08, preserve_topology=True)
    rr = lambda cs: [(round(x, 1), round(y, 1)) for x, y in cs]
    q = make_valid(Polygon(rr(poly.exterior.coords), [rr(h.coords) for h in poly.interiors if Polygon(h).area > 4]))
    if q.geom_type != 'Polygon': q = max([g for g in getattr(q, 'geoms', []) if g.geom_type == 'Polygon'], key=lambda g: g.area, default=None)
    if q is not None and not q.is_empty: q = orient(q, 1.0)
    return q
def polys_of(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']

def bauen(H, old, new):
    N0 = len(H)
    # ---- type and height: like the houses next door
    weg = {h['fest'] for h in new if 'fest' in h}                         # their old outline no longer counts
    allp = [Polygon() if i in weg else p for i, p in enumerate(old)] + [h['poly'] for h in new]; tree = STRtree(allp)
    for i, h in enumerate(new):
        P = h['poly']; tw = collections.Counter(); es = []
        if 'fest' in h: e = H[h['fest']]; h['t'], h['f'], h['E'], h['rise'] = e[1], e[2], e[3] / 10, (e[4] - e[3]) / 10 or (2.4 if e[1] == 0 and e[2] >= 3 else 0); continue
        for j in tree.query(P.buffer(45)):
            if j >= N0 or j in weg: continue
            d = P.distance(old[j])
            if d < 45 and H[j][1] < 4: tw[H[j][1]] += old[j].area / (4 + d)
            if d < 0.5 and H[j][1] < 4: es.append(H[j])
        fl = h['aog'] or 1
        t = tw.most_common(1)[0][0] if tw else 1
        if fl <= 2: t = 3
        elif t == 3: t = 1
        real = 0                                                       # ALKIS only says whether it is a high-rise, not how high
        byfl = (4.2 + (fl - 1) * 3.5 + .8) if t == 0 else (3.1 * fl + .6)
        top = real if (real > 3 and abs(real - byfl) < 9) else byfl
        same = [e for e in es if abs(e[2] - fl) <= 1 and e[1] == t]
        h['t'] = t; h['f'] = int(fl)
        if same:                                                       # stands wall to wall with a house of the same kind: same eaves, same roof
            e = max(same, key=lambda e: e[3]); h['E'] = e[3] / 10; h['rise'] = (e[4] - e[3]) / 10
        else:
            rise = 3.0 if (t == 0 and fl >= 3) else 0
            h['E'] = max(2.6, (top - rise) * SCALE) if real > 3 and abs(real - byfl) < 9 else byfl * SCALE; h['rise'] = rise * SCALE if rise else 0

    # ---- party walls (as in stage2)
    for i, h in enumerate(new):
        P = h['poly']; hi = N0 + i
        rings = [list(P.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in P.interiors]
        nb_b = [(j, allp[j].buffer(0.35)) for j in tree.query(P.buffer(0.5)) if j != hi]
        out_rings = []; party = []; ei = 0
        for rg in rings:
            nr = []; n = len(rg)
            for k in range(n):
                a = np.array(rg[k]); b = np.array(rg[(k + 1) % n]); Ln = np.linalg.norm(b - a)
                if Ln < 1e-6: continue
                iv = []
                for j, nb in nb_b:
                    inter = LineString([a, b]).intersection(nb)
                    if inter.is_empty: continue
                    segs = [inter] if inter.geom_type == 'LineString' else [g for g in getattr(inter, 'geoms', []) if g.geom_type == 'LineString']
                    for s in segs:
                        t = sorted(np.dot(np.array(pt) - a, b - a) / Ln / Ln for pt in s.coords)
                        if (t[-1] - t[0]) * Ln > 0.4: iv.append((max(0, t[0]), min(1, t[-1]), j))
                cuts = sorted(set([0.0, 1.0] + [x for s, e_, j in iv for x in (s, e_) if 0.02 < x < 0.98])); cc = [cuts[0]]
                for x in cuts[1:]:
                    if (x - cc[-1]) * Ln < 0.3: continue
                    cc.append(x)
                if cc[-1] != 1.0: cc[-1] = 1.0
                for s0, s1 in zip(cc[:-1], cc[1:]):
                    mid = (s0 + s1) / 2; js = sorted(set(j for s, e_, j in iv if s <= mid <= e_)); p0 = a + (b - a) * s0
                    nr.append((round(p0[0], 1), round(p0[1], 1)))
                    if js: party.append((ei, js))
                    ei += 1
            out_rings.append(nr)
        h['rings'] = out_rings; h['party'] = party

    # ---- the rounded roof (as in stage2)
    def rnd_poly(p):
        p = orient(p, 1.0); rr = lambda cs: [(round(x, 1), round(y, 1)) for x, y in cs]
        return [rr(list(p.exterior.coords)[:-1])] + [rr(list(i.coords)[:-1]) for i in p.interiors]
    for h in new:
        E = h['E']; h['R'] = E; h['top'] = []; h['band'] = []; h['d'] = 0
        if h['rise'] < 0.9: continue
        ps = {e for e, _ in h['party']}; fl = []; ei = 0
        for rg in h['rings']:
            n = len(rg)
            for k in range(n):
                if ei not in ps: fl.append(LineString([rg[k], rg[(k + 1) % n]]))
                ei += 1
        if not fl: continue
        FL = unary_union(fl); P = make_valid(Polygon(h['rings'][0], h['rings'][1:])); d = 5.0; top = None
        while d >= 1.6:
            top = P.difference(FL.buffer(d, quad_segs=3))
            if top.area > 0.22 * P.area: break
            d *= 0.8
        tops = [t for t in polys_of(top) if t.area > 2]
        if not tops: continue
        top = unary_union(tops).simplify(0.15); band = P.difference(top)
        h['R'] = E + min(h['rise'], 4.0); h['d'] = d
        h['top'] = [rnd_poly(t) for t in polys_of(top)]; h['band'] = [rnd_poly(b) for b in polys_of(band) if b.area > 0.2]

    # ---- roof colour from the orthophoto, one small picture per house
    def klass(p):
        r, g, b = float(p[0]), float(p[1]), float(p[2]); Lu = .3 * r + .59 * g + .11 * b; red = r - (g + b) / 2
        if Lu < 40: return -1
        if g > r + 6 and g > b + 4: return 6
        if red > 22: return 0 if Lu > 115 else 1
        if red > 10: return 2
        if Lu < 70: return 7
        if Lu < 120: return 3
        if Lu < 170: return 4
        return 5
    def roofcol(h):
        if 'fest' in h: return H[h['fest']][6]
        q = h['poly'].buffer(-0.8)
        if q.is_empty: q = h['poly']
        x0, y0, x1, y1 = q.bounds; cs = np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); u = (cs - off) @ Rm.T + c0
        e0, n0, e1, n1 = u[:, 0].min(), u[:, 1].min(), u[:, 0].max(), u[:, 1].max(); w = max(2, int((e1 - e0) / .5)); hh = max(2, int((n1 - n0) / .5))
        url = ('https://gdi.berlin.de/services/wms/truedop_2025_sommer?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=truedop_2025_sommer_rgb&STYLES=&SRS=EPSG:25833'
               '&BBOX=%f,%f,%f,%f&WIDTH=%d&HEIGHT=%d&FORMAT=image/png' % (e0, n0, e1, n1, w, hh))
        try: im = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=40).read())).convert('RGB'))
        except Exception as ex: return 4
        v = collections.Counter()
        for iy in range(0, hh, max(1, hh // 24)):
            for ix in range(0, w, max(1, w // 24)):
                e = e0 + (ix + .5) * (e1 - e0) / w; n = n1 - (iy + .5) * (n1 - n0) / hh; gp = Ri @ (np.array([e, n]) - c0) + off
                if q.contains(Point(gp)):
                    k = klass(im[iy, ix])
                    if k >= 0: v[k] += 1
        if not v: return 3
        reds = v[0] + v[1]
        return (0 if v[0] >= v[1] else 1) if reds > .35 * sum(v.values()) else v.most_common(1)[0][0]
    with cf.ThreadPoolExecutor(8) as ex: rcs = list(ex.map(roofcol, new))
    print('roof classes', collections.Counter(rcs))

    def ints(r):
        v = [int(round(c * 10)) for p in r for c in p]; o = v[:2]
        for i in range(2, len(v)): o.append(v[i] - v[i - 2])
        return o
    def EH(j): return (H[j][3] / 10, H[j][4] / 10) if j < N0 else (new[j - N0]['E'], new[j - N0]['R'])
    bmax = max(h[0] for h in H)
    for i, h in enumerate(new):
        party = []
        for e_, js in h['party']:
            party += [e_, int(round(min(EH(j)[0] for j in js) * 10)), int(round(min(EH(j)[1] for j in js) * 10))]
        rec = [bmax + 1 + i, int(h['t']), int(h['f']), int(round(h['E'] * 10)), int(round(h['R'] * 10)), int(round(h['d'] * 10)), rcs[i],
                  [ints(r) for r in h['rings']], party, [[ints(r) for r in t] for t in h['top']], [[ints(r) for r in b] for b in h['band']]]
        if 'fest' in h: e = H[h['fest']]; H[h['fest']] = [e[0]] + rec[1:] + e[11:]
        else: H.append(rec)
    return H

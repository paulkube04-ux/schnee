"""Schließt hohle Häuser in haeuser.json. Zwei Fehler machten Häuser von der Straße aus leer:
1. Kanten, die als Brandwand zum Nachbarn galten, obwohl dort (nach dem Freischneiden der Straßen) keiner mehr steht: das Spiel zeichnet dort keine Wand.
   Steht fast nirgends ein Nachbar, wird die Kante wieder eine normale Außenwand, sonst kommen die freien Stücke als 13. Feld in den Datensatz:
   [Kante, von ‰, bis ‰, …]. Kantennummern bleiben gleich (Türen, Bilder und Durchfahrten hängen daran).
2. Dachflächen mit Zacken oder sich berührenden Rändern: die Dreieckszerlegung ließ Löcher oder Lappen. Sie werden sauber neu geschnitten.
   In schmalen Flügeln, wo sich zwei Schrägen treffen, bekommt das Dach einen First statt einer Mulde.
Aufruf: python3 heilen.py   (nach allen Schritten, die Häuser ändern; mehrfach laufen lassen schadet nicht). Braucht numpy, shapely ab 2.1, mapbox_earcut."""
import json, math, os, collections
import numpy as np, shapely, mapbox_earcut as earcut
from shapely.geometry import Polygon, LineString, Point, MultiPoint, MultiLineString
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
REPO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..') + '/'

def ring(a):
    o = []
    for i, v in enumerate(a): o.append(v if i < 2 else o[i - 2] + v)
    return [(o[i] / 10, o[i + 1] / 10) for i in range(0, len(o), 2)]
def ints(r):
    v = [int(round(c * 10)) for p in r for c in p[:2]]; o = v[:2]
    for i in range(2, len(v)): o.append(v[i] - v[i - 2])
    return o
def polys(g): return [g] if g.geom_type == 'Polygon' else [x for x in getattr(g, 'geoms', []) if x.geom_type == 'Polygon']
def poly(rs):
    r = [ring(q) for q in rs]; p = Polygon(r[0], [q for q in r[1:] if len(q) > 2]); return p if p.is_valid else shapely.make_valid(p)
def dreiecke(rs):                                      # wie das Spiel zerlegt: Ecken und Dreiecke
    v = np.array([p for r in rs for p in r], float); e = np.cumsum([len(r) for r in rs]).astype(np.uint32)
    return v, earcut.triangulate_float64(v, e).reshape(-1, 3)
def tflaeche(rs):
    v, f = dreiecke(rs)
    if not len(f): return 0.
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; return float(np.abs((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])).sum() / 2)
def raster(g): return shapely.set_precision(shapely.set_precision(g, .1), 0)      # auf 0,1 m gerundet und gültig; danach wieder frei rechnen
def sauber(g, tief=0):                                 # Fläche -> Liste [Ringe], auf 0,1 m gerundet, ohne Zacken, garantiert richtig zerlegbar
    out = []
    for p in polys(raster(g)):
        for q in polys(raster(p.buffer(-.04, join_style=2).buffer(.04, join_style=2))):
            if q.area < .15: continue
            q = orient(q, 1.); rs = [list(q.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in q.interiors]
            if abs(tflaeche(rs) - q.area) > .06 + q.area * .002 and tief < 5:          # berührt sich selbst: halbieren, bis es geht
                x0, y0, x1, y1 = q.bounds; w = x1 - x0 > y1 - y0; m = round((x0 + x1) / 2 if w else (y0 + y1) / 2, 1)
                for b in ((x0 - 1, y0 - 1, m, y1 + 1), (m, y0 - 1, x1 + 1, y1 + 1)) if w else ((x0 - 1, y0 - 1, x1 + 1, m), (x0 - 1, m, x1 + 1, y1 + 1)): out += sauber(q.intersection(shapely.box(*b)), tief + 1)
            else: out.append(rs)
    return out
def kanten(h):                                         # Nummer, Anfang, Ende, Länge, Richtung nach außen
    e = 0
    for ri, q in enumerate(h[7]):
        r = ring(q); n = len(r); ar = sum(r[k - 1][0] * r[k][1] - r[k][0] * r[k - 1][1] for k in range(n)); s = 1 if (ar > 0) == (ri == 0) else -1
        for k in range(n):
            a, b = r[k], r[(k + 1) % n]; l = math.dist(a, b); yield e, a, b, l, ((b[1] - a[1]) / l * s, (a[0] - b[0]) / l * s) if l else (0, 0); e += 1
def abstand(P, S):                                     # Abstand vieler Punkte zu vielen Strecken
    a, d = S[:, :2], S[:, 2:] - S[:, :2]; w = P[:, None] - a[None]; t = np.clip((w * d[None]).sum(2) / ((d * d).sum(1) + 1e-9), 0, 1); return np.hypot(*np.moveaxis(w - d[None] * t[..., None], 2, 0))

if __name__ == '__main__':
    H = json.load(open(REPO + 'haeuser.json')); K = json.load(open(REPO + 'kiez.json')); P = [poly(h[7]) for h in H]; T = STRtree(P); Z = collections.Counter(); neu = set()
    # ---- 1. Brandwände ohne Nachbarn
    for i, h in enumerate(H):
        pw = {h[8][k]: (h[8][k + 1], h[8][k + 2]) for k in range(0, len(h[8]), 3)}; frei = []
        if len(h) > 12: h[12] = []
        for e, a, b, l, o in kanten(h):
            if e not in pw or l < .25: continue
            m = LineString([a, b]); ox, oy = o; vor = LineString([(a[0] + ox * .3, a[1] + oy * .3), (b[0] + ox * .3, b[1] + oy * .3)])
            nb = [int(j) for j in T.query(vor.buffer(.4)) if j != i and (H[j][3] > 0)]; iv = []
            for j in nb:
                g = vor.intersection(P[j].buffer(.12, join_style=2))
                for s in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])):
                    if s.is_empty or s.geom_type != 'LineString': continue
                    t = sorted((q[0] - a[0]) * (b[0] - a[0]) / l / l + (q[1] - a[1]) * (b[1] - a[1]) / l / l for q in s.coords); iv.append((max(0, t[0]), min(1, t[-1]), j))
            iv.sort(); t = 0; off = []
            for s0, s1, j in iv:
                if s0 > t: off.append((t, s0))
                t = max(t, s1)
            if t < 1: off.append((t, 1))
            off = [(s, u) for s, u in off if (u - s) * l > .22]; L = sum(u - s for s, u in off) * l
            if iv:                                     # der Nachbar ist niedriger als vermerkt: Wand bis zu ihm herunter
                e1, r1 = min(H[j][3] for *_, j in iv), min(H[j][4] for *_, j in iv)
                if e1 < pw[e][0] - 3: Z['tiefer gezogen'] += 1; pw[e] = (e1, min(r1, pw[e][1]))
            if not off: continue
            if L > .6 * l or (L > 6 and L > .4 * l): del pw[e]; neu.add(i); Z['ganze Wand zurück'] += 1; Z['m ganze Wand'] += l
            else:
                for s, u in off: frei += [e, round(s * 1000), round(u * 1000)]
                Z['Stück zurück'] += len(off); Z['m Stück'] += L
        h[8] = [v for e in sorted(pw) for v in (e, *pw[e])]
        if frei:
            while len(h) < 12: h.append(0)
            h[12:] = [frei]
        elif len(h) > 12: h.pop()
        if len(h) == 12 and not h[11]: h.pop()
    # ---- 2. Dächer
    for i, h in enumerate(H):
        E, R, D = h[3] / 10, h[4] / 10, h[5] / 10; F = P[i]
        if not D:                                      # flach: eigene saubere Fläche nur, wenn der Umriss selbst nicht richtig zerfällt
            rs = [ring(q) for q in h[7]]; h[9], h[10] = [], []
            if abs(tflaeche(rs) - F.area) > .5: h[9] = [[ints(r) for r in p] for p in sauber(F)]; Z['Flachdach geheilt'] += 1
            continue
        ps = set(h[8][::3]); S = [(*a, *b) for e, a, b, l, o in kanten(h) if e not in ps and l > .05]
        if not S: continue
        FL = MultiLineString([((x[0], x[1]), (x[2], x[3])) for x in S]); top = unary_union([poly(t) for t in h[9]]); d = D
        if i in neu or not h[9]:
            Z['Dach neu'] += 1; d = max(D, 5.) if D < 5 and i in neu else D
            while d >= 1.2:
                top = F.difference(FL.buffer(d, quad_segs=3))
                if top.area > .22 * F.area: break
                d *= .8
            top = unary_union([t for t in polys(top) if t.area > 2]).simplify(.15)
            if top.is_empty: h[4], h[5], h[9], h[10] = h[3], 0, [], []; rs = [ring(q) for q in h[7]]; Z['Dach jetzt flach'] += 1; h[9] = [[ints(r) for r in p] for p in sauber(F)] if abs(tflaeche(rs) - F.area) > .5 else []; continue
            h[5] = int(round(d * 10)); d = h[5] / 10
        band = F.difference(top); tops = sauber(top); bands = sauber(band); SA = np.array(S)
        # sitzt die Fläche dort, wo sie soll? Mulde = Dreiecke, die flach auf Traufhöhe über einem schmalen Flügel liegen
        mulde = 0
        for rs in bands:
            v, f = dreiecke(rs)
            if not len(f): continue
            hv = np.minimum(1, abstand(v, SA).min(1) / d); m = v[f].mean(1); ist = hv[f].mean(1); soll = np.minimum(1, abstand(m, SA).min(1) / d); x, y, z = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
            fl = np.abs((y[:, 0] - x[:, 0]) * (z[:, 1] - x[:, 1]) - (z[:, 0] - x[:, 0]) * (y[:, 1] - x[:, 1])) / 2; mulde += float((np.abs(soll - ist) * fl).sum()) * (R - E)
        if mulde > 14:
            Z['First ergänzt'] += 1; pt = []; wer = []
            for k, (x0, y0, x1, y1) in enumerate(S):
                l = math.dist((x0, y0), (x1, y1)); n = max(1, round(l / .9))
                for q in range(n): t = (q + .5) / n; pt.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)); wer.append(k)
            pt = np.array(pt); V = shapely.voronoi_polygons(MultiPoint(pt), extend_to=F.envelope.buffer(5), ordered=True) if len({tuple(np.round(q, 6)) for q in pt}) == len(pt) > 1 else None
            if V is not None:
                z = collections.defaultdict(list)
                for g, k in zip(V.geoms, wer): z[k].append(g)
                c = [q for k in z for q in polys(unary_union(z[k]).intersection(band)) if q.area > .05]
                try: c = [q for g in shapely.coverage_simplify(c, .5, simplify_boundary=False) for q in polys(g)] if len(c) > 1 else c
                except Exception: pass
                b2 = [rs for q in c for rs in sauber(q)]
                if b2 and abs(sum(tflaeche(r) for r in b2) - band.area) < .06 * band.area + 1: bands = b2
                else: Z['First verworfen'] += 1
        h[9] = [[ints(r) for r in p] for p in tops]; h[10] = [[ints(r) for r in p] for p in bands]
        if abs(sum(tflaeche(r) for r in tops + bands) - F.area) > max(1, .02 * F.area): Z['Dach ungenau'] += 1
    json.dump(H, open(REPO + 'haeuser.json', 'w'), separators=(',', ':')); print({k: round(v) for k, v in Z.items()})

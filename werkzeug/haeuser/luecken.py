"""Prüft jede Straßenfront des Spiels gegen das Kataster: alle 2 m ein Strahl von der Straßenmitte nach beiden Seiten.
Steht dort in Wirklichkeit ein Haus (ALKIS) und im Spiel keines, ist das eine Lücke; ist das Haus im Spiel nur noch eine dünne Scheibe,
zählt es als dünn. Aufruf: python3 luecken.py [liste.json]   (Ausgabe: Summen, die größten Lücken, optional alle als JSON)"""
import json, sys, collections, os
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import make_valid, STRtree

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '')
m = json.load(open(ROOT + 'map.json')); H = json.load(open(ROOT + 'haeuser.json')); L = json.load(open(ROOT + 'werkzeug/kiez/lage.json'))
Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off'))
dec = lambda w: np.array(w, float).reshape(-1, 2) / 10
ring = lambda v: np.array(v, float).reshape(-1, 2).cumsum(0) / 10
N = dec(m['nodes']); play = box(-1350, -1470, 1350, 1460)

def polygons():
    """Häuser laut Kataster in Spielkoordinaten: (Umriss, Eigenschaften)"""
    out = []
    for ft in json.load(open('/tmp/geo2/alkis.json'))['features']:
        pr = ft['properties']
        if pr.get('bezeich') != 'AX_Gebaeude' or pr.get('bezofl') or pr.get('bezgfk') in ('Tiefgarage', 'Umformer'): continue
        g = ft['geometry']
        for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
            p = make_valid(Polygon((np.array(poly[0])[:, :2] - c0) @ Ri.T + off, [(np.array(h)[:, :2] - c0) @ Ri.T + off for h in poly[1:]]))
            if p.geom_type == 'Polygon' and p.area >= 30 and p.intersects(play): out.append((p, pr))
    return out

def streets(): return unary_union([LineString(N[st[5]]).buffer(st[2] + st[3], quad_segs=6) for st in m['st'] if len(st[5]) > 1])

def scan(real, game, STEP=2.0, REACH=8.0):
    """real, game: Listen von Umrissen. Ergebnis: Läufe [Straße, x, y, Länge, Art, Nummern der echten Häuser, Nummer der Straße, Seite]"""
    rt, gt = STRtree(real), STRtree(game); S = streets(); shapely.prepare(S); runs = []; tot = collections.Counter()
    for si, st in enumerate(m['st']):
        w = st[2] + st[3]; p = N[st[5]]
        for sd in (1, -1):
            cur = None
            for a, b in zip(p[:-1], p[1:]):
                l = np.hypot(*(b - a))
                if l < 1: continue
                d = (b - a) / l; n = np.array([-d[1], d[0]]) * sd
                for t in np.arange(1, l, STEP):
                    c = a + d * t; e = c + n * (w + .6)
                    kind = None; ids = []
                    if play.contains(Point(c)) and not S.contains(Point(e)):
                        ray = LineString([c + n * 3, c + n * (w + REACH)])
                        ids = [int(j) for j in rt.query(ray, predicate='intersects')]
                        if ids:
                            tot['echt'] += STEP; far = LineString([c + n * 3, c + n * (w + 22)])
                            gd = sum(far.intersection(game[j]).length for j in gt.query(far, predicate='intersects'))
                            near = len(gt.query(LineString([c + n * 3, c + n * (w + REACH + 2)]), predicate='intersects')); rd = sum(LineString([c + n * 3, c + n * (w + 22)]).intersection(real[j]).length for j in rt.query(far, predicate='intersects'))
                            if not near: kind = 'leer'
                            elif gd < 5 and rd > 8: kind = 'dünn'
                    if kind:
                        tot[kind] += STEP
                        if cur and cur[4] == kind and np.hypot(e[0] - cur[6][0], e[1] - cur[6][1]) < 5: cur[3] += STEP; cur[5].update(ids); cur[6] = e
                        else: cur = [m['names'][st[0]], round(e[0]), round(e[1]), STEP, kind, set(ids), e, si, sd]; runs.append(cur)
                    elif cur and np.hypot(e[0] - cur[6][0], e[1] - cur[6][1]) > 5: cur = None
    return [r[:5] + [sorted(r[5]), r[7], r[8]] for r in runs if r[3] >= 4], tot

if __name__ == '__main__':
    R = polygons(); real = [p for p, _ in R]
    game = [make_valid(Polygon(ring(h[7][0]), [ring(r) for r in h[7][1:]])) for h in H] + [make_valid(Polygon(dec(b['w'][0]))) for b in m['blocks'] if b['t'] == 2] + [make_valid(Polygon(dec(s['r']))) for s in m['spec']]
    runs, tot = scan(real, game)
    runs.sort(key=lambda r: -r[3]); print({k: round(v) for k, v in tot.items()}, 'Läufe', len(runs), collections.Counter(r[4] for r in runs))
    for r in runs[:45]: print(r[:5], [R[i][1].get('bezgfk') for i in r[5]][:3])
    if len(sys.argv) > 1: json.dump(runs, open(sys.argv[1], 'w'))

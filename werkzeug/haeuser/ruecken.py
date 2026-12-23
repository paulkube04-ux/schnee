"""Häuser hinter den Gehweg rücken: Die Straßen des Spiels sind breiter als die echten (und ihre Mittellinie liegt nicht überall genau),
deshalb hat das Freischneiden der Straße manche Vorderhäuser ganz oder bis auf eine dünne Scheibe weggenommen. Für jede Lücke, die
luecken.py findet, kommt das echte Haus wieder, gleiche Breite und Geschosse, aber mit der Front an der Hinterkante des Gehwegs.
Dünne Scheiben werden nach hinten auf normale Tiefe ergänzt. Aufruf: python3 ruecken.py N0   (N0 = Zahl der Häuser davor, 13355)"""
import json, sys, collections
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point
from shapely.affinity import translate
from shapely.ops import unary_union, substring
from shapely import make_valid, STRtree
import luecken as lu
from bauen import bauen, clean, polys_of

H = json.load(open(lu.ROOT + 'haeuser.json')); N0 = int(sys.argv[1]) if len(sys.argv) > 1 else len(H); H = H[:N0]; m = lu.m
old = [make_valid(Polygon(lu.ring(h[7][0]), [lu.ring(r) for r in h[7][1:]])) for h in H]
fixed = [make_valid(Polygon(lu.dec(b['w'][0]))) for b in m['blocks'] if b['t'] == 2] + [make_valid(Polygon(lu.dec(s['r']))) for s in m['spec']]
R = lu.polygons(); real = [p for p, _ in R]; S = lu.streets(); shapely.prepare(S)
runs, tot = lu.scan(real, old + fixed); print('vorher', dict(tot), len(runs))
rail = unary_union([make_valid(Polygon(lu.dec(r))) for r in m['rail']]); LM = [Point(l['p'][0] / 10, l['p'][1] / 10) for l in m['lm']]
sport = [make_valid(Polygon(lu.dec(a['r']))) for a in m['areas'] if a['k'] == 'S']
block = unary_union([f.buffer(1.5) for f in fixed] + [rail.buffer(2)] + sport + [p.buffer(26) for p in LM])
otree = STRtree(old); why = collections.Counter(); new = []; done = unary_union([]); used = set()
DEPTH = 11.5; LN = [LineString(lu.N[st[5]]) for st in m['st']]; ltree = STRtree(LN)
nur = lambda g: shapely.set_precision(unary_union(polys_of(make_valid(g))), .05)      # only areas, on a 5 cm grid
for name, x, y, ln, kind, ids, si, sd in sorted(runs, key=lambda r: -r[3]):
    st = m['st'][si]; w = st[2] + st[3]; line = LineString(lu.N[st[5]]); near = line.project(Point(x, y))
    for j in ids:
        p, pr = R[j]; fk = pr.get('bezgfk') or ''
        if (pr.get('aog') or 1) < 2 or any(k in fk for k in ('Kirche', 'Garage', 'Schienen', 'bahnhof', 'Sport', 'Friedhof', 'Kapelle')): why[fk or 'niedrig'] += 1; continue
        # the part of the real house that stands along this side of the street, and its stretch of the street
        side = line.buffer(sd * (w + 14), single_sided=True, join_style=2); q = p.intersection(side)
        if q.is_empty or q.area < 15: continue
        s = [line.project(Point(c)) for g in polys_of(q) for c in g.exterior.coords]; s0, s1 = min(s), max(s)
        if s1 - s0 < 3: continue
        cut = substring(line, s0, s1)
        if cut.geom_type != 'LineString': continue
        band = make_valid(cut.buffer(sd * (w + .05 + DEPTH), single_sided=True, join_style=2)).difference(cut.buffer(w + .05, cap_style=2)).difference(S).difference(block)
        # only where the real block of houses is or was: the front row moved back, never out into a yard entrance or a park
        a0, a1 = (np.array(cut.interpolate(f, normalized=True).coords[0]) for f in (.3, .7)); u = (a1 - a0) / max(np.hypot(*(a1 - a0)), .01); n = np.array([-u[1], u[0]]) * sd
        band = band.intersection(unary_union([translate(p, *(n * t)) for t in np.arange(0, w + 8, 1.5)]).buffer(.8))
        for k in ltree.query(p.buffer(45)):                                   # never nearer to a side street than the real house stands
            if k != si and 3 < (dd := p.distance(LN[k])) < 45: band = band.difference(LN[k].buffer(dd - .1))
        nb = [int(i) for i in otree.query(band, predicate='intersects')]
        thin = [i for i in nb if i not in used and H[i][1] in (0, 1) and old[i].area < 5.5 * (s1 - s0) and old[i].intersection(band).area > .7 * old[i].area and old[i].distance(S) < 1.5]
        thin.sort(key=lambda i: -old[i].area); keep = thin[0] if thin else None
        band = band.difference(unary_union([old[i] for i in nb if i != keep]).buffer(.03)).difference(done)
        if keep is not None: band = unary_union([band.buffer(.05), old[keep].buffer(.05)]).buffer(-.05)
        band = nur(band)
        parts = [clean(g) for g in polys_of(nur(band.buffer(-1.6).buffer(1.6, join_style=2)).intersection(band, grid_size=.05))]
        parts = [g for g in parts if g is not None and not g.is_empty and g.area >= 25 and g.distance(S) < 1.5]
        if not parts: why['kein Platz'] += 1; continue
        for k, g in enumerate(sorted(parts, key=lambda g: -g.area)):
            d = dict(poly=g, aog=pr.get('aog'), real=j)
            if keep is not None and k == 0: d['fest'] = keep; used.add(keep)
            new.append(d); done = done.union(g.buffer(.03)); why['ergänzt' if 'fest' in d else 'neu'] += 1
print(dict(why)); H = bauen(H, old, new)
json.dump(H, open(lu.ROOT + 'haeuser.json', 'w'), separators=(',', ':')); print('haeuser.json', N0, '->', len(H))
game = [make_valid(Polygon(lu.ring(h[7][0]), [lu.ring(r) for r in h[7][1:]])) for h in H] + fixed
runs, tot = lu.scan(real, game); print('nachher', dict(tot), len(runs)); runs.sort(key=lambda r: -r[3])
for r in runs[:25]: print(r[:5], [(R[i][1].get('bezgfk'), R[i][1].get('aog')) for i in r[5]][:3])

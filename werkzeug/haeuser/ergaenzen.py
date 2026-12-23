"""Letzter Abgleich mit dem Kataster: Teile echter Häuser, die im Spiel fehlen, obwohl neben Straße, Gehweg, Gleisen und Nachbarhäusern
Platz dafür ist (mindestens 45 m² und 5 m tief), werden ergänzt. Aufruf: python3 ergaenzen.py [-n = nur zeigen]"""
import json, sys, collections
import shapely
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
from shapely import make_valid, STRtree
import luecken as lu
from bauen import bauen, clean, polys_of

H = json.load(open(lu.ROOT + 'haeuser.json')); N0 = len(H); m = lu.m
old = [make_valid(Polygon(lu.ring(h[7][0]), [lu.ring(r) for r in h[7][1:]])) for h in H]; tree = STRtree(old)
rail = unary_union([make_valid(Polygon(lu.dec(r))) for r in m['rail']])
fixed = [make_valid(Polygon(lu.dec(b['w'][0]))) for b in m['blocks'] if b['t'] == 2] + [make_valid(Polygon(lu.dec(s['r']))) for s in m['spec']]
sport = [make_valid(Polygon(lu.dec(a['r']))) for a in m['areas'] if a['k'] == 'S']
S = lu.streets(); shapely.prepare(S)
frei = unary_union([S.buffer(.1), rail.buffer(2)] + [f.buffer(1.5) for f in fixed] + sport + [Point(l['p'][0] / 10, l['p'][1] / 10).buffer(24) for l in m['lm']])
shapely.prepare(frei); new = []; why = collections.Counter(); done = Polygon()
for p, pr in sorted(lu.polygons(), key=lambda q: -q[0].area):
    fk = pr.get('bezgfk') or ''
    if p.area < 45 or not lu.play.contains(p.centroid): continue
    g = unary_union([old[j] for j in tree.query(p.buffer(.1))])
    if p.intersection(g).area > .95 * p.area: continue
    q = p.difference(frei).difference(g.buffer(.04)).difference(done); q = q.buffer(-2.4).buffer(2.4, join_style=2).intersection(q)
    teile = [t for t in (clean(t) for t in polys_of(make_valid(q))) if t is not None and not t.is_empty and t.area >= 45]
    if teile and any(k in fk for k in ('Kirche', 'Schienen', 'bahnhof', 'Sport', 'Friedhof', 'Kapelle', 'Museum', 'Einkaufs', 'Veranstaltung')): why[fk] += 1; continue
    for t in teile:
        why['neu'] += 1; new.append(dict(poly=t, aog=pr.get('aog'))); done = done.union(t.buffer(.04))
        print(round(t.area), 'von', round(p.area), 'm² bei', round(t.centroid.x), round(t.centroid.y), 'Abstand Straße', round(t.distance(S), 1), pr.get('aog'), fk)
print(dict(why))
if '-n' not in sys.argv and new: json.dump(bauen(H, old, new), open(lu.ROOT + 'haeuser.json', 'w'), separators=(',', ':')); print('haeuser.json', N0, '->', len(H))

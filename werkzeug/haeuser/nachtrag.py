"""Nachtrag: echte Häuser, die in haeuser.json fehlen, weil sie außerhalb der alten Blockumrisse stehen (rund 480 Stück,
viele davon ganze Häuserzeilen direkt an der Straße). Grundriss und Geschosse aus ALKIS, Höhe aus ALKIS (hoh) oder aus den Geschossen,
Dachfarbe aus dem TrueDOP. Die neuen Häuser werden hinten angehängt, die Nummern der alten bleiben gleich (kiez.json hängt daran).
Aufruf: python3 nachtrag.py N0   (N0 = Zahl der Häuser vor dem Nachtrag, 12903; so lässt sich das Skript wiederholen)"""
import json, sys, collections
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid
from bauen import bauen, clean, polys_of

ROOT = '/home/user/schnee/'; SCALE = 0.8
m = json.load(open(ROOT + 'map.json')); H = json.load(open(ROOT + 'haeuser.json'))
N0 = int(sys.argv[1]) if len(sys.argv) > 1 else len(H); H = H[:N0]
L = json.load(open(ROOT + 'werkzeug/kiez/lage.json')); Ri = np.array(L['Ri']); c0 = np.array(L['c0']); off = np.array(L['off']); Rm = np.linalg.inv(Ri)
dec = lambda w: np.array(w, float).reshape(-1, 2) / 10
def ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v).reshape(-1, 2) / 10
old = []
for h in H:
    rs = [ring(r) for r in h[7]]
    p = make_valid(Polygon(rs[0], rs[1:])); old.append(p)
otree = STRtree(old)

# ---- where nothing is added: the hand-built places of the game, the brick blocks that stay old, the game's own churches, streets and pavements
specs = [make_valid(Polygon(dec(s['r']))).buffer(8) for s in m['spec']]
keep = [make_valid(Polygon(dec(b['w'][0]))) for b in m['blocks'] if b['t'] == 2]
LM = [Point(l['p'][0] / 10, l['p'][1] / 10) for l in m['lm']]
N = np.array(m['nodes']).reshape(-1, 2) / 10
street = unary_union([LineString(N[st[5]]).buffer(st[2] + st[3], quad_segs=6) for st in m['st'] if len(st[5]) > 1])
rail = unary_union([make_valid(Polygon(dec(r))) for r in m['rail']]) if m.get('rail') else Polygon()
play = box(-1350, -1470, 1350, 1460)
sport = [make_valid(Polygon(dec(a['r']))) for a in m['areas'] if a['k'] == 'S']      # stadium, sports park: the game builds these by hand

A = json.load(open('/tmp/geo2/alkis.json')); new = []; why = collections.Counter(); lost = collections.Counter()
for ft in A['features']:
    pr = ft['properties']
    if pr.get('bezeich') != 'AX_Gebaeude' or pr.get('bezofl'): continue
    if pr.get('bezgfk') in ('Tiefgarage', 'Umformer'): continue
    g = ft['geometry']; cs = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in cs:
        p = make_valid(Polygon((np.array(poly[0])[:, :2] - c0) @ Ri.T + off, [(np.array(h)[:, :2] - c0) @ Ri.T + off for h in poly[1:]]))
        if p.geom_type != 'Polygon' or p.area < 20 or not p.intersects(play): continue
        nb = list(otree.query(p))
        if sum(p.intersection(old[j]).area for j in nb) > 0.3 * p.area: continue
        if any(s.intersects(p) for s in specs): why['spec'] += 1; lost['spec'] += p.area; continue
        if any(k.intersection(p).area > 0.3 * p.area for k in keep): why['alt'] += 1; continue
        if any(p.distance(q) < 30 for q in LM): why['wahrzeichen'] += 1; continue
        if p.intersection(rail).area > 0.2 * p.area: why['bahn'] += 1; continue
        if 'Sportplatz' in (pr.get('bezgfk') or '') or any(g.contains(p.representative_point()) for g in sport): why['sport'] += 1; continue
        q = p.difference(street); lost['strasse'] += p.area - q.area; lost['alle'] += p.area
        if nb: q = q.difference(unary_union([old[j] for j in nb]).buffer(0.03))
        for gq in polys_of(q):
            gq = gq.buffer(-0.6).buffer(0.6, join_style=2)          # slivers left over from the cut go
            for gg in polys_of(gq):
                gg = clean(gg)
                if gg is None or gg.is_empty or gg.area < 20: continue
                new.append(dict(poly=gg, aog=pr.get('aog'), hoh=pr.get('hoh'), fk=pr.get('bezgfk') or ''))
print('new houses', len(new), 'area', round(sum(h['poly'].area for h in new)), dict(why), {k: round(v) for k, v in lost.items()})

H = bauen(H, old, new)
json.dump(H, open(ROOT + 'haeuser.json', 'w'), separators=(',', ':'))
print('haeuser.json', N0, '->', len(H))

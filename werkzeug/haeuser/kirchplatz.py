"""Häuser neben der Elias- und der Herz-Jesu-Kirche. Früher blieb rund um die Einheitskirchen alles frei (24 bis 30 m), neben den neu gebauten Kirchen
klafften deshalb Lücken in der Häuserzeile. Umrisse aus dem 3D-Stadtmodell (LoD2), an der Straße auf die Gehwegkante des Spiels zurückgesetzt.
Aufruf: python3 kirchplatz.py N0   (N0 = Zahl der Häuser davor, 13539; so lässt sich das Skript wiederholen), danach heilen.py und fugen.py"""
import json, sys
import numpy as np
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid
from bauen import bauen, clean, polys_of, ROOT

# Umriss, Geschosse, Fassadenfarbe (Straßenfotos), Baualter und Fassadenart wie in kiez.json
NEU = [([(279.7, -15.3), (286.5, 2.4), (300.2, -3.0), (298.8, -6.4), (296.9, -5.7), (291.5, -19.9)], 5, 0xe0b84a),       # gelbes Eckhaus südlich der Eliaskirche
       ([(295.4, 25.4), (302.1, 42.6), (314.5, 37.7), (312.9, 33.6), (307.8, 20.7)], 4, 0xc3bab0),                        # Pfarrhaus nördlich davon
       ([(-543.9, -1088.3), (-529.4, -1095.7), (-533.4, -1103.7), (-547.6, -1096.4)], 4, 0xa89a80)]                       # Pfarrhaus an der Herz-Jesu-Kirche
m = json.load(open(ROOT + 'map.json')); H = json.load(open(ROOT + 'haeuser.json')); K = json.load(open(ROOT + 'kiez.json'))
N0 = int(sys.argv[1]) if len(sys.argv) > 1 else len(H); H = H[:N0]
def ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v).reshape(-1, 2) / 10
old = [make_valid(Polygon(ring(h[7][0]), [ring(r) for r in h[7][1:]])) for h in H]; T = STRtree(old)
N = np.array(m['nodes']).reshape(-1, 2) / 10
street = unary_union([LineString(N[s[5]]).buffer(s[2] + s[3], quad_segs=6) for s in m['st'] if len(s[5]) > 1])
new = []; farbe = []
for P, fl, col in NEU:
    p = Polygon(P).difference(street); nb = [old[j] for j in T.query(p)]
    if nb: p = p.difference(unary_union(nb).buffer(.03))
    p = max(polys_of(p.buffer(-.6).buffer(.6, join_style=2)), key=lambda q: q.area); p = clean(p); print(round(p.area), list(p.exterior.coords))
    new.append(dict(poly=p, aog=fl)); farbe.append(col)
H = bauen(H, old, new)
json.dump(H, open(ROOT + 'haeuser.json', 'w'), separators=(',', ':'))
K['farbe'] = K['farbe'][:N0] + farbe; K['alter'] = K['alter'][:N0] + '0' * len(new); K['stil'] = K['stil'][:N0] + '0' * len(new)
json.dump(K, open(ROOT + 'kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(N0, '->', len(H), [h[:7] for h in H[N0:]])

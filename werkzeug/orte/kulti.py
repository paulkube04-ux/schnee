"""Zerlegt die Kulturbrauerei (ein einziger Umriss in map.json) in ihre echten Häuser. Aufruf: python3 werkzeug/orte/kulti.py  -> gibt die Liste KUTEILE für index.html aus.
Lage der Häuser: OpenStreetMap (ODbL), Höhen: Oberflächenmodell bDOM 2026, Geoportal Berlin (dl-de/zero-2.0), im Spiel wie überall 80 % der echten Höhe.
Jeder Teil: Name, Schnittfläche, Höhe der Wand, Dach (f flach, tx/ty Tonne, gx/gy First längs x/y), Höhe des Dachs, Wand (g gelber, r roter, b brauner Backstein, w Putz), Geschosse."""
import json, os
from shapely.geometry import Polygon, MultiPolygon, box
from shapely.ops import unary_union
HIER = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(HIER + '/../../map.json'))
G = Polygon([(b['w'][0][i] / 10, b['w'][0][i + 1] / 10) for b in D['blocks'] if b.get('n') == 'Kulturbrauerei' and len(b['w'][0]) > 90 for i in range(0, len(b['w'][0]), 2)])
P = lambda *p: Polygon(list(zip(p[0::2], p[1::2]))); B = lambda x0, y0, x1, y1: box(x0, y0, x1, y1)
TEILE = [                                                                  # der Reihe nach ausgeschnitten: was oben steht, geht vor
    ('sudturm', B(-328, -238.6, -319.9, -231.4), 17.6, 'f', 0, 'b', 5), ('erker', B(-326, -241, -320, -238.3), 8.6, 'f', 0, 'b', 2), ('sudhaus', B(-328, -239, -308, -204), 13.6, 'ty', 2.6, 'w', 4),
    ('gang', B(-309.4, -221, -303.5, -204), 5.6, 'f', 0, 'g', 2), ('bruecke', B(-303.6, -221, -291.1, -204), 11, 'f', 0, 'g', 3),
    ('ecktuerm', B(-230.6, -226, -220, -216.4), 13.4, 'f', 0, 'g', 4), ('kinotuerm', B(-283.6, -229, -278.8, -224.4), 12.4, 'f', 0, 'g', 3),
    ('kinohoch', B(-284.4, -204.2, -258.6, -194.3), 14, 'f', 0, 'g', 4), ('kino', B(-296, -245, -215, -194.3), 11.8, 'f', 0, 'g', 3),
    ('tonne1', P(-293, -159.2, -262.8, -158.9, -262.8, -176.6, -293, -177), 11.2, 'tx', 2.7, 'r', 3), ('tonne2', P(-293, -177, -262.8, -176.6, -262.8, -194.4, -293, -194.6), 11.2, 'tx', 2.7, 'r', 3),
    ('gasse', B(-262.8, -194.4, -257.4, -158.5), 13.6, 'f', 0, 'r', 4), ('tonne3', P(-257.4, -158.5, -239.6, -158.4, -239.6, -176.6, -257.4, -176.6), 11, 'tx', 2.5, 'g', 3), ('tonne4', P(-257.4, -176.6, -236.4, -176.6, -236.4, -194.4, -257.4, -194.4), 11, 'tx', 2.5, 'g', 3),
    ('saum', B(-240, -194.4, -225, -158.3), 10.4, 'f', 0, 'g', 3),
    ('tuerm3', B(-292, -160, -287.7, -153.9), 11.2, 'f', 0, 'r', 3), ('glashaus', B(-289, -160, -269.6, -145), 11, 'f', 0, 'r', 3), ('wasserturm', B(-269.7, -160, -256, -151.8), 15.6, 'f', 0, 'r', 4),
    ('pyramide', P(-288, -88.6, -279.6, -86.4, -277, -97.6, -285, -99.6), 8.8, 'f', 0, 'r', 3), ('lager', P(-288, -88, -282, -84.2, -255, -77.6, -252, -90.9, -270, -95.6, -285, -99.6), 10.8, 'f', 0, 'r', 3),
    ('ladehalle', P(-279, -108.4, -276, -90, -263.6, -94.2, -247.4, -157, -262, -160, -272, -146), 5, 'f', 0, 'r', 2), ('museum', P(-263.8, -92, -250, -88, -236, -160, -250, -160), 9, 'f', 0, 'g', 2),
    ('zelt1', P(-286.7, -51.2, -282, -50, -280.8, -54.6, -285.6, -55.9), 6.8, 'f', 0, 'r', 2), ('zelt2', P(-284.2, -66.2, -279.8, -65, -278.6, -69.4, -283, -70.6), 6.8, 'f', 0, 'r', 2),
    ('kopf', P(-296, -13, -270, -8, -268, -31.2, -289.9, -36.2, -293.4, -28), 11, 'f', 0, 'g', 3), ('stall', P(-315.4, -38.4, -311.6, -35.4, -307.2, -41.6, -311.4, -46, -315.4, -46), 9.6, 'f', 0, 'r', 3),
    ('garage', P(-318, -31, -304, -14, -290.6, -14, -290, -30, -298, -29.3, -307, -43, -312, -45), 9.4, 'f', 0, 'r', 3), ('vorbau', B(-309, -21, -294, -9), 2.6, 'f', 0, 'r', 1),
    ('ostbau', P(-296, -30, -266, -30, -254, -86, -290, -90, -290, -60), 6.4, 'f', 0, 'r', 2),
    ('nord1', B(-340, -39.6, -310, -19), 9, 'f', 0, 'r', 3), ('schuppen', B(-338, -58.5, -330, -48.9), 3.4, 'f', 0, 'r', 1), ('nord2', B(-340, -49.5, -309, -39.6), 7.6, 'f', 0, 'r', 2),
    ('zelt3', B(-338.4, -79.4, -333.9, -74.8), 9.2, 'f', 0, 'r', 3), ('west', B(-343, -97.3, -333, -57), 8.8, 'f', 0, 'r', 3),
    ('ramba', B(-327, -78.9, -306, -60), 8, 'gy', 1.6, 'r', 2), ('riegel', B(-337.5, -106, -317.9, -96.2), 9.6, 'f', 0, 'r', 3), ('kantine', B(-326, -121.5, -304.6, -78), 7, 'f', 0, 'r', 2),
    ('maschinen', B(-326, -135, -303, -121.5), 6.8, 'tx', 2.4, 'r', 2), ('kesselost', B(-310.2, -162, -303, -135), 16.2, 'f', 0, 'r', 4), ('kessel', B(-323.9, -161, -310, -135), 13.6, 'f', 0, 'r', 4),
    ('hofhaus', B(-337, -161.2, -323.5, -136), 13, 'f', 0, 'g', 4), ('steg', B(-322.6, -164.6, -303, -160.2), 14.4, 'f', 0, 'g', 4), ('terrasse', B(-322.6, -180, -302, -164.6), 11.4, 'f', 0, 'g', 3),
    ('uhrhaus', B(-341.4, -180, -322.5, -160), 18, 'f', 0, 'g', 5), ('annex', B(-383, -219, -347, -206.6), 7.6, 'f', 0, 'g', 2), ('ecke', B(-351, -183, -341, -177.6), 10.4, 'f', 0, 'g', 3),
    ('flasche', B(-384, -207, -341, -181.8), 11.6, 'gx', 1.7, 'g', 3), ('rewe', B(-384, -183, -341, -160), 12.4, 'f', 0, 'g', 3)]
rest = G; aus = []
for n, c, h, d, r, w, f in TEILE:
    t = rest.intersection(c); rest = rest.difference(c)
    for q in (t.geoms if isinstance(t, MultiPolygon) or t.geom_type == 'GeometryCollection' else [t]):
        if q.geom_type != 'Polygon' or q.area < 2: continue
        q = q.buffer(-.06, join_style=2).buffer(.06, join_style=2).simplify(.12); q = max(q.geoms, key=lambda a: a.area) if isinstance(q, MultiPolygon) else q; k = [(round(x * 10), round(y * 10)) for x, y in list(q.exterior.coords)[:-1]]
        if Polygon(k).exterior.is_ccw is False: k = k[::-1]
        aus.append([n, h, d, r, w, f, [v for p in k for v in p]])
if __name__ == '__main__':
    print('const KUTEILE = ' + json.dumps(aus, separators=(',', ':')).replace('"', "'") + ';')
    import sys; print('Fläche', round(G.area), 'Rest', round(rest.area, 1), 'Teile', len(aus), 'Ecken', sum(len(a[6]) // 2 for a in aus), file=sys.stderr)
    if rest.area > 1: print([(round(q.area, 1), [round(v, 1) for v in q.bounds]) for q in getattr(rest, 'geoms', [rest])], file=sys.stderr)

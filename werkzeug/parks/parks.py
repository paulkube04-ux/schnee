#!/usr/bin/env python3
"""Parks und Plätze: was der Karte dort fehlt oder falsch liegt. Schreibt den Schlüssel "pk" in kiez.json.
   python3 parks.py <anlagenbaeume.json aus dem Geoportal, siehe ../kiez/holen.sh>
   t    Bäume aus dem Anlagenkataster, die in der Karte fehlen: x, y (dm), Schlüssel aus Gattung, Höhe, Krone wie "tn"
   f    Flächen von Hand nach dem Luftbild 2025: [Farbe, Haftung (0 Gras, 1 Pflaster, 2 Sand), Ring]
   w    Wege: [Art, Breite, Linie] wie osm.path
   z    Hecken und Zäune: [Art, Linie] wie zaun
   b    Bäume der Karte, die in einem der Bauwerke stünden: bleiben weg
   weg  Flächen der Karte, die es so nicht gibt: Ebene -> Nummern
Alle Lagen in Spielmetern (y nach Norden), im Luftbild (Geoportal Berlin, dl-de/zero-2.0) gemessen. Die Bauwerke dazu stehen in index.html (Block "parks")."""
import json, sys, os, math
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'
M = json.load(open(ROOT + 'map.json')); K = json.load(open(ROOT + 'kiez.json')); H = json.load(open(ROOT + 'haeuser.json')); L = json.load(open(ROOT + 'werkzeug/kiez/lage.json'))
Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off')); tf = lambda p: (np.asarray(p, float)[..., :2] - c0) @ Ri.T + off
N = np.array(M['nodes'], float).reshape(-1, 2) / 10
kreis = lambda x, y, r, n=20: [(x + r * math.cos(i / n * math.tau), y + r * math.sin(i / n * math.tau)) for i in range(n)]
zu = lambda r: list(r) + [r[0]]

PFLASTER, PLATTEN, KIES, SAND, WIESE, BEET, ROT, WEIN = '#64646e', '#71737c', '#7d776a', '#9c875a', '#3b6c46', '#21382b', '#7a4a44', '#4d4a38'
F, WG, Z = [], [], []
fl = lambda farbe, haft, ring: F.append([farbe, haft, ring])
weg = {'play': [58, 38, 68], 'water': [3, 5]}

# Wasserturmplatz: runder Tiefspeicher mit Ringweg, Weinhang, Spielplatz nur östlich des Bergs, Steinkreis
fl(KIES, 2, kreis(-7.5, -773, 16, 28)); fl(WIESE, 0, kreis(-7.5, -773, 12.4, 24))
fl(SAND, 2, [(31, -773), (33, -752), (41, -733), (55, -722), (72, -733), (72, -758), (55, -784), (39, -797)])
fl(WEIN, 0, [(-3, -799), (4, -797), (13, -802), (9, -818), (3, -834), (-10, -836), (-7, -826)]); fl(WEIN, 0, [(-66, -803), (-56, -802), (-50, -818), (-49, -828), (-60, -835), (-67, -822)])
fl(WEIN, 0, [(-55, -793), (-24, -748), (-12, -754), (-24, -765), (-45, -795)]); fl(KIES, 2, [(-24, -741), (-9, -741), (-11, -722), (-20, -722)]); fl(KIES, 2, kreis(-56, -769, 6, 16))
# Thälmann-Denkmal: Plattenfeld mit hellem Raster, der Sockel aus rotem Granit
TH = [(1062, -217), (1120, -252), (1088, -300), (1079, -283), (1066, -279), (1041, -250)]; fl(PLATTEN, 1, TH); fl(ROT, 1, [(1049.5, -249), (1060.5, -234.5), (1075, -244), (1064, -259)])
fl(PFLASTER, 1, [(1120, -252), (1133, -264), (1101, -311), (1088, -300)])
f_, r_ = np.array([.832, -.555]), np.array([.555, .832]); o_ = np.array([1060.5, -247]); feld = Polygon(TH[:2] + [(1088, -300), (1079, -283), (1066, -279), (1041, -250)]).buffer(-.4).difference(Polygon([(1049.5, -249), (1060.5, -234.5), (1075, -244), (1064, -259)]).buffer(.3))
for a, b, lo, hi in ((f_, r_, -60, 60), (r_, f_, -60, 80)):
    for k in np.arange(lo, hi, 6.4):
        g = LineString([o_ + a * k - b * 90, o_ + a * k + b * 90]).intersection(feld)
        for l in getattr(g, 'geoms', [g]):
            if l.length > 3: WG.append([4, .5, list(l.coords)])
fl(BEET, 0, [(1014, -191), (1038, -186), (1044, -200), (1025, -213), (1012, -209)])                 # kein Teich: ein Beet mit Schilf und Sand
fl(PLATTEN, 1, kreis(1060, -168, 4.5, 16)); fl(PFLASTER, 1, kreis(963, -120, 7, 18)); fl(BEET, 0, kreis(963, -120, 3, 14))
# Planetarium: Vorplatz mit Figur an der Prenzlauer Allee
fl(PFLASTER, 1, [(601, 371), (607, 372), (613, 370), (615, 362), (614, 356), (608, 353), (600, 354), (596, 362)]); fl(ROT, 1, kreis(608, 364, 3.2, 16))
fl(PFLASTER, 1, [(632, 300), (641, 300), (645, 306), (647, 268), (642, 262), (634, 262), (630, 268), (633, 284)])
# Märchenbrunnen: Terrassen beiderseits, Platz hinter den Bögen
fl(PLATTEN, 1, [(588, -1370), (627, -1373), (630, -1380), (642, -1388), (640, -1404), (622, -1412), (597, -1406), (582, -1400), (580, -1380)])
# Arnswalder Platz: Terrasse mit dem Stierbrunnen, davor die lange Wiese
AR = [(1296, -782), (1332, -806), (1312, -832), (1300, -830), (1275, -808)]; fl(PLATTEN, 1, AR); fl(KIES, 2, [(1306, -783), (1336, -738), (1360, -758), (1330, -802)]); fl(WIESE, 0, [(1311, -783), (1339, -744), (1355, -756), (1329, -795)])
Z += [[2, [(1304, -783), (1335, -739)]], [2, [(1331, -802), (1359, -762)]], [2, [(1309, -788), (1325, -799)]], [2, [(1281, -767), (1303, -780)]], [2, [(1336, -809), (1346, -818)]], [2, [(1276, -806), (1282, -798)]], [2, [(1286, -791), (1293, -783)]]]
# Marie: Wiese mit Bäumen statt einer einzigen Sandfläche
fl(WIESE, 0, [(388, -556), (400, -552), (412, -553), (426, -556), (438, -550), (452, -546), (452, -566), (443, -592), (434, -604), (416, -596), (380, -576), (384, -562)]); fl(SAND, 2, [(393, -528), (400, -524), (403, -532), (401, -539), (395, -538)]); fl(SAND, 2, [(390, -566), (396, -560), (405, -561), (411, -567), (404, -573), (394, -572)])
fl(BEET, 0, [(392, -546), (402, -540), (424, -540), (444, -541), (428, -553), (412, -549), (398, -549)]); fl(KIES, 2, [(452, -545), (462, -534), (468, -540), (466, -560), (458, -570), (454, -560)]); fl(SAND, 2, [(405, -502), (432, -506), (437, -514), (420, -520), (408, -518)]); fl(KIES, 1, kreis(444, -562, 5.6, 20))
WG += [[2, 3, [(386, -552), (393, -545), (400, -539)]], [2, 2.6, [(388, -557), (396, -552), (408, -551), (418, -554), (427, -556), (436, -550), (446, -545), (455, -543)]]]
# Arkonaplatz: der große Spielplatz in der Westhälfte
fl(SAND, 2, [(-1166, -398), (-1150, -388), (-1136, -386), (-1122, -394), (-1116, -410), (-1122, -428), (-1136, -434), (-1152, -434), (-1164, -418)])
# Kollwitzplatz: der helle Platz im Norden, das Rund mit dem Denkmal im Süden
fl(KIES, 2, [(-55, -441), (-45, -447), (-42, -458), (-47, -466), (-52, -462)]); fl(KIES, 2, kreis(-67, -515, 9, 20)); fl(BEET, 0, kreis(-67.5, -512, 4.6, 16)); fl(BEET, 0, [(-60, -526), (-48, -510), (-62, -534), (-72, -541), (-78, -532), (-70, -526)])
# Arnimplatz: Rondell in der Mitte, vier runde Beete an den Ecken, der Ballplatz im Halbrund
fl(KIES, 2, kreis(-622.5, 1239, 15, 28)); fl(BEET, 0, kreis(-622.5, 1239, 6, 18)); Z.append([2, zu(kreis(-622.5, 1239, 5.6, 12))])
for x, y in ((-669, 1298), (-566, 1286), (-679, 1193), (-579, 1180)): fl(KIES, 2, kreis(x, y, 7.4, 20)); fl(BEET, 0, kreis(x, y, 5, 18)); Z.append([2, zu(kreis(x, y, 5, 12))])
fl(SAND, 2, [(-655, 1172), (-655, 1183), (-647, 1194), (-634, 1200), (-618, 1199), (-606, 1190), (-601, 1172)])
# Teutoburger Platz und Helmholtzplatz
fl(ROT, 2, kreis(-625, -969, 6.8, 20)); fl(KIES, 2, [(28, 288), (44, 294), (54, 299), (60, 296), (57, 270), (40, 268), (26, 277)])
# Wege der Karte, die quer über die gepflasterten Plätze laufen
O = M['osm']; roh = lambda r: np.array(r, float).reshape(-1, 2) / 10; platz = unary_union([Polygon(r) for c, h, r in F if c in (PLATTEN, ROT) and Polygon(r).area > 250]).buffer(.5)
weg['path'] = [i for i, p in enumerate(O['path']) if len(p[2]) > 3 and (l := LineString(roh(p[2]))).intersection(platz).length > .7 * l.length]; O['path'] = [p for i, p in enumerate(O['path']) if i not in weg['path']]
# ---- Bäume
G = {'Tilia': 1, 'Acer': 2, 'Platanus': 3, 'Aesculus': 4, 'Robinia': 5, 'Populus': 6, 'Betula': 7, 'Quercus': 8, 'Fraxinus': 9, 'Carpinus': 10, 'Corylus': 11, 'Prunus': 12, 'Crataegus': 12, 'Sorbus': 12, 'Malus': 12, 'Pyrus': 12, 'Ulmus': 9, 'Ginkgo': 13, 'Pinus': 14, 'Picea': 14, 'Taxus': 14}
num = lambda v: float(str(v).replace(',', '.')) if v not in (None, '', 'None') else 0.
P, KO = [], []
for x in json.load(open(sys.argv[1]))['features']:
    a = x['properties']; c = x['geometry']['coordinates']; P.append(tf(c[0] if isinstance(c[0], list) else c)); h = min(35, round(num(a.get('baumhoehe')))); k = min(25, round(num(a.get('kronedurch')))); KO.append(G.get((a.get('gattung') or '').capitalize(), 0) * 10000 + int(h) * 100 + int(k))
P = np.array(P); KO = np.array(KO); pol = lambda r: shapely.make_valid(Polygon(r))
innen = pol(roh(K['rand']['innen'])).buffer(60)                                          # weiter draußen sieht sie niemand
sperr = [LineString(N[s[5]]).buffer(s[2] + (s[3] if s[1] < 4 else 0) + 1) for s in M['st'] if len(s[5]) > 1]
sperr += [pol(np.array(r[0], float).reshape(-1, 2).cumsum(0) / 10).buffer(2.2) for r in (h[7] for h in H)] + [pol(roh(p[0])).buffer(1) for i, p in enumerate(O['water']) if i not in weg['water']] + [pol(roh(p[1])).buffer(1) for p in O['pitch']] + [pol(roh(p[0])).buffer(.5) for p in O['plaza']]
sperr += [LineString(roh(p[2])).buffer(p[1] / 20 + .7) for p in O['path'] if len(p[2]) > 3] + [LineString(q[2]).buffer(q[1] / 2 + .7) for q in WG] + [Polygon(r).buffer(.5) for c, h, r in F if c in (PLATTEN, PFLASTER, KIES, ROT)]
BAU = [Point(1303.6, -811).buffer(14), Point(1060.5, -247).buffer(9), Point(39.3, -704.6).buffer(15), Point(-4, -792).buffer(5), Point(-33, -810).buffer(6), Polygon([(-16, -742), (24, -758), (24, -776), (10, -776)]), Point(661, 290).buffer(30), Polygon([(586, -1366), (646, -1370), (646, -1412), (580, -1412)]), Point(-970, -668).buffer(18), LineString([(-969, -640), (-965, -700)]).buffer(12)] + [LineString([np.array(c) + np.array([math.cos(a), math.sin(a)]) * t for t in (-L / 2, L / 2)]).buffer(b, cap_style=2) for c, a, L, b in (((-969.9, -667.9), -1.318, 52, 10), ((-158.7, 797.4), -2.857, 54, 11), ((449.6, -1457.5), 2.386, 50, 11))]      # wo die Bauwerke stehen
sperr += BAU
S = unary_union(sperr); shapely.prepare(S); shapely.prepare(innen); T = np.vstack([np.array(O['tree'], float).reshape(-1, 3)[:, :2] / 10, np.array(K['tn'], float).reshape(-1, 3)[:, :2] / 10])
d, _ = cKDTree(T).query(P); ok = (d > 3) & shapely.contains_xy(innen, *P.T) & ~shapely.contains_xy(S, *P.T); idx = np.flatnonzero(ok); t = []; nah = []
for i in idx:                                                                         # zwei Kronen dichter als 2,6 m sieht man nicht als zwei
    if nah and np.min(np.hypot(*(np.array(nah)[-400:] - P[i]).T)) < 2.6: continue
    nah.append(P[i]); t += [round(P[i][0] * 10), round(P[i][1] * 10), int(KO[i])]
# keine zwei Flächen übereinander, sonst flimmern sie am Hang: die spätere schneidet sich aus der früheren aus
# und nichts liegt auf Fahrbahn oder Gehweg
FF, oben = [], unary_union([LineString(N[s[5]]).buffer(s[2] + s[3]) for s in M['st'] if s[1] < 4 and len(s[5]) > 1])
for c, h, r in F[::-1]:
    q = shapely.make_valid(Polygon(r)); g = q.difference(oben.buffer(.02)); oben = oben.union(q)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon' and p.area > 1: p = p.simplify(.05); FF.append([c, h, [list(x.coords)[:-1] for x in (p.exterior, *p.interiors)]])
dm = lambda r: [round(v * 10) for p in r for v in p]
B = unary_union(BAU); shapely.prepare(B); OB = np.array(O['tree'], float).reshape(-1, 3)[:, :2]; b = [int(v) for p in OB[shapely.contains_xy(B, *(OB / 10).T)] for v in p]; print('Kartenbäume, die in einem Bauwerk stünden:', len(b) // 2)
K['pk'] = {'b': b, 't': t, 'f': [[c, h, [dm(x) for x in r]] for c, h, r in FF], 'w': [[a, round(b * 10), dm(r)] for a, b, r in WG], 'z': [[a, dm(r)] for a, r in Z], 'weg': weg}
json.dump(K, open(ROOT + 'kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(t) // 3, 'Bäume,', len(F), 'Flächen,', len(WG), 'Wege, kiez.json', os.path.getsize(ROOT + 'kiez.json') // 1000, 'kB')

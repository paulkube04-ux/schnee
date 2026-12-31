#!/usr/bin/env python3
"""Straßenraum für das Spiel: Verkehrszeichen, Hausnummern, Haltestellen, Toiletten, Tischtennisplatten und Brunnen, schreibt strasse.json. Siehe LIESMICH.md.
   python3 werkzeug/strasse/strasse.py        (braucht numpy und shapely)"""
import json, math, os, re
import numpy as np
import collections
from collections import defaultdict
from shapely.geometry import Point, Polygon, LineString
from shapely.strtree import STRtree
HIER = os.path.dirname(os.path.abspath(__file__)); WURZEL = os.path.dirname(os.path.dirname(HIER)); lies = lambda f: json.load(open(f))
M = lies(WURZEL + '/map.json'); H = lies(WURZEL + '/haeuser.json'); K = lies(WURZEL + '/kiez.json'); E = lies(HIER + '/eingang.json')
hsh = lambda x, y: (lambda v: v - math.floor(v))(math.sin(x * 12.9898 + y * 78.233) * 43758.5453)          # wie im Spiel
FELD = lambda x, y, m=0: -1350 - m < x < 1350 + m and -1470 - m < y < 1460 + m
mrad = lambda x, y: int(round(math.atan2(y, x) * 1000))

# ---- Straßennetz des Spiels
ND = np.array(M['nodes'], float).reshape(-1, 2) / 10; SEG = []; SN = []
for s in M['st']:
    n = M['names'][s[0]] if s[0] is not None and s[0] >= 0 else ''
    for a, b in zip(s[5][:-1], s[5][1:]):
        L = float(np.hypot(*(ND[b] - ND[a])))
        if L > .01: SEG.append([*ND[a], *ND[b], L, s[1], s[2]]); SN.append(n)
SEG = np.array(SEG); SN = np.array(SN); DX = (SEG[:, 2] - SEG[:, 0]) / SEG[:, 4]; DY = (SEG[:, 3] - SEG[:, 1]) / SEG[:, 4]
def strasse(x, y, name=None):                           # nächstes Straßenstück: Abstand zur Mitte, Richtung, Seite (> 0 links), halbe Breite, Name
    t = np.clip((x - SEG[:, 0]) * DX + (y - SEG[:, 1]) * DY, 0, SEG[:, 4]); d = np.hypot(SEG[:, 0] + DX * t - x, SEG[:, 1] + DY * t - y)
    d = np.where((SEG[:, 5] <= 3) & ((SN == name) if name else True), d, 1e9); i = int(d.argmin())
    return None if d[i] > 1e8 else (float(d[i]), float(DX[i]), float(DY[i]), float(DX[i] * (y - SEG[i, 1]) - DY[i] * (x - SEG[i, 0])), float(SEG[i, 6]), str(SN[i]))
def ring(r):
    q = []
    for i, v in enumerate(r): q.append(v if i < 2 else q[i - 2] + v)
    return np.array(q, float).reshape(-1, 2) / 10
RG = []; HP = []
for h in H:
    r = h[7]; r = ring(r[0] if isinstance(r[0], list) else r); RG.append(r); p = Polygon(r) if len(r) > 2 else Point(*r[0]).buffer(.1); HP.append(p if p.is_valid else p.buffer(0))
BAUM = STRtree(HP); imhaus = lambda x, y, r=0: any(HP[j].distance(Point(x, y)) <= r for j in BAUM.query(Point(x, y).buffer(r + .01)))
aufstrasse = lambda x, y, m=.9: (lambda s: s is not None and s[0] < s[4] + m)(strasse(x, y))

# ---- 1. Verkehrszeichen: wo sie stehen und was sie zeigen, hat die Stadt aufgenommen. Wohin sie schauen, folgt aus der Straße: dem Verkehr entgegen, der auf dieser Seite fährt
ART = {'274-30': 0, '274-50': 1, '274-20': 2, '274-10': 3, '274-5': 3, '274.1': 4, '274.1-40': 4, '274.2': 5, '325.1': 6, '325.1-40': 6, '325.2': 7, '220-20': 8, '220-10': 9, '267': 10, '250': 11, '205': 12, '206': 13, '306': 14, '301': 15,
       '209-30': 16, '209': 17, '209-20': 17, '209-10': 18, '211': 19, '211-10': 20, '214': 21, '214-10': 22, '237': 23, '240': 24, '241-30': 24, '244.1': 25, '244.2': 26, '350-10': 27, '350-20': 27, '350-40': 27, '357': 28, '136-10': 29, '136-20': 29,
       '101': 30, '123': 31, '270.1': 32, '229': 33, '229-10': 33, '229-20': 33, '245': 34,
       '1007-34': 40, '1022-10': 41, '1020-30': 42, '1040-30': 43, 'e1040-35': 43, '1042-33': 44, '1042-31': 44, '1000-32': 45, '1000-33': 45, '1026-35': 46, '1012-31': 47}
BUND = {'Schönhauser Allee': 48, 'Danziger Straße': 48, 'Eberswalder Straße': 48, 'Bornholmer Straße': 48, 'Prenzlauer Allee': 49, 'Greifswalder Straße': 50, 'Torstraße': 50, 'Mollstraße': 50}     # 96a, 109, 2
EIN = [(n, np.array(g, float).reshape(-1, 2) / 10) for n, g in E['ein']]
def einbahn(x, y, name, weit):                          # Fahrtrichtung der nächsten Einbahnstraße
    best = None
    for n, g in EIN:
        if name is not None and n != name: continue
        a, b = g[:-1], g[1:]; L = np.maximum(np.hypot(*(b - a).T), .01); u = (b - a) / L[:, None]; t = np.clip(((np.array([x, y]) - a) * u).sum(1), 0, L); d = np.hypot(*(a + u * t[:, None] - [x, y]).T); i = int(d.argmin())
        if d[i] < weit and (best is None or d[i] < best[0]): best = (float(d[i]), float(u[i, 0]), float(u[i, 1]))
    return best and best[1:]
V = E['vz']; vz = []; halt224 = []
for i in range(0, len(V['v']), 4):
    x, y = V['v'][i] / 10, V['v'][i + 1] / 10; k = V['k'][V['v'][i + 2]].split(','); name = V['s'][V['v'][i + 3]]
    if any('224' in q for q in k): halt224.append((x, y))
    if not FELD(x, y): continue
    s = strasse(x, y, name) if name else None
    if s is None or s[0] > 45: s = strasse(x, y)
    if s is None or s[0] > 45: continue
    a = []
    for q in k:
        n = ART.get(q, BUND.get(s[5]) if q == '401' else None)
        if n is None or n in a or (n == 5 and 4 in a) or (40 <= n < 48 and not a): continue
        a.append(n)
    if 4 in a and 5 in a: a.remove(5)                      # Rückseite des Zonenschilds
    a = [n for n in a if n not in (17, 18, 12) or not (n != 12 and 12 in a)][:3]; a = a if a and a[0] < 40 or a and a[0] >= 48 else []
    if not a: continue
    tx, ty = (s[1], s[2]) if s[3] < 0 else (-s[1], -s[2]); e = einbahn(x, y, s[5], 25)
    if e: tx, ty = e
    nx, ny = -tx, -ty
    if a[0] in (8, 9, 10):
        e = e or einbahn(x, y, None, 22)
        if e: nx, ny = e if a[0] == 10 else (e[1], -e[0]) if a[0] == 8 else (-e[1], e[0])
    vz.append([round(x * 10), round(y * 10), mrad(nx, ny), *a])

# ---- 2. Hausnummern: jede Adresse an die nächste Haustür, die zur richtigen Straße zeigt
A = E['adr']; AX = np.cumsum(A['x']) / 10; AY = np.cumsum(A['y']) / 10; AN = [A['N'][s] for s in A['s']]; AH = A['h'].split(',')
kanten = defaultdict(list); gitter = defaultdict(list); KA = []
def kante(hi, ei):
    r = RG[hi]; a, b = r[ei], r[(ei + 1) % len(r)]; L = float(np.hypot(*(b - a))); d = (b - a) / max(L, .01); n = np.array([d[1], -d[0]]); m = (a + b) / 2
    if HP[hi].contains(Point(*(m + n * .15))): n = -n
    return a, d, n, L
TUER = K['tuer']; tuer = defaultdict(list)
for i in range(0, len(TUER), 4): tuer[TUER[i], TUER[i + 1]].append(TUER[i + 2] / 10)
FRONT = []                                               # Straßenfronten: Anfang, Richtung, nach außen, Länge, Straße, Türen
for hi, r in enumerate(RG):
    if len(r) < 3 or H[hi][4] < 40: continue
    for ei in range(len(r)):
        a, d, n, L = kante(hi, ei)
        if L < 2.2: continue
        m = a + d * L / 2 + n * 4
        if not FELD(*m, 20): continue
        s = strasse(*m)
        if s is None or s[0] > s[4] + 14: continue
        if imhaus(*(a + d * L / 2 + n * 1.2)): continue
        g = {'a': a, 'd': d, 'n': n, 'L': L, 's': {s[5]}, 't': sorted(tuer.get((hi, ei), [])), 'nr': []}
        for f in (.08, .92):                              # an einer Ecke schaut die Front auch auf die andere Straße
            q = strasse(*(a + d * L * f + n * 4)); q and q[0] < q[4] + 14 and g['s'].add(q[5])
        FRONT.append(g)
for i, f in enumerate(FRONT):
    for k in range(int(f['L'] // 12) + 2):
        p = f['a'] + f['d'] * min(f['L'], k * 12); gitter[int(p[0] // 30), int(p[1] // 30)].append(i)
def nahe(x, y): return {i for a in (-1, 0, 1) for b in (-1, 0, 1) for i in gitter.get((int(x // 30) + a, int(y // 30) + b), [])}
paare = []
for j in range(len(AX)):
    if not FELD(AX[j], AY[j], 10) or not re.match(r'^\d', AH[j]): continue
    p = np.array([AX[j], AY[j]])
    for i in nahe(*p):
        f = FRONT[i]
        if AN[j] not in f['s']: continue
        s = float(np.clip((p - f['a']) @ f['d'], .8, max(.8, f['L'] - .8))); w = float(np.hypot(*(f['a'] + f['d'] * s - p)))
        for t in f['t']:
            e = float(np.hypot(*(f['a'] + f['d'] * t - p)))
            if e < 26: paare.append((e, 0, j, i, t))
        if w < 24: paare.append((w + 9, 1, j, i, s))         # ohne Tür: an die Wand, wo die Adresse am nächsten ist
LP = np.array([[s[1] / 10, s[2] / 10, s[4] / 20 + .34] for s in M['shops']])
def im_laden(f, u):
    v = LP[:, :2] - f['a']; s = v @ f['d']; k = np.where((np.abs(v @ f['n']) < 1.6) & (np.abs(s - u) < LP[:, 2] - .1))[0]
    return (float(s[k[0]]), float(LP[k[0], 2])) if len(k) else None
paare.sort(); fertig = set(); belegt = set(); nr = []; nt = []
for w, ohne, j, i, t in paare:
    f = FRONT[i]
    if j in fertig or (i, t) in belegt or any(abs(t - q) < (5 if ohne else 2.2) for q in f['nr']): continue
    fertig.add(j); belegt.add((i, t)); f['nr'].append(t); x, y = f['a'] + f['d'] * t; alt = hsh(x * 2.3, y * 1.9) < .22
    seite = 0 if ohne else (1.85 if alt else 1.3) * (1 if hsh(x, y) < .5 else -1)
    if seite and not .35 < t + seite < f['L'] - .35: seite = -seite
    if seite and not .35 < t + seite < f['L'] - .35: seite = 0
    u = t + seite; k = im_laden(f, u)                    # nicht mitten auf ein Schaufenster: daneben
    if k: u = next((c for c in sorted((k[0] - k[1], k[0] + k[1]), key=lambda c: abs(c - t)) if .3 < c < f['L'] - .3 and not im_laden(f, c)), u)
    q = f['a'] + f['d'] * u; h = AH[j].split('/')[0].split('-')[0].strip().lower()[:4]
    nr.append((float(q[0]), float(q[1]), mrad(*f['n']), h))
nr.sort(key=lambda q: (int((q[0] + 1400) // 280), int((q[1] + 1500) // 280), q[0]))

# ---- 3. Haltestellen am Straßenrand. Wo die Bahn in der Straßenmitte hält, bleibt die Mitte frei zum Fahren
MITTE = {'Danziger Straße', 'Greifswalder Straße', 'Prenzlauer Allee', 'Wisbyer Straße', 'Bornholmer Straße', 'Torstraße', 'Eberswalder Straße', 'Bernauer Straße', 'Ostseestraße', 'Langhansstraße'}
HAUS = [(K['halt'][i] / 10, K['halt'][i + 1] / 10) for i in range(0, len(K['halt']), 4)]; halt = []; HN = []
for n, x, y, dach, art, linien, _ in E['halt']:
    x, y = x / 10, y / 10; s = strasse(x, y)
    if not FELD(x, y) or s is None or not linien or (art == 't' and s[5] in MITTE and s[0] < s[4] + 2): continue
    seite = lambda q: (lambda e: e is not None and e[5] == s[5] and (e[3] > 0) == (s[3] > 0))(strasse(*q)); z = [q for q in halt224 if math.hypot(q[0] - x, q[1] - y) < 30 and seite(q)]
    kurz = lambda z: re.sub(r'\s*[(\[,/].*', '', z.replace('Mitte, Am Kupfergraben', 'Am Kupfergraben').replace('Rosenthal Nord', 'Rosenthal N')).strip(); ln = []
    for q in linien.split('|'):
        lin, _, zl = q.partition('>'); lin = lin.strip(); any(p[0] == lin for p in ln) or ln.append([lin, kurz(zl)])
    haus = any(math.hypot(q[0] - x, q[1] - y) < 28 and seite(q) for q in HAUS)
    if z: x, y = min(z, key=lambda q: math.hypot(q[0] - x, q[1] - y))
    d = next((q for q in halt if math.hypot(q[0] / 10 - x, q[1] / 10 - y) < 18 and q[6] == (s[3] > 0) and q[7] == s[5]), None)
    if d: d[4] += [q for q in ln if all(p[0] != q[0] for p in d[4])]; d[5] |= int(bool(dach) and not haus); continue
    n = re.sub(r'^U ', '', n).split('/')[0].strip(); n not in HN and HN.append(n); tx, ty = (s[1], s[2]) if s[3] < 0 else (-s[1], -s[2])
    halt.append([round(x * 10), round(y * 10), mrad(-tx, -ty), HN.index(n), ln, int(bool(dach) and not haus), s[3] > 0, s[5], 't' in art])
for q in halt: q[4].sort(key=lambda p: (p[0][0] == 'N', p[0].isdigit() and len(p[0]) > 2))
halt = [[*q[:3], q[3], [v for p in q[4] for v in p], q[5], int(q[8])] for q in halt]

# ---- 4. Toiletten, Tischtennisplatten, Brunnen, Trinkbrunnen
wc = []
for x, y, n in E['wc']:
    x, y = x / 10, y / 10; art = {'Berliner Toilette': 0, 'Wall': 1}.get(n, 2 if math.hypot(x + 344.7, y + 903.8) < 3 else None); s = strasse(x, y)
    if art is not None and FELD(x, y): px, py = -s[2], s[1]; q = -1 if s[3] > 0 else 1; wc.append([round(x * 10), round(y * 10), mrad(px * q, py * q), art])
schon = [(M['osm']['tt'][i] / 10, M['osm']['tt'][i + 1] / 10) for i in range(0, len(M['osm']['tt']), 3)]; tt = []
for x, y in E['tt']:
    x, y = x / 10, y / 10
    if not FELD(x, y) or any(math.hypot(q[0] - x, q[1] - y) < 4 for q in schon) or imhaus(x, y, 1.5) or aufstrasse(x, y, 1.4): continue
    if any(math.hypot(q[0] / 10 - x, q[1] / 10 - y) < 3 for q in tt): continue
    g = [q for q in E['tt'] if 2.5 < math.hypot(q[0] / 10 - x, q[1] / 10 - y) < 9]; w = strasse(x, y)       # stehen mehrere zusammen, dann in einer Reihe
    a = mrad(-(g[0][1] / 10 - y), g[0][0] / 10 - x) if g else mrad(w[1], w[2]); tt.append([round(x * 10), round(y * 10), a])
# Bauform je Brunnen, nach Fotos eingeteilt: 0 rundes Becken, 1 Achteck mit hohem Strahl, 2 langes Becken, 3 Steinblock mit Auslauf, 4 Trog mit alter Pumpe, 5 Schale auf Fuß. Länge und Breite in m
FORM = {(963.7, -120.9): (1, 7, 7), (1265.2, -166.5): (0, 9, 9), (19.3, -733.9): (2, 9, 3.6), (743.5, 829.9): (2, 26, 7), (-1099.4, -381.8): (4, 3.4, 1.8), (-570.5, -50.6): (5, 2.2, 2.2), (129.2, 246.8): (3, 1.6, 1.6), (-176, -969.7): (3, 1.8, 1.8),
        (453.8, -119): (3, 1.8, 1.8), (-616.5, -989.3): (3, 2, 1.4), (-559.4, 1231.2): (3, 2.6, 2.6), (-497.1, 1228.3): (0, 5, 5), (-952.9, 611.4): (0, 8, 8), (660.3, -1215.3): (0, 7, 7), (1140.1, -1412.3): (1, 6, 6), (-1343, 36.4): (0, 6, 6), (-1323.4, 65.2): (0, 5, 5),
        (-412.8, -991.6): (2, 6, 2.4), (-421.4, -977.3): (2, 6, 2.4), (-1056.4, -969.3): (0, 6, 6)}
br = []
for (x, y), (f, l, b) in FORM.items(): s = strasse(x, y); br.append([round(x * 10), round(y * 10), mrad(s[1], s[2]), f, l, b])
tb = [[round(q[0]), round(q[1])] for q in E['tb'] if FELD(q[0] / 10, q[1] / 10) and not imhaus(q[0] / 10, q[1] / 10, .5)]
# Spielgeräte: 0 Turm mit Rutsche, 1 Kletternetz, 2 Nestschaukel, 3 Wipptier, 4 Balken, 5 Häuschen, 6 Fels, 9 Pumpe. Schaukeln, Rutschen und Wippen stehen schon in map.json
GERAET = {'structure': 0, 'crowsnest': 0, 'platform': 0, 'swing;slide;climbingframe': 0, 'climbingframe': 1, 'basketswing': 2, 'springy': 3, 'spinner': 3, 'rotator': 3, 'balancebeam': 4, 'balancepoles': 4, 'stepping_stones': 4, 'slackline': 4, 'belt_bridge': 4, 'bridge': 4, 'playhouse': 5, 'boulder': 6, 'climbingwall': 6, 'water': 9, 'pump': 9, 'hammock': 2, 'aerialrotator': 1, 'boat': 0}
sp = [v for a, x, y in E['sp'] if a in GERAET and FELD(x / 10, y / 10) and not imhaus(x / 10, y / 10, .5) for v in (GERAET[a], x, y)]
# Läden: was für einer es ist (OpenStreetMap), für jeden Laden aus map.json ein Buchstabe. Zugeordnet über den Namen (als Prüfzahl) in höchstens 60 m, sonst über den nächsten in 6 m, sonst über Wörter im Namen
LADEN = 'spaeti bar kneipe cafe baecker friseur doener imbiss rest asia pizza blumen buch mode apotheke rad praxis moebel galerie gemuese wein handy schmuck wasch tattoo eis spiel theater super'.split()      # wie LADEN in index.html
WAS = {'fast_food': 'imbiss', 'restaurant': 'rest', 'cafe': 'cafe', 'bar': 'bar', 'pub': 'kneipe', 'nightclub': 'bar', 'biergarten': 'kneipe', 'ice_cream': 'eis', 'pharmacy': 'apotheke', 'kindergarten': 'praxis', 'cinema': 'theater', 'theatre': 'theater',
       'doctors': 'praxis', 'dentist': 'praxis', 'veterinary': 'praxis', 'bank': 'praxis', 'atm': 'praxis', 'driving_school': 'praxis', 'bakery': 'baecker', 'pastry': 'baecker', 'confectionery': 'baecker', 'chocolate': 'baecker',
       'hairdresser': 'friseur', 'beauty': 'friseur', 'massage': 'friseur', 'tattoo': 'tattoo', 'convenience': 'spaeti', 'kiosk': 'spaeti', 'tobacco': 'spaeti', 'e-cigarette': 'spaeti', 'alcohol': 'wein', 'wine': 'wein', 'brewery': 'wein',
       'greengrocer': 'gemuese', 'grocery': 'gemuese', 'deli': 'gemuese', 'tofu': 'gemuese', 'tea': 'gemuese', 'caterer': 'gemuese', 'coffee': 'cafe', 'florist': 'blumen', 'books': 'buch', 'stationery': 'buch', 'anime': 'buch', 'music': 'buch', 'video': 'buch', 'bookbinder': 'buch',
       'clothes': 'mode', 'fashion_accessories': 'mode', 'bag': 'mode', 'shoes': 'mode', 'second_hand': 'mode', 'fabric': 'mode', 'sports': 'mode', 'outdoor': 'mode', 'mall': 'mode', 'dressmaker': 'mode', 'bicycle': 'rad',
       'furniture': 'moebel', 'interior_decoration': 'moebel', 'lighting': 'moebel', 'carpet': 'moebel', 'antiques': 'moebel', 'fireplace': 'moebel', 'pottery': 'moebel', 'upholsterer': 'moebel', 'art': 'galerie', 'photo': 'galerie', 'photographer': 'galerie', 'craft': 'galerie',
       'jewelry': 'schmuck', 'optician': 'schmuck', 'perfumery': 'schmuck', 'cosmetics': 'schmuck', 'chemist': 'schmuck', 'hearing_aids': 'schmuck', 'mobile_phone': 'handy', 'electronics': 'handy', 'computer': 'handy', 'copyshop': 'handy', 'electronics_repair': 'handy',
       'laundry': 'wasch', 'dry_cleaning': 'wasch', 'tailor': 'wasch', 'toys': 'spiel', 'gift': 'spiel', 'baby_goods': 'spiel', 'model': 'spiel', 'pet': 'spiel', 'vacant': 'praxis', 'supermarket': 'super', 'erotic': 'bar', 'funeral_directors': 'praxis', 'rental': 'praxis', 'outpost': 'praxis', 'yes': 'praxis'}
KUECHE = [('kebab turkish arab lebanese falafel oriental wrap palestinian', 'doener'), ('pizza italian italian_pizza', 'pizza'), ('asian vietnamese chinese japanese korean sushi ramen thai nepalese indian bowl', 'asia'), ('ice_cream bubble_tea', 'eis'), ('burger', 'imbiss'), ('juice', 'cafe')]
WORT = [('fris|hair|haar|barber|cut|nail|nagel|kosmet|beauty|spa\\b|massage', 'friseur'), ('blum|flor|blüt', 'blumen'), ('buch|book|comic|antiquar', 'buch'), ('tattoo|ink\\b', 'tattoo'), ('rad\\b|räder|bike|cycle|velo|fahrrad', 'rad'), ('optik|brille|schmuck|gold|juwel|uhren|hör', 'schmuck'),
        ('galerie|gallery|art\\b|kunst|foto|atelier', 'galerie'), ('mode|fashion|kleid|vintage|shoes|schuh|store|wear', 'mode'), ('möbel|interior|wohn|design|lampe|licht', 'moebel'), ('wein|wine|vino|brau', 'wein'), ('spiel|toy|kinder|geschenk', 'spiel'),
        ('immo|praxis|büro|steuer|kanzlei|bank|sparkasse|fahrschule|therap|zahn|arzt|versicher|makler', 'praxis'), ('wasch|reinigung|schneider|änderung', 'wasch'), ('handy|phone|computer|druck|copy', 'handy'), ('sushi|asia|pho|wok|thai|viet|curry|india|ramen', 'asia'), ('pizz|trattoria|osteria|ristorante|pasta', 'pizza')]
def ladenart(k, name, kind):
    p = k.split(':')
    if len(p) > 2 and p[0] == 'a':
        for ku, w in KUECHE:
            if p[2] in ku.split() and not (w == 'doener' and p[1] == 'restaurant'): return w
    if len(p) > 1: return WAS.get(p[1], 'praxis')
    for m, w in WORT:
        if re.search(m, name, re.I): return w
    return {'v': 'spaeti', 'b': 'bar', 'c': 'cafe', 'k': 'baecker', 'r': 'rest', 'd': 'imbiss', 'a': 'apotheke', 'm': 'super', 'h': 'moebel', 't': 'theater'}.get(kind) or ('mode', 'moebel', 'praxis', 'spiel', 'galerie')[sum(map(ord, name)) % 5]
def pruef(s):
    h = 5381
    for c in s: h = (h * 33 ^ ord(c)) & 65535
    return h
PASST = {'m': 'super', 'a': 'apotheke', 'k': 'baecker cafe', 'v': 'spaeti wein gemuese', 'b': 'bar kneipe', 'c': 'cafe eis baecker', 'd': 'doener imbiss pizza asia eis', 'r': 'rest pizza asia doener imbiss cafe kneipe'}      # was der Laden im Spiel schon ist, soll er bleiben
LV = E['la']['v']; LK = E['la']['K']; lpos = np.array(LV).reshape(-1, 4); la = ''; Lz = collections.Counter()
for s in M['shops']:
    d = np.hypot(lpos[:, 0] - s[1], lpos[:, 1] - s[2]); h = pruef(s[5]); c = np.where((lpos[:, 3] == h) & (d < 600))[0]; i = c[np.argmin(d[c])] if len(c) else int(np.argmin(d)); w = ladenart(LK[lpos[i, 2]] if len(c) or d[i] < 60 else '', s[5], s[0]); ok = PASST.get(s[0])
    if ok and w not in ok.split(): w = ladenart('', s[5], s[0]) if s[0] in 'dr' else ok.split()[0]
    if ok and w not in ok.split(): w = ok.split()[0]
    Lz[w] += 1; la += chr(65 + LADEN.index(w)) if LADEN.index(w) < 26 else chr(71 + LADEN.index(w))

# ---- Belag: welche Straßenstücke Kopfsteinpflaster haben. map.json kennt nur ganze Straßen, hier stehen die, bei denen es anders oder nur teilweise so ist: je Stück 1 oder 0
BP = []; BL = []                                        # Punkte alle 4 m auf den echten Fahrbahnen, mit Richtung, und ob dort Pflaster liegt
for q in E['be']:
    p = ring(q[1:])
    for a, b in zip(p[:-1], p[1:]):
        L = float(np.hypot(*(b - a))); k = max(1, int(L / 4)); u = (b - a) / max(L, .01)
        for i in range(k): BP.append([*(a + (b - a) * (i + .5) / k), *u]); BL.append(q[0])
BP = np.array(BP); BL = np.array(BL, float); pf = {}; Lp = [0, 0]
for si, s in enumerate(M['st']):
    if s[1] >= 4: continue
    cob = bool(s[4] & 2); teil = []
    for a, b in zip(ND[s[5][:-1]], ND[s[5][1:]]):
        L = float(np.hypot(*(b - a)))
        if L < .5: continue                             # so kurze lässt auch das Spiel weg
        u = (b - a) / L; w = []
        for t in np.arange(min(6, L / 2), max(L - 5, L / 2 + .01), 6):
            d = np.hypot(*(BP[:, :2] - (a + u * t)).T); g = (d < 13) & (np.abs(BP[:, 2:] @ u) > .8)          # nur, was in dieselbe Richtung läuft: keine Querstraße
            if g.any(): w.append(float(np.average(BL[g], weights=1 / (1 + d[g]))))
        teil.append([L, sum(w) / len(w) > .5 if w else None])
    for i, q in enumerate(teil):                        # nichts gefunden: wie das nächste Stück derselben Straße
        if q[1] is None: q[1] = next((teil[j][1] for r in range(1, len(teil)) for j in (i - r, i + r) if 0 <= j < len(teil) and teil[j][1] is not None), cob)
    for i in range(1, len(teil) - 1):                   # ein einzelner kurzer Flicken zählt nicht
        if teil[i][0] < 22 and teil[i - 1][1] == teil[i + 1][1] != teil[i][1]: teil[i][1] = teil[i - 1][1]
    b = ''.join('01'[bool(w)] for _, w in teil); Lp[0] += sum(L for L, w in teil if w); Lp[1] += sum(L for L, _ in teil)
    if b != '01'[cob] * len(teil): pf[si] = b
S = {'q': 'Verkehrszeichen: Straßenbefahrung, Geoportal Berlin (dl-de/zero-2.0). Hausnummern, Haltestellen, Toiletten, Tischtennis, Brunnen: OpenStreetMap-Mitwirkende (ODbL)',
     'vz': vz, 'nr': [v for q in nr for v in (round(q[0] * 10), round(q[1] * 10), q[2])], 'nt': ','.join(q[3] for q in nr), 'hn': HN, 'halt': halt, 'wc': wc, 'tt': [v for q in tt for v in q], 'br': br, 'tb': [v for q in tb for v in q], 'sp': sp, 'la': la, 'pf': pf}
json.dump(S, open(WURZEL + '/strasse.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Pflaster', round(Lp[0] / 1000, 1), 'von', round(Lp[1] / 1000, 1), 'km, anders als in map.json:', len(pf), 'Straßen')
print('Schilder', len(vz), 'Hausnummern', len(nr), 'von', sum(FELD(a, b) for a, b in zip(AX, AY)), 'davon an Türen', sum(1 for i, t in belegt if t in FRONT[i]['t']), 'Haltestellen', len(halt), 'davon neues Häuschen', sum(q[5] for q in halt), 'Namen', len(HN), 'WC', len(wc), 'Platten', len(tt), 'Brunnen', len(br), 'Trinkbrunnen', len(tb), 'Spielgeräte', len(sp) // 3, 'Läden', dict(Lz.most_common()), 'Bytes', os.path.getsize(WURZEL + '/strasse.json'))

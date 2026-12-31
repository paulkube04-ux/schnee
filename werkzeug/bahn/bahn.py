#!/usr/bin/env python3
"""Ringbahn für das Spiel: rechnet aus Gleislagen, Hangkanten und Baumkronen die Datei bahn.json. Siehe LIESMICH.md.
   python3 werkzeug/bahn/bahn.py        (braucht numpy und shapely)"""
import json, math, os, base64, sys
import numpy as np
from shapely.geometry import LineString, Polygon, Point, MultiPoint, box
from shapely.ops import unary_union, triangulate
from shapely.validation import make_valid
HIER = os.path.dirname(os.path.abspath(__file__)); WURZEL = os.path.dirname(os.path.dirname(HIER))
M = json.load(open(WURZEL + '/map.json')); H = json.load(open(WURZEL + '/haeuser.json')); E = json.load(open(HIER + '/eingang.json'))
paare = lambda a: np.array(a, float).reshape(-1, 2) / 10
ND = paare(M['nodes'])
hsh = lambda x, y: (lambda v: v - math.floor(v))(math.sin(x * 12.9898 + y * 78.233) * 43758.5453)
def tab(T): return lambda u: np.interp(u, [t[0] for t in T], [t[1] for t in T])

# ---- 1. Stationen: alle 10 m eine Querlinie auf dem nördlichen S-Bahn-Gleis (Ring im Uhrzeigersinn, S42), u in Metern von Osten nach Westen
N0 = np.vstack([paare(E['s_nord']), [(-1050, 984.5), (-1160, 979), (-1300, 974.5), (-1480, 969.5)]])
L0 = np.hypot(*(N0[1:] - N0[:-1]).T); S0 = np.concatenate([[0], np.cumsum(L0)]); LANG = S0[-1]
def roh(u):
    i = min(len(L0) - 1, max(0, int(np.searchsorted(S0, u, 'right') - 1))); d = (N0[i + 1] - N0[i]) / L0[i]; return N0[i] + d * (u - S0[i]), d
def glatt(u, r=14.):
    w = np.array([1, 2, 3, 4, 3, 2, 1.]) / 16; q = [roh(np.clip(u + k, 0, LANG - .01)) for k in np.linspace(-r, r, 7)]
    p = sum(a[0] * b for a, b in zip(q, w)); d = sum(a[1] * b for a, b in zip(q, w)); return p, d / np.hypot(*d)
DU = 10.; US = np.arange(0, LANG, DU); nS = len(US); PX = np.array([glatt(u)[0] for u in US]); DX = np.array([glatt(u)[1] for u in US]); NX = np.stack([DX[:, 1], -DX[:, 0]], 1)     # NX zeigt nach Norden
def quer(L, i):
    p, n = PX[i], NX[i]; best = None
    for a, b in zip(L[:-1], L[1:]):
        A = np.array([b - a, -n]).T
        if abs(np.linalg.det(A)) < 1e-6: continue
        t, o = np.linalg.solve(A, p - a)
        if -1e-6 <= t <= 1 + 1e-6 and -48 < o < 12 and (best is None or abs(o) < abs(best)): best = o
    return best
def reihe(L, aussen):                                   # wo das Gleis der Karte endet, läuft es im gewohnten Abstand weiter
    o = [quer(L, i) for i in range(nS)]; k = [i for i, v in enumerate(o) if v is not None]; a = np.interp(np.arange(nS), k, [o[i] for i in k])
    for i in range(k[-1] + 1, nS): a[i] = a[k[-1]] + (aussen - a[k[-1]]) * min(1, (i - k[-1]) / 12)
    return np.convolve(np.pad(a, 2, 'edge'), np.array([1, 2, 3, 2, 1.]) / 9, 'valid')
oS = np.minimum(reihe(paare(E['s_sued']), -4.3), -3.9); oA = np.minimum(reihe(paare(E['fern_nord']), -11.), oS - 4.0); oB = np.minimum(reihe(paare(E['fern_sued']), -15.4), oA - 3.9)
# Schienenhöhe über der Straße: im Westen 7 m tief im Einschnitt, zur Greifswalder Straße hinauf (DGM1, dort fällt das Gelände unter der Bahn weg)
_T = tab([[0, 1.5], [100, 2.1], [180, 2.9], [220, 4.6], [255, 5.6], [335, 5.6], [362, 3.6], [400, 1.9], [460, 1.6], [540, 2.1], [620, 1.7], [660, 1.3], [700, .9], [740, .45], [780, 0], [860, -.8], [900, -1.5], [940, -2.4], [980, -3.4], [1020, -4.5], [1060, -5.6], [1095, -6.6], [1125, -7], [4000, -7]])
_h = np.convolve(np.pad(_T(np.arange(0, LANG, 2)), 10, 'edge'), np.ones(21) / 21, 'valid'); HU = np.interp(US, np.arange(0, LANG, 2), _h)
# Fuß und Kante der Hänge, gemessen in DGM1-Querschnitten alle 20 m: nördlich vom Gleis, südlich vom letzten Ferngleis
NFUSS = tab([[0, 4.2], [1100, 4.2], [1125, 3.6], [1200, 3.6], [1215, 4.4], [1250, 4.4], [1258, 3.4], [1272, 3.4], [1290, 4.4], [2000, 4.4], [2020, 3.4], [2280, 3.3], [2350, 4.0], [2380, 4.4], [2600, 4.4], [2650, 3.4], [3400, 3.4]])
NKANTE = tab([[0, 6], [780, 6], [900, 6.5], [940, 8], [980, 9.2], [1020, 10.2], [1060, 11.5], [1100, 12.5], [1126, 12.5], [1175, 11.5], [1200, 13.5], [1250, 13.5], [1257, 3.8], [1273, 3.8], [1282, 13], [1340, 13.5], [1700, 13.6], [1725, 13.4], [1750, 12], [1800, 13], [1840, 13.6], [1870, 15], [1890, 16.4], [1960, 16.2], [1990, 14.5], [2005, 12], [2018, 8.5], [2032, 5], [2040, 4], [2200, 3.6], [2280, 6.5], [2300, 8], [2340, 9.5], [2380, 14], [2440, 15.4], [2520, 16.5], [2560, 16.5], [2600, 12], [2640, 11.8], [2670, 9.3], [2740, 7.8], [2800, 7.2], [2860, 6.5], [3400, 6.5]])
SFUSS = tab([[0, 3.4], [330, 3.6], [1100, 4.2], [1130, 5], [1180, 5.2], [1250, 5.2], [1330, 5.6], [1390, 5], [1440, 5.4], [1500, 5.0], [2020, 5.0], [2060, 3.2], [2100, 3.2], [2135, 3.6], [2200, 3.6], [2215, 3.2], [2275, 4], [2300, 5.4], [2345, 7], [2375, 12], [2430, 16], [2500, 17.5], [2540, 15], [2600, 14.5], [2660, 11.5], [2720, 12], [2790, 15], [3400, 14]])
SKANTE = tab([[0, 8], [700, 3.6], [780, 4.6], [860, 5.8], [900, 8], [940, 10], [980, 12], [1040, 14], [1100, 14.6], [1130, 12.5], [1180, 14], [1240, 14], [1300, 13], [1390, 13], [1440, 12.6], [1700, 14.5], [1735, 17], [1760, 11], [1840, 12.6], [1960, 14.4], [2010, 14.5], [2035, 14], [2060, 14], [2135, 13.2], [2190, 11.5], [2280, 5.2], [2300, 6.5], [2350, 8.5], [2380, 23], [2440, 24], [2500, 24], [2560, 22], [2600, 22], [2700, 20.5], [2740, 14], [2800, 16], [3400, 16]])
# der Güterbahnhof südlich der Greifswalder Straße: drei Gleise mehr, das Schotterfeld reicht bis an den langen Schuppen
HOF = tab([[0, 12.5], [330, 12.5], [450, 9.5], [560, 1.2], [600, 0], [4000, 0]])
nF = NFUSS(US); nK = NKANTE(US); sF = oB - SFUSS(US) - HOF(US); sK = oB - SKANTE(US)
def an(u):                                              # zwischen den Stationen geradlinig, genau wie im Spiel
    k = np.clip(u / DU, 0, nS - 1.0001); i = int(k); t = k - i; p = PX[i] * (1 - t) + PX[i + 1] * t; n = NX[i] * (1 - t) + NX[i + 1] * t; return p, n / np.hypot(*n)
wert = lambda a, u: float(np.interp(u, US[:len(a)], a))
def P(u, o): p, n = an(u); return (p[0] + n[0] * o, p[1] + n[1] * o)
ACHSE = LineString([tuple(p) for p in PX])
def uo(x, y):                                           # umgekehrt: wo liegt ein Punkt längs und quer
    u = min(max(ACHSE.project(Point(x, y)) / ACHSE.length * (nS - 1) * DU, 0), (nS - 1.001) * DU)
    for _ in range(6): p, n = an(u); d = np.array([-n[1], n[0]]); u = float(np.clip(u + ((x - p[0]) * d[0] + (y - p[1]) * d[1]), 0, (nS - 1.001) * DU))
    p, n = an(u); return u, (x - p[0]) * n[0] + (y - p[1]) * n[1]
def boden(x, y):                                        # Höhe des Einschnitts über der Straße
    u, o = uo(x, y); h = wert(HU, u); a, b, c, d = wert(sF, u), wert(sK, u), wert(nF, u), wert(nK, u)
    if a <= o <= c: return h - .3
    t = (o - c) / max(.3, d - c) if o > c else (a - o) / max(.3, a - b); t = min(1., max(0., t)); return (h - .3) * (1 - t) - .03

# ---- 2. Löcher im Boden: der echte Einschnitt, ohne die Straßen (samt Gehweg) und die Häuser des Spiels
linie = lambda i: LineString([tuple(ND[k]) for k in M['st'][i][5]])
band = lambda i, hw=None: linie(i).buffer(M['st'][i][2] + M['st'][i][3] if hw is None else hw, cap_style=2, join_style=2)
name = lambda i: M['names'][M['st'][i][0]] if M['st'][i][0] is not None and M['st'][i][0] >= 0 else ''
nah = [i for i in range(len(M['st'])) if linie(i).distance(ACHSE) < 60]
STEG = [i for i in nah if M['st'][i][1] == 4 and not name(i) and 2600 < uo(*linie(i).intersection(ACHSE).coords[0] if linie(i).intersects(ACHSE) else (0, 0))[0] < 2650] if any(linie(i).intersects(ACHSE) for i in nah) else []
GREIFH = [i for i in nah if M['st'][i][1] == 4 and 'Greifenhagener' in name(i)]
DECKWEG = [i for i in nah if M['st'][i][1] == 4 and not name(i) and i not in STEG and linie(i).distance(Point(-219, 973)) < 6]
# stoßen zwei Straßen mit einem Knick aneinander, bleibt zwischen ihren geraden Enden ein Keil frei: eine Scheibe am gemeinsamen Knoten schließt ihn
def knick(L):
    n = {}
    for i in L:
        for k in {M['st'][i][5][0], M['st'][i][5][-1]}: n.setdefault(k, []).append(M['st'][i][2] + M['st'][i][3])
    return [Point(*ND[k]).buffer(min(w)) for k, w in n.items() if len(w) > 1]
_S = [i for i in nah if i not in STEG + GREIFH + DECKWEG]
STRASSEN = unary_union([band(i) for i in _S] + knick(_S)); BRG = unary_union([band(i, 3.0) for i in GREIFH]); BRS = unary_union([band(i, 2.9) for i in STEG])
OHNE = {13382}                                          # Kasten vor der Passage der Arcaden, den es nicht gibt
HP = []
for n, h in enumerate(H):
    if n in OHNE: continue
    r = h[7]; r = r[0] if isinstance(r[0], list) else r; q = []
    for i, v in enumerate(r): q.append(v if i < 2 else q[i - 2] + v)
    q = paare(q)
    if len(q) < 3 or ACHSE.distance(Point(*q.mean(0))) > 90: continue
    p = Polygon(q); HP.append(p if p.is_valid else make_valid(p).buffer(0))
HAUS = unary_union(HP)
# im Osten auf dem Damm: das Schotterfeld endet am Güterschuppen, und die Böschung wird zur Stützmauer, wo ein Haus im Weg steht
def platz(i, von, sg, bis):                             # wie weit reicht freier Platz von der Querlage aus nach außen
    a = PX[i] + NX[i] * von; b = a + NX[i] * sg * bis; x = LineString([tuple(a), tuple(b)]).intersection(HAUS.buffer(1.2, join_style=2)); return bis if x.is_empty else Point(*a).distance(x)
DAMMS, DAMMN = [], []
for i in range(80):
    h = max(HU[i] - .3, .07); w = platz(i, oB[i] - 3, -1, 40)
    if sF[i] < oB[i] - 3 - w: sF[i] = oB[i] - 3 - w
    DAMMS.append(round((sF[i] - min(max(.5, h * 1.7), max(.05, platz(i, sF[i] + .1, -1, 40)))) * 100)); DAMMN.append(round((nF[i] + min(max(.5, h * 1.7), max(.05, platz(i, nF[i] - .1, 1, 40)))) * 100))
STOP = unary_union([STRASSEN, BRG, BRS, HAUS.buffer(1.3, join_style=2)])
stueck = lambda g: [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
gross = lambda g: max(stueck(g), key=lambda q: q.area)
def streifen(a, b, i0, i1): q = Polygon([tuple(PX[i] + NX[i] * a[i]) for i in range(i0, i1)] + [tuple(PX[i] + NX[i] * b[i]) for i in range(i1 - 1, i0 - 1, -1)]); return q if q.is_valid else q.buffer(0)
I0 = 79; GANZ = streifen(nK, sK, I0, nS); BETT = streifen(nF, sF, I0, nS)
# hinter den Arcaden (Umrisse aus OpenStreetMap): die offene Lücke über dem Bahnsteig und die zweite Öffnung an der Greifenhagener Brücke; dazwischen liegt der Deckel mit der Halle
LUECKE = Polygon([(-286.4, 955), (-285.2, 963), (-282.3, 981.5), (-280.4, 996.3), (-262.6, 993.7), (-246.6, 990.3), (-240.6, 988.9), (-239.6, 991.6), (-232, 989.3), (-226.8, 987.4), (-223.4, 985.9), (-221.7, 973.2), (-224.4, 967), (-226.6, 962.2), (-228.8, 957.6), (-234.4, 945.6), (-240, 935), (-286, 935)])
OEFF2 = Polygon([(-155.5, 916.2), (-160.9, 916.2), (-161.6, 920.8), (-150.6, 948.2), (-141.2, 953), (-129.2, 947.9), (-146.2, 917.8)])          # endet an beiden Ecken neben der Brüstung der Brücke, davor bleibt Gehweg und im Süden Platz zum Wenden
DECKEL = Polygon([(-161, 874), (-108, 983), (-180, 1030), (-318, 1040), (-312, 925), (-240, 890)])
# Prenzlauer Allee: das Empfangsgebäude steht über dem nördlichen Gleis, davor liegt der Vorplatz. Im Spiel ist die Straße breiter als in echt, darum
# rückt das Haus längs der Gleise 6 m nach Westen, damit davor Platz ist. Schiefes Achsenkreuz: a die Straßenfront entlang nach Norden, b am Gleis entlang nach innen
PH_A = np.array([571.3, 448.2]); PH_e = np.array([.3779, .9258]); PH_w = np.array([-.862, .507])
ph = lambda a, b: tuple(PH_A + PH_e * a + PH_w * b)
PLATZ = Polygon([ph(0, 24), ph(0, -14), ph(26, -14), ph(26, 0), ph(23.4, 15), ph(6.8, 15), ph(6.8, 24)])
# der Imbiss an der Ecke Dänenstraße steht am Rand des Einschnitts über dem nördlichen Gleis
IMBISS = Polygon([(-346.5, 1004), (-347.9, 994), (-358.8, 995.2), (-358.8, 1005)])
ALT = [Polygon(paare(r)) for r in M['rail']]; WEST = box(-3000, -3000, -937, 3000)
offen = GANZ.difference(STOP).difference(PLATZ).difference(IMBISS).difference(WEST).difference(DECKEL.union(BRG.buffer(.01)))
teile = [q for q in stueck(offen) if q.intersection(BETT).area > 150]
alt8 = gross(ALT[8].intersection(WEST))
teile = [gross(unary_union([q, alt8.buffer(.02), q.buffer(.05)]).buffer(-.02)) if q.distance(alt8) < 1 else q for q in teile]
teile += [gross(GANZ.intersection(LUECKE).difference(STOP)), gross(GANZ.buffer(6).intersection(OEFF2).difference(unary_union([BRG, HAUS.buffer(1.3)])))]
LOCH = [Polygon(q.simplify(.12).exterior) for q in teile]; LOCH.sort(key=lambda q: uo(q.centroid.x, q.centroid.y)[0]); NEU = len(LOCH)
LOCH += [ALT[i].buffer(0) for i in (9, 10, 11, 12)]

# ---- 3. Hänge, Stützmauern, Tunnel unter den Straßen
V, VI, F = [], {}, []
def ecke(x, y):
    k = (round(x * 10), round(y * 10))
    if k not in VI: VI[k] = len(V); V.append((k[0], k[1], round(boden(x, y) * 100)))
    return VI[k]
def flaeche(q):
    for t in triangulate(MultiPoint(q.exterior.coords)) if len(q.exterior.coords) > 5 else [q]:
        if t.area < .05 or (len(q.exterior.coords) > 5 and not q.buffer(.01).contains(t.representative_point())): continue
        c = list(t.exterior.coords)[:-1]; c = c[::-1] if not t.exterior.is_ccw else c; e = [ecke(*p) for p in c]
        for k in range(1, len(e) - 1):
            if len({e[0], e[k], e[k + 1]}) == 3: F.append((e[0], e[k], e[k + 1]))
OFFEN = unary_union(LOCH[:NEU])
for i in range(I0, nS - 1):
    if PX[i][0] < -930: break
    for a, b in ((nF, nK), (sF, sK)):
        m = lambda j, t: tuple(PX[j] + NX[j] * (a[j] * (1 - t) + b[j] * t))
        for t0, t1 in ((0, .5), (.5, 1)):
            q = Polygon([m(i, t0), m(i + 1, t0), m(i + 1, t1), m(i, t1)]); q = q if q.is_valid else q.buffer(0)
            if q.area < .2: continue
            for r in stueck(q.intersection(OFFEN)):
                if r.area > .1: flaeche(r)
WAND = []; TOR = []
def stuecke(l, lang=6.):
    n = max(1, math.ceil(l.length / lang)); return [(l.interpolate(k / n, normalized=True).coords[0], l.interpolate((k + 1) / n, normalized=True).coords[0]) for k in range(n)]
linien = lambda g: [q for q in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])) if q.geom_type == 'LineString' and not q.is_empty and q.length > .02]
BB = BETT.buffer(.03)
for n, q in enumerate(LOCH):
    r = np.array(q.exterior.coords)
    for a, b in zip(r[:-1], r[1:]):
        k = LineString([a, b])
        if k.length < .05: continue
        if n >= NEU: WAND.append((a, b, -7.6, -7.6, 1)); continue
        drin = k.intersection(BB) if n < NEU else None
        for l in linien(k.difference(BB)):
            for c, d in stuecke(l):
                h0, h1 = boden(*c), boden(*d)
                if min(c[0], d[0]) < -936.5: WAND.append((c, d, -7.6, -7.6, 1))
                elif min(h0, h1) < -.22: WAND.append((c, d, h0 - .15, h1 - .15, 0))
        for l in linien(drin):
            if min(l.coords[0][0], l.coords[-1][0]) < -936.5 and abs(l.coords[0][0] - l.coords[-1][0]) > .5: WAND.append((l.coords[0], l.coords[-1], -7.6, -7.6, 1)); continue
            (ua, qa), (ub, qb) = uo(*l.coords[0]), uo(*l.coords[-1])
            if abs(ua - ub) < abs(qa - qb) * 1.2: TOR.append((n, l.coords[0], l.coords[-1]))          # nur quer zur Bahn, nicht die Deckelkante längs
            else: WAND += [(c, d, boden(*c) - .15, boden(*d) - .15, 3) for c, d in stuecke(l)]
# die Öffnungen eines Lochs, der Reihe nach verkettet: jede ist ein Portal von Mauer zu Mauer
def portale(n):
    s = [(a, b) for k, a, b in TOR if k == n]; o = []
    while s:
        c = [*s.pop()]; weiter = True
        while weiter:
            weiter = False
            for i, (a, b) in enumerate(s):
                for x, y in ((a, b), (b, a)):
                    if math.dist(c[-1], x) < .3: c.append(y); s.pop(i); weiter = True; break
                    if math.dist(c[0], x) < .3: c.insert(0, y); s.pop(i); weiter = True; break
                if weiter: break
        o.append(c)
    o = [c if uo(*c[0])[1] > uo(*c[-1])[1] else c[::-1] for c in o if LineString(c).length > 6]                  # von Nord nach Süd
    return sorted(o, key=lambda c: np.mean([uo(*p)[0] for p in c]))
PT = [portale(n) for n in range(NEU)]
TUNNEL = []; NAMEN = ['Prenzlauer Allee', 'Dunckerstraße', 'Stahlheimer Straße', 'Greifenhagener Brücke', 'Halle', 'Schönhauser Allee', 'Schönfließer Brücke']
for n in range(NEU - 1):
    a, b = PT[n][-1], PT[n + 1][0]
    if NAMEN[n] == 'Schönhauser Allee': b = [(-347.3, 1000.4), *[p for p in b if p[1] < 996]]          # unter dem Imbiss geht der Tunnel ein Stück weiter
    TUNNEL.append((NAMEN[n], a, b))

# an der Gewölbebrücke der Prenzlauer Allee baut das Spiel die ganze Wand selbst (4), am Empfangsgebäude ist sie aus Klinker (3)
def verl(p): a, b = np.array(p[0]), np.array(p[-1]); d = (b - a) / math.dist(a, b); return LineString([a - d * 14, b + d * 14]).buffer(.35)
GEW = [verl(PT[0][-1]), verl(PT[1][0])]
WAND = [(a, b, h0, h1, 4 if k == 0 and any(g.contains(Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) for g in GEW) else 3 if k == 0 and PLATZ.distance(Point(*a)) < .3 and PLATZ.distance(Point(*b)) < .3 else k) for a, b, h0, h1, k in WAND]
# Zaun an der Kante: 1 Maschenzaun, 2 Geländer (an Straßen und Brücken), 3 Mauerbrüstung am Vorplatz; an Hauswänden keiner
# die Greifenhagener Brücke bringt ihre Brüstung aus genietetem Stahl selbst mit: 3 m über die Öffnung hinaus nach Norden, 9 m nach Süden (baSchoen)
def bruestung(p): a, b = np.array(p[0]), np.array(p[-1]); d = (b - a) / math.dist(a, b); return LineString([a - d * 3, b + d * 9]).buffer(.7)
BRUEST = unary_union([bruestung(p) for n, *t in TUNNEL if n == 'Greifenhagener Brücke' for p in t])
ZAUN = []; GEHWEG = unary_union([STRASSEN, BRG, BRS]).buffer(1.2); QUER = [LineString([a, b]).buffer(.3) for _, a, b in TOR]
for n, q in enumerate(LOCH):
    r = np.array(q.exterior.coords)
    for a, b in zip(r[:-1], r[1:]):
        k = LineString([a, b])
        if k.length < .3: continue
        for c, d in stuecke(k, 9.):
            m = Point((c[0] + d[0]) / 2, (c[1] + d[1]) / 2)
            if HAUS.distance(m) < 2.2 or BRUEST.contains(LineString([c, d])): continue
            if PLATZ.distance(m) < .4:
                if ((m.x - PH_A[0]) * -PH_e[1] + (m.y - PH_A[1]) * PH_e[0]) > -.2: continue                 # am Haus selbst keine Brüstung
                art = 3
            elif IMBISS.distance(m) < .3 or DECKEL.contains(m) or GEHWEG.contains(m) or any(t.contains(m) for t in QUER): art = 2
            else: art = 1
            ZAUN.append((c, d, art))

# ---- 4. Bäume und Büsche, wo wirklich welche stehen
bits = np.unpackbits(np.frombuffer(base64.b64decode(E['busch']), np.uint8), bitorder='little').reshape(-1)[:E['bitfeld']['n'] * E['bitfeld']['reihen']].reshape(E['bitfeld']['reihen'], -1)
grn = np.unpackbits(np.frombuffer(base64.b64decode(E['gruen']), np.uint8), bitorder='little').reshape(-1)[:bits.size].reshape(bits.shape)
def feld(B, x, y): p = ACHSE.project(Point(x, y)); u, o = uo(x, y); i, j = int(round((u - 5) / 3)), int(round((o + 54) / 3)); return bool(B[j, i]) if 0 <= j < B.shape[0] and 0 <= i < B.shape[1] else False
KR = np.array(E['krone'], float).reshape(-1, 3) / 10; KR = KR[np.argsort(-KR[:, 2])]; BAUM = []; innen = OFFEN.buffer(-.5)
def damm(x, y):                                         # Böschung des Damms im Osten: Höhe über der Straße, sonst None
    u, o = uo(x, y); h = wert(HU, u)
    if u > 775 or u < 336 or h < .3: return None
    a = wert(sF, u)
    if a - h * 1.7 - 1 < o < a - .6: return max(0., h * (1 - (a - o) / (h * 1.7 + .01)))
    if u < 452 and 5.2 < o < 5 + h * 2.2: return max(0., h * (1 - (o - 4.6) / (h * 2.2)))
    return None
for x, y, k in KR:
    p = Point(x, y); u, o = uo(x, y)
    if HAUS.distance(p) < 1.6 or any((x - b[0]) ** 2 + (y - b[1]) ** 2 < (2.7 if k < 9 else 3.5) ** 2 for b in BAUM): continue
    if innen.contains(p):
        if wert(sF, u) - 1. < o < wert(nF, u) + 1.: continue
        BAUM.append((x, y, boden(x, y), k))
    else:
        d = damm(x, y)
        if d is not None: BAUM.append((x, y, d, k))
# RANDBAUM: was oben an der Kante steht und der Karte fehlt. Auf Straßen, Wegen und Plätzen nicht, und nicht neben einem Baum, den es schon gibt
GIBT = np.vstack([np.array(M['osm']['tree'], float).reshape(-1, 3)[:, :2] / 10, np.array(json.load(open(WURZEL + '/kiez.json'))['tn'], float).reshape(-1, 3)[:, :2] / 10])
WEGE = unary_union([LineString(paare(p[2])).buffer(p[1] / 20 + .8) for p in M['osm']['path'] if len(p[2]) > 3 and LineString(paare(p[2])).distance(ACHSE) < 60] + [band(i, 1.6) for i in DECKWEG])
KANTE = unary_union([q.exterior for q in LOCH[:NEU]]); FUSS = [LineString([tuple(PX[i] + NX[i] * d[i] / 100) for i in range(30, 80)]) for d in (DAMMN, DAMMS)]; TABU = unary_union([STRASSEN.buffer(.6), *[Point(*ND[k]).buffer(M['st'][i][2] + .6) for i in _S for k in (M['st'][i][5][0], M['st'][i][5][-1])], BRS.buffer(1.5), BRG.buffer(.8), WEGE, PLATZ, IMBISS, DECKEL, HAUS.buffer(2)])
for x, y, k in KR:
    p = Point(x, y); u, o = uo(x, y)
    if innen.contains(p) or OFFEN.contains(p) or k < 4 or TABU.contains(p) or not (KANTE.distance(p) < 12 or (335 < u < 790 and min(f.distance(p) for f in FUSS) < 9 and (o > 7.8 or o < wert(np.array(DAMMS) / 100, u) - .6 if u < 790 else True))): continue
    if u < 790 and wert(sF, u) - 1 < o < 7.6: continue
    if np.hypot(*(GIBT - (x, y)).T).min() < 3.4 or any((x - b[0]) ** 2 + (y - b[1]) ** 2 < (3.4 if k < 9 else 4.3) ** 2 for b in BAUM): continue
    BAUM.append((x, y, 0., k))
BUSCH = []
for u in np.arange(338, (nS - 2) * DU, 3.4):
    for sg in (1, -1):
        for k in range(5):
            q = 1.2 + k * 2.6; o = wert(nF, u) + q if sg > 0 else wert(sF, u) - q; x, y = P(u + (hsh(u, k * sg) - .5) * 2.6, o + (hsh(k, u * sg) - .5) * 1.8); p = Point(x, y)
            if not (feld(bits, x, y) or feld(grn, x, y)) or hsh(x, y) > .62 or HAUS.distance(p) < 1.: continue
            if innen.contains(p): BUSCH.append((x, y, boden(x, y)))
            else:
                d = damm(x, y)
                if d is not None: BUSCH.append((x, y, d))

# ---- 5. Fahrradständer aus OpenStreetMap: Bügel am Gehweg, an einigen stehen Räder, vor den Bahnhöfen mehr
from shapely.strtree import STRtree
K = json.load(open(WURZEL + '/kiez.json')); SEGM = []
for i, st in enumerate(M['st']):
    if st[1] > 3: continue
    q = [ND[k] for k in st[5]]; SEGM += [(*a, *b, st[2], st[3]) for a, b in zip(q[:-1], q[1:]) if math.dist(a, b) > .1]
SEGM = np.array(SEGM); SV = SEGM[:, 2:4] - SEGM[:, :2]; SL = (SV ** 2).sum(1)
def abstand(x, y):                                      # Abstand zu jeder Straßenachse, dazu der Fußpunkt
    t = np.clip(((x - SEGM[:, 0]) * SV[:, 0] + (y - SEGM[:, 1]) * SV[:, 1]) / SL, 0, 1); px = SEGM[:, 0] + SV[:, 0] * t; py = SEGM[:, 1] + SV[:, 1] * t; return np.hypot(x - px, y - py), px, py
ALLE = []
for n, h in enumerate(H):
    if n in OHNE: continue
    q = []
    for i, v in enumerate(h[7][0] if isinstance(h[7][0], list) else h[7]): q.append(v if i < 2 else q[i - 2] + v)
    q = paare(q)
    if len(q) > 2: p = Polygon(q); ALLE.append(p if p.is_valid else p.buffer(0))
HT = STRtree(ALLE); LT = STRtree(LOCH)
o3 = lambda a, n: np.array(a, float).reshape(-1, n)[:, :2] / 10
HIND = np.vstack([o3(M['osm']['tree'], 3), o3(K['tn'], 3), o3(K['licht'], 3), o3(K['litf'], 2), o3(K['pump'], 2), o3(K['post'], 2), o3(K['uhr'], 2), o3(dict(K['ampel'])['m'] if isinstance(K['ampel'], list) else K['ampel']['m'], 3)])
def rand_(p):                                           # Bäume und Lampen, die auf der Fahrbahn stünden, rückt das Spiel an den Bordstein
    d, px, py = abstand(*p); i = int(np.argmin(d - SEGM[:, 4])); return p if d[i] > SEGM[i, 4] + 1.9 or d[i] < .5 else np.array([px[i] + (p[0] - px[i]) / d[i] * (SEGM[i, 4] + 1.9), py[i] + (p[1] - py[i]) / d[i] * (SEGM[i, 4] + 1.9)])
HIND = np.array([rand_(p) for p in HIND]); STATION = np.array([s[1] for s in M['sst'] + M['ust']], float) / 10; STATION = np.vstack([STATION, [[1330, 60]]])
X0, Y0, X1, Y1 = M['play']; RADW = np.array(E['radweg'], float).reshape(-1, 5); BUEGEL, belegt = [], []; ZR = ZB = 0
for x, y, pl, fl in np.array(E['rad'], float).reshape(-1, 4):
    x /= 10; y /= 10; fl = int(fl)
    if fl & 19 or not (X0 + 15 < x < X1 - 15 and Y0 + 15 < y < Y1 - 15) or pl < 2: continue
    d, px, py = abstand(x, y); i = int(np.argmin(d - SEGM[:, 4])); hw, e = SEGM[i, 4], SV[i] / math.sqrt(SL[i])
    if d[i] < hw * .5: continue
    if d[i] < hw + 1.25: x, y = px[i] + (x - px[i]) / d[i] * (hw + 1.25), py[i] + (y - py[i]) / d[i] * (hw + 1.25)
    if fl & 8 and d[i] > hw + 1.25:
        w = RADW[np.argmin(np.hypot((RADW[:, 0] + RADW[:, 2]) / 20 - x, (RADW[:, 1] + RADW[:, 3]) / 20 - y))]; v = np.array([w[2] - w[0], w[3] - w[1]]); e = v / np.hypot(*v) if np.hypot(*v) > 8 else e
    n = int(np.clip(round(pl / 2), 1, 7)); q = np.array([-e[1], e[0]]); gut = []
    for ver in (0, 2.4, -2.4, 4.8, -4.8):
        gut = []
        for k in range(n):
            c = np.array([x, y]) + e * (ver + (k - (n - 1) / 2) * 1.15); ok = True
            for s in (-.9, .9):
                r = c + q * s; D = abstand(*r)[0]
                if (D - SEGM[:, 4]).min() < .25 or any(ALLE[j].distance(Point(*r)) < .35 for j in HT.query(Point(*r).buffer(.6))) or any(LOCH[j].distance(Point(*r)) < .6 for j in LT.query(Point(*r).buffer(.8))) or PLATZ.contains(Point(*r)) or IMBISS.contains(Point(*r)): ok = False
            if ok and np.hypot(*(HIND - c).T).min() > .95 and not any(abs(c[0] - b[0]) < 1.1 and abs(c[1] - b[1]) < 1.1 for b in belegt): gut.append(k)
        if len(gut) >= max(1, n * .6): break
    if not gut: continue
    a, b = gut[0], gut[0]
    for k in gut[1:]:
        if k == b + 1: b = k
        else: break
    n2 = b - a + 1; c0 = np.array([x, y]) + e * (ver + (a - (n - 1) / 2) * 1.15); voll = .78 if np.hypot(*(STATION - c0).T).min() < 95 else 0 if hsh(x, y) < .34 else .16 + .42 * hsh(y, x); m = 0
    for k in range(n2 * 2):
        if hsh(x * 3.1 + k * 7.7, y * 1.3 - k) < voll: m |= 1 << k; ZR += 1
    belegt += [c0 + e * 1.15 * k for k in range(n2)]; ZB += n2; BUEGEL.append((c0[0], c0[1], math.atan2(e[1], e[0]), n2, m))

# ---- 6. Schreiben
dz = lambda v: int(round(v * 10)); zt = lambda v: int(round(v * 100))
flach = lambda L: [w for p in L for w in (dz(p[0]), dz(p[1]))]
AUS = {
    'q': 'Gleise, Bahnsteige, Fahrradständer: OpenStreetMap (ODbL). Hänge und Bäume: DGM1, DOM1 Geoportal Berlin. Siehe werkzeug/bahn.',
    'neu': NEU,
    'damm': [DAMMN, DAMMS],
    'loch': [flach(list(q.exterior.coords)[:-1]) for q in LOCH],
    'st': [w for i in range(nS) for w in (dz(PX[i][0]), dz(PX[i][1]), int(round(math.atan2(NX[i][1], NX[i][0]) * 1e4)), zt(oS[i]), zt(oA[i]), zt(oB[i]), zt(sF[i]), zt(nF[i]), zt(HU[i]))],
    'hang': {'p': [w for v in V for w in v], 'f': [w for f in F for w in f]},
    'wand': [[*flach([a, b]), zt(h0), zt(h1), k] for a, b, h0, h1, k in WAND],
    'tun': [[n, flach(a), flach(b)] for n, a, b in TUNNEL],
    'zaun': [w for a, b, k in ZAUN for w in (*flach([a, b]), k)],
    'baum': [w for x, y, h, k in BAUM for w in (dz(x), dz(y), zt(h), dz(k))],
    'busch': [w for x, y, h in BUSCH for w in (dz(x), dz(y), zt(h))],
    'ohne': sorted(OHNE),
    'rad': [w for x, y, a, n, m in BUEGEL for w in (dz(x), dz(y), int(round(a * 1000)), n, m)],
}
json.dump(AUS, open(WURZEL + '/bahn.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__':
    print('bahn.json', os.path.getsize(WURZEL + '/bahn.json'), 'Bytes | Stationen', nS, '| Löcher', len(LOCH), '| Hang', len(V), 'Ecken', len(F), 'Dreiecke | Wände', len(WAND), '| Zaun', len(ZAUN), '| Bäume', len(BAUM), '| Büsche', len(BUSCH), '| Ständer', len(BUEGEL), 'Bügel', ZB, 'Räder', ZR)
    for n, a, b in TUNNEL: print(n, 'Portal Ost', [tuple(np.round(p, 1)) for p in a], 'West', [tuple(np.round(p, 1)) for p in b])
    for i, q in enumerate(LOCH): print(i, 'Ecken', len(q.exterior.coords), 'Fläche %.0f' % q.area, 'Portale', len(PT[i]) if i < NEU else '-')
    # Prüfung: keine Öffnung darf als Nadel in eine Straße stechen, und jede Kante an einer Straße braucht Zaun, Brüstung oder Hauswand
    zu = unary_union([LineString([a, b]).buffer(.3) for a, b, _ in ZAUN] + [BRUEST, HAUS.buffer(2.3)])
    for i, q in enumerate(LOCH[:NEU]):
        nadel = [r for r in stueck(q.difference(q.buffer(-.3, join_style=2).buffer(.32, join_style=2, mitre_limit=20))) if r.length > 3]
        frei = [l for l in linien(q.exterior.difference(zu)) if l.length > .5 and unary_union([STRASSEN, BRG, BRS]).distance(l) < 8]
        if nadel or frei: print('FEHLER an Öffnung', i, 'Nadeln', [tuple(np.round(r.centroid.coords[0], 1)) for r in nadel], 'offene Kanten', [(round(l.length, 1), tuple(np.round(l.centroid.coords[0], 1))) for l in frei])

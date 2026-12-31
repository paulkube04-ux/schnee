"""Baut kiez.json: was eine Straße wiedererkennbar macht, aus offenen Daten des Landes Berlin (dl-de/zero-2.0).
Aufbau siehe LIESMICH.md. Aufruf: python3 kiez.py [/tmp/geo2]"""
import json, sys, os, collections, numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, Point, shape
from shapely.strtree import STRtree
from shapely import make_valid, points
GEO = sys.argv[1] if len(sys.argv) > 1 else '/tmp/geo2'
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
L = json.load(open(HERE + '/lage.json')); Ri = np.array(L['Ri']); c0 = np.array(L['c0']); off = np.array(L['off'])
tf = lambda p: (np.asarray(p, float)[..., :2] - c0) @ Ri.T + off
feats = lambda n: json.load(open(f'{GEO}/{n}.json'))['features']
M = json.load(open(REPO + '/map.json')); H = json.load(open(REPO + '/haeuser.json'))
X0, Y0, X1, Y1 = M['box']; inb = lambda p: (p[:, 0] > X0 + 3) & (p[:, 0] < X1 - 3) & (p[:, 1] > Y0 + 3) & (p[:, 1] < Y1 - 3)
def pts(n):                       # Punkt je Objekt (bei Flächen und Linien die Mitte)
    F = feats(n); q = []
    for f in F:
        g = f['geometry']; c = g['coordinates']
        q.append(c if g['type'] == 'Point' else c[0] if g['type'] == 'MultiPoint' else shape(g).centroid.coords[0])
    P = tf(q); k = inb(P); return P[k], [f['properties'] for f, j in zip(F, k) if j], [f for f, j in zip(F, k) if j]
dm = lambda v: int(round(float(v) * 10))
out = {}

# ---- Bäume: Gattung, Höhe, Krone zu jedem Baum der Karte, dazu die Bäume, die der Karte fehlen
GAT = {'Tilia': 1, 'Acer': 2, 'Platanus': 3, 'Aesculus': 4, 'Robinia': 5, 'Populus': 6, 'Betula': 7, 'Quercus': 8, 'Fraxinus': 9, 'Carpinus': 10, 'Corylus': 11, 'Prunus': 12, 'Crataegus': 12, 'Sorbus': 12, 'Malus': 12, 'Pyrus': 12, 'Ulmus': 9, 'Ginkgo': 13, 'Pinus': 14, 'Picea': 14, 'Taxus': 14}
P1, A1, _ = pts('strassenbaeume'); P2, A2, _ = pts('anlagenbaeume')
KP = np.vstack([P1, P2]); KA = A1 + A2; street = np.r_[np.ones(len(P1), bool), np.zeros(len(P2), bool)]
num = lambda v: float(str(v).replace(',', '.')) if v not in (None, '', 'None') else 0.
def code(a):
    g = GAT.get((a.get('gattung') or '').capitalize(), 0); h = min(35, round(num(a.get('baumhoehe')))); k = min(25, round(num(a.get('kronedurch'))))
    return g * 10000 + int(h) * 100 + int(k)
K = [code(a) for a in KA]
O = np.array(M['osm']['tree'], float).reshape(-1, 3)[:, :2] / 10
T = cKDTree(KP); d, i = T.query(O, distance_upper_bound=3.5)
used = set(); ta = []
for dd, j in zip(d, i):
    if np.isfinite(dd): ta.append(K[j]); used.add(int(j))
    else: ta.append(0)
dO, _ = cKDTree(O).query(KP); new = [j for j in range(len(KP)) if street[j] and j not in used and dO[j] > 4]
out['ta'] = ta; out['tn'] = [v for j in new for v in (dm(KP[j][0]), dm(KP[j][1]), K[j])]
print('Bäume: Karte', len(O), 'mit Kataster', sum(1 for v in ta if v), 'neu', len(new), collections.Counter(v // 10000 for v in ta).most_common(8))

# ---- Häuser: Baualter und Denkmal
S = []; EDG = []                    # je Haus: Umriss; alle freien Wände
for hi, h in enumerate(H):
    party = set(h[8][::3]); ei = 0; R = []
    for r in h[7]:
        a = np.array(r, float).reshape(-1, 2).cumsum(0) / 10; R.append(a); n = len(a); s = 1 if (ar := (a[:, 0] * np.roll(a[:, 1], -1) - np.roll(a[:, 0], -1) * a[:, 1]).sum()) > 0 else -1
        for k in range(n):
            b = a[(k + 1) % n]
            if ei not in party and np.hypot(*(b - a[k])) > 2.2: EDG.append((hi, ei, *a[k], *b))
            ei += 1
    p = make_valid(Polygon(R[0])); S.append(p if p.area > 0 else Point(R[0][0]).buffer(.5))
cen = [p.representative_point() for p in S]
BL = [(make_valid(Polygon(tf(f['geometry']['coordinates'][0]))), f['properties']) for f in feats('ua_gebaeudealter_baualter')]; bt = STRtree([b[0] for b in BL])
DK = [make_valid(Polygon(tf(q[0]))) for f in feats('denkmale') if f['properties']['typ'] in ('Baudenkmal', 'Gesamtanlage') for q in f['geometry']['coordinates']]; dt = STRtree(DK)
DEC = {'x_bis_1900': 0, 'x1901_1910': 0, 'x1911_1920': 0, 'x1921_1930': 1, 'x1931_1940': 1, 'x1941_1950': 1, 'x1951_1960': 2, 'x1961_1970': 2, 'x1971_1980': 2, 'x1981_1990': 2, 'x1991_2000': 3, 'x2001_2010': 3, 'x2011_2015': 3}
def share(p):
    c = np.zeros(4)
    for k, v in DEC.items():
        if p.get(k): c[DEC[k]] += 2 if '-' in str(p[k]) else float(p[k])
    return c / c.sum() if c.sum() else np.array([.7, .1, .1, .1])
# Geschosshöhe trennt Alt- von Neubau: Gründerzeit rund 3,8 m je Geschoss, 1920er 3,2 m, danach 2,8 bis 3,0 m. Der Block sagt, was dort überhaupt steht
MU = np.array([3.85, 3.3, 3.0, 3.1]); SG = np.array([.42, .25, .25, .28]); ac = []
for hi, h in enumerate(H):
    if h[1] != 0: ac.append(9); continue
    b = [BL[j][1] for j in bt.query(cen[hi]) if BL[j][0].contains(cen[hi])]; pr = share(b[0]) if b else np.array([.7, .1, .1, .1])
    fh = h[3] / 8 / max(1, h[2]); den = any(DK[j].contains(cen[hi]) for j in dt.query(cen[hi]))
    if h[2] < 3: a = 0
    else: a = int(np.argmax((pr + .03) * np.exp(-((min(fh, 4.2) - MU) / SG) ** 2 / 2) / SG))
    if den and a > 1: a = 0
    ac.append(a + (5 if den and a == 0 else 0))
out['alter'] = ''.join(map(str, ac)); print('Baualter 0 Gründerzeit, 1 1920-45, 2 Nachkrieg, 3 ab 1990, 5 Gründerzeit-Denkmal, 9 sonst:', collections.Counter(ac))

# ---- Hauseingänge: an die nächste freie Wand; wo ein Laden sitzt, bleibt der Laden
E = np.array(EDG); mid = cKDTree((E[:, 2:4] + E[:, 4:6]) / 2)
def wall(p, rad=6.):
    best = None
    for k in mid.query_ball_point(p, 45):
        a, b = E[k, 2:4], E[k, 4:6]; v = b - a; l = np.hypot(*v); t = np.clip((p - a) @ v / l ** 2, 0, 1); q = np.hypot(*(p - a - v * t))
        if q < rad and (best is None or q < best[0]): best = (q, k, t, l)
    return best
SH = np.array([[s[1] / 10, s[2] / 10, s[4] / 10] for s in M['shops']]); sT = cKDTree(SH[:, :2])
D, DA, _ = pts('ao_gebaeudeeingang'); tb = []; seen = collections.defaultdict(list); drop = 0
for p, a in zip(D, DA):
    w = wall(p)
    if not w: continue
    _, k, t, l = w; q = E[k, 2:4] + (E[k, 4:6] - E[k, 2:4]) * t
    if any(np.hypot(*(SH[j, :2] - q)) < SH[j, 2] / 2 + .9 for j in sT.query_ball_point(q, 8)): drop += 1; continue
    s = np.clip(t * l, 1.1, l - 1.1)
    if any(abs(s - o) < 2.4 for o in seen[k]): continue
    seen[k].append(s); tb += [int(E[k, 0]), int(E[k, 1]), dm(s), int(a['egt'])]
out['tuer'] = tb; print('Eingänge', len(D), 'gesetzt', len(tb) // 4, 'Laden statt Tür', drop)

# ---- Straßenmöbel und Laternen
for key, n in (('litf', 'ag_werbesaeule'), ('pump', 'af_wasserpumpen_brunnen'), ('post', 'ak_briefkasten'), ('uhr', 'ad_uhr')):
    p, _, _ = pts(n); out[key] = [dm(v) for q in p for v in q]; print(key, len(p))
p, _, F = pts('br_fahrgastunterstand'); w = []
for q, f in zip(p, F):
    r = shape(f['geometry']).minimum_rotated_rectangle; c = tf(np.array(r.exterior.coords)) if r.geom_type == 'Polygon' else None
    if c is None: continue
    e = [c[1] - c[0], c[2] - c[1]]; ln = [np.hypot(*v) for v in e]; k = int(ln[1] > ln[0]); w += [dm(q[0]), dm(q[1]), int(round(np.arctan2(e[k][1], e[k][0]) * 1000)), dm(ln[k])]
out['halt'] = w; print('Wartehäuschen', len(w) // 4)
LT = {'Lichtmast mit Auslegerleuchte': 1, 'Lichtmast mit Aufsatzleuchte': 2, 'Lichtmast mit Ansatzleuchte': 3, 'Lichtmast mit Doppelausleger': 4, 'Lichtmast mit Zwillingsausleger': 4, 'Gas-Hängeleuchte': 5}
p, a, _ = pts('beleuchtung'); out['licht'] = [v for q, b in zip(p, a) if b['leuchtentyp'] in LT for v in (dm(q[0]), dm(q[1]), LT[b['leuchtentyp']])]; print('Laternen', len(out['licht']) // 3)

# ---- Bäume der Karte, die in einem Haus stünden (map.json kennt die nachgetragenen Häuser nicht): das Spiel lässt sie weg
def _ring(v):
    v = list(v)
    for i in range(2, len(v)): v[i] += v[i - 2]
    return np.array(v, float).reshape(-1, 2) / 10
_hp = [make_valid(Polygon(_ring(h[7][0]), [_ring(r) for r in h[7][1:]])).buffer(-0.4) for h in H]; _ht = STRtree(_hp)
_tp = np.vstack([np.array(M['osm']['tree']).reshape(-1, 3)[:, :2]] + [np.array(c[2]).reshape(-1, 2) for c in M.get('court', []) if len(c[2])])
_in = sorted(set(_ht.query(points(_tp / 10), predicate='within')[0].tolist()))
out['weg'] = [int(v) for i in _in for v in _tp[i]]; print('Bäume im Haus', len(_in))
# ---- Zäune, Mauern, Hecken (zaun.py)
if os.path.exists(HERE + '/zaun.json'): out['zaun'] = json.load(open(HERE + '/zaun.json')); print('Zäune', len(out['zaun']))
# ---- Durchfahrten (durchfahrt.py)
if os.path.exists(HERE + '/durch.json'): out['durch'] = json.load(open(HERE + '/durch.json')); print('Durchfahrten, Hausteile', len(out['durch']))
# ---- Gefälle der Straßen (../gelaende/gefaelle.py)
if os.path.exists(HERE + '/../gelaende/gefaelle.json'): out['gef'] = json.load(open(HERE + '/../gelaende/gefaelle.json'))
# ---- Hügel aus dem Höhenmodell (../gelaende/huegel.py)
if os.path.exists(HERE + '/../gelaende/huegel.json'): out['huegel'] = json.load(open(HERE + '/../gelaende/huegel.json')); print('Hügelgitter', len(out['huegel']))
# ---- geschlossener Kartenrand (../robo/rand.py)
if os.path.exists(HERE + '/../robo/rand.json'): out['rand'] = json.load(open(HERE + '/../robo/rand.json')); print('Randmauer, Stücke', len(out['rand']['mauer']))
# ---- gemessene Fassadenfarben (../farben)
if os.path.exists(HERE + '/../farben/farbe.json'):
    fb = json.load(open(HERE + '/../farben/farbe.json'))
    if len(fb) == len(H): out['farbe'] = fb
    else: print('farbe.json passt nicht zu haeuser.json, neu berechnen')
# Mauerpark (../gelaende/mauerpark.py schreibt direkt in kiez.json)
if os.path.exists(REPO + '/kiez.json'):
    mp = json.load(open(REPO + '/kiez.json')).get('mp')
    if mp: out['mp'] = mp
    pk = json.load(open(REPO + '/kiez.json')).get('pk')            # Parks und Plätze (../parks/parks.py)
    if pk: out['pk'] = pk
    fg = json.load(open(REPO + '/kiez.json')).get('fugen')         # Spalten zwischen Häusern (../haeuser/fugen.py)
    if fg: out['fugen'] = fg
    am = json.load(open(REPO + '/kiez.json')).get('ampel')         # Ampelmasten und Richtungspfeile (ampel.py)
    if am: out['ampel'] = am
    sg = json.load(open(REPO + '/kiez.json')).get('steig')         # Gehweg vor einer Hauswand, an der eine Straße endet (../haeuser/ueberbau.py)
    if sg: out['steig'] = sg
s = json.dumps(out, separators=(',', ':')); open(REPO + '/kiez.json', 'w').write(s); print('kiez.json', len(s) // 1000, 'kB')

#!/usr/bin/env python3
"""Mauerpark, Jahn-Stadion und Max-Schmeling-Halle: Gelände aus dem Höhenmodell, dazu die Säulenbäume der ganzen Stadt.
   python3 mauerpark.py <Ordner mit den entpackten dgm1_33_*.xyz> <anlagenbaeume.json> <strassenbaeume.json>
   schreibt den Schlüssel "mp" in kiez.json: {"h": Höhengitter wie "huegel", "s": [Baum-x, Baum-y, Höhe in dm, ...]}
Quellen: Geoportal Berlin, DGM1 und Baumbestand (dl-de/zero-2.0). Lage und Maße der Gebäude in index.html (MP) stammen aus LoD2, DOM1 und den TrueOrthophotos 2022
(Stand vor dem Abriss des Stadions).
Das Straßennetz liegt im Spiel auf Höhe 0. Gespeichert wird die Höhe über dem Gelände ringsum, mal 0,85 wie die übrigen Gebäudehöhen dort."""
import sys, os, glob, json
import numpy as np, pandas as pd, shapely
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt, label
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'
L = json.load(open(ROOT + 'werkzeug/kiez/lage.json')); Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off')); M = json.load(open(ROOT + 'map.json')); N = np.array(M['nodes'], float).reshape(-1, 2) / 10
E0, N0 = 390000, 5822000; G = np.full((2000, 4000), np.nan, np.float32)
for f in glob.glob(sys.argv[1] + '/dgm1_33_39[02]_5822*.xyz'):
    a = pd.read_csv(f, sep=r'\s+', header=None).values; G[(a[:, 1] - N0).astype(int), (a[:, 0] - E0).astype(int)] = a[:, 2]
def hoehe(p): q = (np.asarray(p, float) - off) @ np.linalg.inv(Ri.T) + c0; return map_coordinates(G, [q[:, 1] - N0 - .5, q[:, 0] - E0 - .5], order=1, mode='nearest')
F = .85
# Halle: Rechteck hinter der Glasfront, s quer, t nach vorn (Am Falkplatz)
HC, HX, HY, HB, HT = np.array([-958.7, 505.6]), np.array([.9496, .3134]), np.array([-.3134, .9496]), 110., 98.
hall = Polygon([HC + HX * s + HY * t for s, t in ((-HB, -HT), (HB, -HT), (HB, 0), (-HB, 0))])
# Stadion: Achse des Spielfelds, Abstand zur Strecke zwischen den Kurvenmittelpunkten
SC, SA, SB = np.array([-882.2, 264.]), np.array([-.319, .948]), np.array([.948, .319]); PITCH = 2.; R0, R1, R2 = 53., 57., 74.5
haupt = Polygon([SC + SB * b + SA * a for b, a in ((62, -35), (102, -35), (102, 34), (62, 34))])
st = 2.5; gx = np.arange(-1072.5, -742.4, st); gy = np.arange(12.5, 465.1, st); A, B = np.meshgrid(gx, gy); q = np.c_[A.ravel(), B.ravel()]; S = A.shape
# Höhe des Geländes ringsum als weiche Fläche
rand = np.array([(-1068, y) for y in range(20, 470, 25)] + [(x, 26 + (x + 1000) * .12) for x in range(-1000, -745, 25)] + [(-748, y) for y in range(60, 400, 25)] + [(-815, 440), (-790, 420), (-770, 400), (-800, 460)], float)
basis = RBFInterpolator(rand, hoehe(rand), smoothing=30, kernel='thin_plate_spline')(q).reshape(S)
h = gaussian_filter(hoehe(q).reshape(S), .6) - basis - .2
strasse = unary_union([LineString(N[s[5]]).buffer(s[2] + s[3] + 2) for s in M['st'] if s[1] <= 3 and len(s[5]) > 1]); inn = lambda p: shapely.contains_xy(p, *q.T).reshape(S)
in_h, in_hp = inn(hall), inn(haupt.buffer(1))
# die Schüssel: ebenes Feld, Rasenstreifen, Ränge bis zum Kranz. Wo der Abriss den Kranz schon angegraben hat (Osten), wird er zwischen den Enden ergänzt
d = q - SC; al, be = (d @ SA).reshape(S), (d @ SB).reshape(S); R = np.hypot(be, np.sign(al) * np.maximum(np.abs(al) - 42.2, 0)); th = np.degrees(np.arctan2(al, be))
ring = [(t, np.median(h[(np.abs((th - t + 180) % 360 - 180) < 6) & (R > 75) & (R < 80)])) for t in range(-180, 180, 5) if not -55 < t < 48]; tt, rr = np.array(ring).T
tt = np.r_[tt, tt[tt < -100] + 360, tt[tt > 100] - 360]; rr = np.r_[rr, rr[:np.sum(np.array(ring)[:, 0] < -100)], rr[np.array(ring)[:, 0] > 100]]; o = np.argsort(tt); kranz = gaussian_filter(np.interp(th, tt[o], rr[o]), 1)
ost = (np.abs(al) < 37) & (be > 0)
rang = np.where(R < R0, PITCH, np.where(R < R1, PITCH + (R - R0) / 4 * .8, PITCH + .8 + (R - R1) / (R2 - R1) * (kranz / 1 * F - PITCH - .8)))
h = h * F; angegraben = (th > -55) & (th < 48) & (R >= R2) & (R < 92); h = np.where(angegraben, np.maximum(h, kranz * F * np.clip((92 - R) / 12, 0, 1)), h)
h = np.where(R < R2, rang, h); h = np.where(ost & (R >= R0 - 1) & (R < 104), np.where(be < 63, PITCH, h), h)
# östlich der Haupttribüne liegt der Parkplatz auf Straßenhöhe
h = np.where(np.abs(al) < 60, h * np.clip(np.clip((np.abs(al) - 36) / 24, 0, 1) + np.clip((98 - be) / 4, 0, 1), 0, 1), h)
# Bearpit: ebene Bühne, dahinter steigt der Hang im Fächer der Sitzreihen überall gleich an, damit die Reihen im Boden sitzen
bv = q - (-1022.4, 244); bp = np.hypot(*bv.T).reshape(S); bw = np.arctan2(bv[:, 1], bv[:, 0]).reshape(S); faecher = (bw > -.95) & (bw < 1.17)
prof = np.maximum.accumulate([np.percentile(h[faecher & (np.abs(bp - r) < 1.8)], 85) for r in np.arange(9, 33)]); prof -= prof[0]
rand_ = bp * np.maximum(0, np.maximum(-.95 - bw, bw - 1.17)); k = np.clip(1 - rand_ / 11, 0, 1); k = k * k * (3 - 2 * k) * np.clip((37 - bp) / 6, 0, 1)
h = np.where((bp >= 8) & (np.abs(bw) < 2), h + (np.interp(bp, np.arange(9, 33), prof) - h) * k, h); h = np.where(bp < 9, np.minimum(h, .05), h)
# die Parkplätze östlich der Halle und des Stadions sind eben
park = unary_union([Polygon(p) for p in ([(-848, 542), (-840, 544), (-794, 402), (-814, 392), (-834, 444)], [(-806, 388), (-780, 368), (-768, 336), (-740, 240), (-700, 228), (-700, 156), (-728, 156), (-744, 228), (-768, 280), (-772, 296), (-784, 336), (-808, 352)])]).buffer(1.5)
h = h * np.clip(distance_transform_edt(~inn(park)) * st / 7, 0, 1)
frei = ~inn(strasse); frei[0] = frei[-1] = False; frei[:, 0] = frei[:, -1] = False
w = np.clip(distance_transform_edt(frei) * st / 8, 0, 1); w = w * w * (3 - 2 * w); h = np.clip(h, 0, 30) * w
voll = in_h | in_hp; steil = .46; g = np.where(voll, 99, h)
for _ in range(120):
    o_ = g; v = np.pad(g, 1, mode='edge'); g = np.minimum.reduce([g] + [v[1 + a:v.shape[0] - 1 + a, 1 + b:v.shape[1] - 1 + b] + steil * st * np.hypot(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]); g = np.where(voll, 99, g)
    if np.abs(np.where(voll, 0, o_ - g)).max() < .01: break
tief = distance_transform_edt(voll) * st > 3; h = np.where(voll, np.where(tief, 0, gaussian_filter(np.where(voll, 0, g), 1)), g)
h[h < .12] = 0
lb, n = label(h > 0); h[np.isin(lb, [i for i in range(1, n + 1) if h[lb == i].max() < 1])] = 0      # Bodenwellen abseits des Hangs weg
z = np.round(h * 10).astype(int).ravel(); r = []; n = 0
for v in z:
    if v <= 0: n += 1; continue
    if n: r.append(-n); n = 0
    r.append(int(v))
if n: r.append(-n)
# Säulenbäume: Pyramidenpappeln und Pyramideneichen, schmal und hoch
tf = lambda p: (np.asarray(p, float)[..., :2] - c0) @ Ri.T + off; num = lambda v: float(str(v).replace(',', '.')) if v not in (None, '', 'None') else 0.
O = np.array(M['osm']['tree'], float).reshape(-1, 3)[:, :2]; from scipy.spatial import cKDTree; T = cKDTree(O / 10); s = {}
for f in sys.argv[2:4]:
    D = json.load(open(f)); 
    for x in (D['features'] if isinstance(D, dict) else D):
        a = x['properties']
        if not any(k in (a.get('art_bot') or '') for k in ('Italica', 'Fastigiata', 'Pyramidalis', 'Columnar')): continue
        c = x['geometry']['coordinates']; c = c[0] if isinstance(c[0], list) else c; dd, j = T.query(tf(c), distance_upper_bound=3.5)
        if np.isfinite(dd): pop = 'Populus' in a['art_bot']; s[int(j)] = [int(O[j][0]), int(O[j][1]), int(round(10 * min(23, max(9 if pop else 7, num(a.get('baumhoehe')) or 14))))]
K = json.load(open(ROOT + 'kiez.json')); K['mp'] = {'h': [float(gx[0]), float(gy[0]), st, len(gx), len(gy), r], 's': [v for t in s.values() for v in t]}
json.dump(K, open(ROOT + 'kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
gy_, gx_ = np.gradient(np.where(voll, np.nan, h), st); print(f'Gelände bis {h.max():.1f} m, Kranz {kranz.min() * F:.1f} bis {kranz.max() * F:.1f} m, steilste Stelle {np.nanmax(np.hypot(gx_, gy_)) * 100:.0f} %, {len(r)} Werte, {len(s)} Säulenbäume, kiez.json {os.path.getsize(ROOT + "kiez.json") // 1000} kB')
if len(sys.argv) > 4: np.save(sys.argv[4], h)

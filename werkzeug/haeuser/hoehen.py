"""Prüft die Höhe jedes Hauses am Oberflächenmodell bDOM (Geoportal Berlin, dl-de/zero-2.0, ein Wert je Quadratmeter, Stand April 2026) und hebt Häuser an,
die im Spiel viel zu niedrig sind. Ursache im amtlichen 3D-Modell: Wo keine Höhe gemessen war, steht dort der Platzhalter 3 m, auch bei fünf Geschossen.
Zu hohe Häuser fasst das Skript nicht an: Das sind Häuser, die im Spiel weiter hinten stehen als in echt (ruecken.py), dort misst es den Hof.
Aufruf: python3 hoehen.py [bDOM-Verzeichnis]   (lädt fehlende Kacheln, danach fugen.py und den Prüfroboter). Kantennummern bleiben gleich."""
import json, os, sys, io, zipfile, urllib.request, collections
import numpy as np, shapely
from shapely.geometry import LineString
from shapely.strtree import STRtree
import heilen
REPO = heilen.REPO; DIR = sys.argv[1] if len(sys.argv) > 1 else '/tmp/bdom'; os.makedirs(DIR, exist_ok=True)
L = json.load(open(REPO + 'werkzeug/kiez/lage.json')); Rm = np.linalg.inv(np.array(L['Ri'])); c0 = np.array(L['c0']); off = np.array(L['off']); G = {}
for a in (390, 392, 394):
    for b in (5818, 5820, 5822):
        f = f'{DIR}/{a}_{b}'
        if not os.path.exists(f + '.npy'):
            if not os.path.exists(f + '.zip'):
                try: open(f + '.zip', 'wb').write(urllib.request.urlopen(f'https://gdi.berlin.de/data/bdom/atom/{a}_{b}.zip', timeout=300).read())
                except Exception: continue
            z = zipfile.ZipFile(f + '.zip'); v = np.loadtxt(io.BytesIO(z.read(z.namelist()[0]))); g = np.full((2000, 2000), np.nan, np.float32)
            g[(v[:, 1] - b * 1000).astype(int).clip(0, 1999), (v[:, 0] - a * 1000).astype(int).clip(0, 1999)] = v[:, 2]; np.save(f + '.npy', g)
        G[a, b] = np.load(f + '.npy')
def hoehe(p):                                          # Spielkoordinaten -> Meter über NHN
    u = (np.atleast_2d(p) - off) @ Rm.T + c0; o = np.full(len(u), np.nan); a = (u[:, 0] // 2000 * 2).astype(int); b = (u[:, 1] // 2000 * 2).astype(int)
    for k, g in G.items(): m = (a == k[0]) & (b == k[1]); o[m] = g[(u[m, 1] - k[1] * 1000).astype(int), (u[m, 0] - k[0] * 1000).astype(int)]
    return o

H = json.load(open(REPO + 'haeuser.json')); AL = json.load(open(REPO + 'kiez.json'))['alter']; P = [heilen.poly(h[7]) for h in H]; T = STRtree(P); neu = {}; Z = collections.Counter()
Q = np.stack(np.meshgrid(np.arange(-40, 41, 5), np.arange(-40, 41, 5)), -1).reshape(-1, 2)
for i, h in enumerate(H):
    if h[1] >= 4 or i >= 12932: continue               # Kirchen; ab 12932 nachgetragene, teils verschobene Häuser
    p = P[i].buffer(-.6)
    if p.is_empty: continue
    x0, y0, x1, y1 = p.bounds; g = np.stack(np.meshgrid(np.arange(x0, x1, .8), np.arange(y0, y1, .8)), -1).reshape(-1, 2); g = g[shapely.contains_xy(p, g)]
    if len(g) < 12: continue
    c = np.array(p.representative_point().coords[0]); q25, q50 = np.nanpercentile(hoehe(g), [25, 50]) - np.nanpercentile(hoehe(c + Q), 6); E, R, D = h[3] / 8, h[4] / 8, h[5]      # im Spiel sind alle Höhen 80 %
    if q50 - R < 4 or q25 - R < 3: continue
    if h[1] == 3 and P[i].area < 60: continue          # Schuppen unter Bäumen
    fl = max(1, h[2]); alt = h[1] == 0 and AL[i] in '059'
    if E < 5 and fl >= 3:                              # der Platzhalter: Traufe und Dach wie das Haus daneben, wenn es gleich hoch ist
        Z['Platzhalter'] += 1; nb = [H[j] for j in T.query(P[i].buffer(.5)) if j != i and H[j][1] < 3 and H[j][3] > 80 and P[j].distance(P[i]) < .4 and abs(H[j][4] / 8 - q50) < 2]
        if nb: n = max(nb, key=lambda n: n[3]); neu[i] = (n[3], n[4], n[5])
        else: neu[i] = (round((q50 - 3) * 8), round(q50 * 8), 50) if alt else (round(q50 * 8),) * 2 + (0,)
    elif h[1] == 3 or not alt: Z['flach angehoben'] += 1; neu[i] = (round((q50 - (R - E)) * 8), round(q50 * 8), D)
    else: Z['Dach ausgebaut'] += 1; e = max(E, min(q50 - 3, 3.6 * fl), q50 - 8); neu[i] = (round(e * 8), round(q50 * 8), max(D, 50))
alt = {i: (H[i][3], H[i][4]) for i in neu}
for i, (e, r, d) in neu.items(): H[i][3:6] = [e, r, d]; H[i][9], H[i][10] = [], []
for j, h in enumerate(H):                              # die Nachbarn: ihre Brandwände wissen noch die alte Höhe
    for k in range(0, len(h[8]), 3):
        if tuple(h[8][k + 1:k + 3]) not in alt.values(): continue
        a, b = next((a, b) for e, a, b, l, o in heilen.kanten(h) if e == h[8][k]); m = LineString([a, b])
        for i in T.query(m.buffer(.5)):
            if i != j and i in alt and alt[i] == tuple(h[8][k + 1:k + 3]) and m.intersection(P[i].buffer(.4)).length > .5 * m.length: h[8][k + 1:k + 3] = H[i][3:5]; Z['Brandwände'] += 1; break
json.dump(H, open(REPO + 'haeuser.json', 'w'), separators=(',', ':')); json.dump({str(i): [*alt[i], *map(int, neu[i])] for i in neu}, open(DIR + '/angehoben.json', 'w')); print(len(neu), 'Häuser angehoben', dict(Z))

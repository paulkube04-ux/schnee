#!/usr/bin/env python3
"""Das Gefälle der Straßen: die Höhe der ganzen Stadt aus dem Berliner Höhenmodell DGM1 (Geoportal Berlin, dl-de/zero-2.0).
   python3 gefaelle.py <Ordner mit den entpackten dgm1_33_*.xyz>       schreibt gefaelle.json und trägt es als "gef" in kiez.json ein
Gemessen wird nur auf den Straßen und dazwischen gemittelt: Bahngräben, Keller und Parkhügel zählen nicht mit. Die Hügel der Parks (huegel.py,
mauerpark.py) liegen im Spiel obendrauf, sie sind schon als Höhe über den Straßen ringsum gespeichert.
Datensatz: [x0, y0, Schritt, nx, ny, tiefste Höhe in m über NHN, [Höhen darüber in cm, zeilenweise als Unterschied zum Nachbarn links]]"""
import sys, os, glob, json
import numpy as np, pandas as pd
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../'
L = json.load(open(ROOT + 'werkzeug/kiez/lage.json')); Ri, c0, off = (np.array(L[k]) for k in ('Ri', 'c0', 'off'))
M = json.load(open(ROOT + 'map.json')); N = np.array(M['nodes'], float).reshape(-1, 2) / 10
E0, N0 = 390000, 5820000; G = np.full((4000, 6000), np.nan, np.float32)
for f in glob.glob(sys.argv[1] + '/*.xyz'):
    a = pd.read_csv(f, sep=r'\s+', header=None).values; G[(a[:, 1] - N0).astype(int), (a[:, 0] - E0).astype(int)] = a[:, 2]
def hoehe(p): q = (np.asarray(p, float) - off) @ np.linalg.inv(Ri.T) + c0; return map_coordinates(G, [q[:, 1] - N0 - .5, q[:, 0] - E0 - .5], order=1, mode='nearest')
pts = []
for s in M['st']:
    if s[1] > 3 or len(s[5]) < 2: continue
    q = N[s[5]]
    for a, b in zip(q[:-1], q[1:]): n = max(1, int(np.hypot(*(b - a)) / 8)); pts += [a + (b - a) * k / n for k in range(n + 1)]
pts = np.unique(np.round(np.array(pts), 1), axis=0); H = hoehe(pts)
ST = 32; x0, y0 = -1536, -1632; nx, ny = 97, 103; A, B = np.meshgrid(x0 + ST * np.arange(nx), y0 + ST * np.arange(ny))
fein = 4; EBEN = [(-894, 450, 60), (-882, 264, 95)]; X, Y = np.meshgrid(np.arange(x0, x0 + ST * (nx - 1) + 1, fein), np.arange(y0, y0 + ST * (ny - 1) + 1, fein))
Z = LinearNDInterpolator(pts, H)(X, Y); Z = np.where(np.isnan(Z), NearestNDInterpolator(pts, H)(X, Y), Z); Z = gaussian_filter(Z, 32 / fein)
d = np.min([np.hypot(X - x, Y - y) - r for x, y, r in EBEN], 0)      # Halle und Stadion stehen zusammen auf einer ebenen Fläche, ringsum läuft sie über 80 m aus
w = np.clip(1 - d / 80, 0, 1); w = w * w * (3 - 2 * w); Z = Z * (1 - w) + Z[d < 0].mean() * w
Z = Z[::ST // fein, ::ST // fein]; tief = float(np.floor(Z.min())); z = np.round((Z - tief) * 100).astype(int)
d = z.copy(); d[:, 1:] = np.diff(z, axis=1); out = [x0, y0, ST, nx, ny, tief, d.ravel().tolist()]
json.dump(out, open(HERE + '/gefaelle.json', 'w'), separators=(',', ':'))
K = json.load(open(ROOT + 'kiez.json')); K['gef'] = out; json.dump(K, open(ROOT + 'kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
gy, gx = np.gradient(Z, ST); r = map_coordinates(Z, [(pts[:, 1] - y0) / ST, (pts[:, 0] - x0) / ST], order=1) - H
print(f'{Z.min():.1f} bis {Z.max():.1f} m, steilste Stelle {np.hypot(gx, gy).max() * 100:.1f} %, Abweichung auf den Straßen im Mittel {np.abs(r).mean():.2f} m, 99 % unter {np.percentile(np.abs(r), 99):.2f} m, {os.path.getsize(HERE + "/gefaelle.json") // 1000} kB')

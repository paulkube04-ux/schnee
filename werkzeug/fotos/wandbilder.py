"""Echte Wandbilder an ihre echten Wände: liest wandbilder.json und schreibt `wb`, `brand` und `bild` in kiez.json.
Aufruf: python3 wandbilder.py   (immer nach werkzeug/farben/waende.py, mehrfach ausführbar)
`echt`: Haus, Wand (gezählt wie im Spiel) und Rechteck r = [von links, bis, von unten, bis] in Metern, von vorn gesehen; `feld` = Feld im Bilderbogen (ECHT in index.html).
`fenster`: Wände, die auf Fotos Fenster haben. Dort malt das Spiel kein Bild hin."""
import json, math, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); R = HERE + '/../..'
H = json.load(open(R + '/haeuser.json')); K = json.load(open(R + '/kiez.json')); D = json.load(open(HERE + '/wandbilder.json'))
def ring(a):
    o = []
    for i, v in enumerate(a): o.append(v if i < 2 else o[i - 2] + v)
    return np.array(o, float).reshape(-1, 2) / 10
def wand(h, e):                                        # Anfang und Ende der Wand, von vorn gesehen von links nach rechts
    k = 0
    for ri, q in enumerate(H[h][7]):
        r = ring(q); n = len(r); ar = (r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]).sum()
        if e < k + n: a, b = r[e - k], r[(e - k + 1) % n]; return (b, a) if (ar > 0) != (ri == 0) else (a, b)
        k += n
B = {(K['bild'][i], K['bild'][i + 1]): K['bild'][i + 2] for i in range(0, len(K['bild']), 3)}; F = {(K['brand'][i], K['brand'][i + 1]) for i in range(0, len(K['brand']), 2)}
for s in D['fenster']: w = tuple(map(int, s.split(':'))); B.pop(w, None); F.discard(w)
WB = []
for d in D['echt']:
    w = (d['haus'], d['kante']); a, b = wand(*w); l = math.hypot(*(b - a)); x0, x1, h0, h1 = d['r']; u = (b - a) / l; p, q = a + u * x0, a + u * min(x1, l); B.pop(w, None)
    if not d.get('fassade'): F.add(w)
    WB.append([*(round(float(v), 2) for v in (*p, *q)), h0, h1, d['feld']])
WB += D.get('frei', [])
K['brand'] = [v for w in sorted(F) for v in w]; K['bild'] = [v for w, k in B.items() for v in (*w, k)]; K['wb'] = WB
frei = {6, 8, 10, 12, 13, 14, 20, 23, 25, 29, 31} & set(B.values())
if frei: raise SystemExit('Diese Felder gehören jetzt echten Wandbildern: %s' % {w: k for w, k in B.items() if k in frei})
json.dump(K, open(R + '/kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(WB), 'echte Wandbilder,', len(B), 'andere')

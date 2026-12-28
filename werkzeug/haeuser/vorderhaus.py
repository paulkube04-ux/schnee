"""Hebt Häuser an, von denen im Spiel nur der niedrige Anbau im Hof übrig ist. Die Straßen im Spiel sind breiter als echt, und wo das Vorderhaus ein eigenes, flaches
Grundstücksteil ist, fiel es dabei ganz weg: In der Rosenthaler Straße standen statt der siebengeschossigen Häuser Hütten mit einem Stock. Erkannt am Oberflächenmodell
(wie hoehen.py): Bis 10 m vor der Front im Spiel steht in echt ein Haus, das mindestens 5 m höher ist, die Fläche dahinter ist niedrig. Dann gilt die Höhe des Vorderhauses.
Aufruf: python3 vorderhaus.py [bDOM-Verzeichnis]   (danach fugen.py, putz.py, waende.py und den Prüfroboter)"""
import json, os, sys, io, contextlib
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE + '/hoehen.py').read(); G = {'__name__': 'hoehen', '__file__': HERE + '/hoehen.py'}
exec(src[:src.index('for i, h in enumerate(H):')], G); H, P, T, AL, Q, hoehe, heilen, np, LineString = (G[k] for k in ('H', 'P', 'T', 'AL', 'Q', 'hoehe', 'heilen', 'np', 'LineString'))
src = open(HERE + '/../farben/putz.py').read(); PZ = {'__file__': HERE + '/../farben/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(src[:src.index('# ---- 1.')], PZ)      # die Straßenfronten: Haus -> Mitte, Richtung nach außen, Straße, …, Länge
neu = {}
for i, (m, o, st, _, l, *_r) in PZ['FR'].items():
    h = H[i]; R = h[4] / 8
    if h[1] >= 4 or l < 4: continue
    m, o = np.array(m, float), np.array(o, float); t = np.array([-o[1], o[0]]); b = np.nanpercentile(hoehe(m + Q), 6)
    da = lambda d0, d1: float(np.nanmedian(hoehe(np.array([m + o * d + t * s for d in np.arange(d0, d1, 1.) for s in np.linspace(-.4 * l, .4 * l, 7)]))) - b)
    vorn, weiter, innen = da(1, 5), da(5, 10), da(-8, -1)
    if vorn < R + 5 or weiter < R + 3 or innen > vorn - 3 or vorn > 40: continue
    fl = h[2] if h[2] >= 4 else max(3, round((vorn - 3) / 3.6)); dach = AL[i] in '059' and fl < 7
    neu[i] = (round((vorn - 3 * dach) * 8), round(vorn * 8), 50 * dach); print(i, PZ['M']['names'][st], 'Geschosse', h[2], '->', fl, 'First', round(R, 1), '->', round(vorn, 1)); h[2] = fl; h[1] = 0 if h[1] == 3 else h[1]
alt = {i: (H[i][3], H[i][4]) for i in neu}
for i, (e, r, d) in neu.items(): H[i][3:6] = [e, r, d]; H[i][9], H[i][10] = [], []
n = 0
for j, h in enumerate(H):                              # die Brandwände der Nachbarn wissen noch die alte Höhe
    for k in range(0, len(h[8]), 3):
        if tuple(h[8][k + 1:k + 3]) not in alt.values(): continue
        a, b = next((a, b) for e, a, b, l, o in heilen.kanten(h) if e == h[8][k]); m = LineString([a, b])
        for i in T.query(m.buffer(.5)):
            if i != j and i in alt and alt[i] == tuple(h[8][k + 1:k + 3]) and m.intersection(P[i].buffer(.4)).length > .5 * m.length: h[8][k + 1:k + 3] = H[i][3:5]; n += 1; break
json.dump(H, open(HERE + '/../../haeuser.json', 'w'), separators=(',', ':')); print(len(neu), 'Häuser angehoben,', n, 'Brandwände')

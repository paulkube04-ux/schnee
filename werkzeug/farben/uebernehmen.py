"""Übernimmt die Messungen aus farben.py (obs.json) als `farbe` in kiez.json: je Haus eine Zahl 0xRRGGBB, 0 = keine verlässliche Messung.
Aufruf: python3 uebernehmen.py OBS.json [neu]   (mit "neu" bleiben vorhandene Farben, nur leere Häuser werden gefüllt; nach ../kiez/kiez.py, das kiez.json neu schreibt; farbe.json liegt daneben und wird dort wieder eingelesen)"""
import sys, json, colorsys, collections, os, re
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = HERE + '/../..'
src = open(HERE + '/farben.py').read()                                  # only the solver, without loading all the photo data
ns = {'np': np, 'collections': collections}; exec(src[src.index('def solve(obs):'):src.index("if __name__ ==")], ns)
O = json.load(open(sys.argv[1])); H = json.load(open(REPO + '/haeuser.json')); K = json.load(open(REPO + '/kiez.json'))
O = {k: v for k, v in O.items() if int(k) < len(H)}
Hc, spread = ns['solve'](O)
GS = json.load(open(HERE + '/gesehen.json'))                              # colour read off the photo by eye, one letter per house: the measurement must fit it
FALT = lambda h: h - 1 if h > .9 else h
PASST = {'w': lambda h, s: s < .22, 'c': lambda h, s: s < .1 or (s < .36 and .03 < h < .2), 'g': lambda h, s: s < .2, 'y': lambda h, s: s >= .15 and .07 < h < .2, 'o': lambda h, s: s > .2 and .02 < h < .12, 'r': lambda h, s: s > .2 and h < .07,
         'm': lambda h, s: h < .18, 'b': lambda h, s: .45 < h < .72, 'p': lambda h, s: .08 < s < .45 and h < .1, 'n': lambda h, s: .17 < h < .5}
med = np.median(np.array(list(Hc.values())), 0); ref = np.log(np.array([.52, .46, .38]))     # the typical Berlin front is a light, warm beige
out = [0] * len(H); why = collections.Counter()
for k, v in Hc.items():
    share = np.mean([q[3] for q in O[k]]); n = len(O[k])
    if n == 1 and share < .7: why['ein Foto, verdeckt'] += 1; continue
    if spread[k] > .16: why['Fotos uneins'] += 1; continue
    dv = v - med; g = dv.mean(); real = colorsys.rgb_to_hsv(*(np.clip(np.exp(dv + ref), 0, 1) ** (1 / 2.2)))
    # the difference to the typical front is drawn a bit stronger, so that neighbours stay apart in the blue night light of the game
    c = np.clip(np.exp(ref + g * 1.1 + (dv - g) * 1.6), 0, 1) ** (1 / 2.2); h, s, l = colorsys.rgb_to_hsv(*c)
    if .17 < real[0] < .45 and real[1] > .2: why['Laub'] += 1; continue               # strong green is a tree, not a wall
    if .5 < real[0] < .95 and real[1] > .3: why['Himmel, Plane'] += 1; continue
    s = min(.6, s * 1.2); l = min(.94, max(.58, l))                       # the game's calm range: neither glaring white nor black
    if GS.get(k) in PASST and not PASST[GS[k]](FALT(h), s): why['passt nicht zum Augenschein'] += 1; continue
    out[int(k)] = int(''.join('%02x' % int(round(x * 255)) for x in colorsys.hsv_to_rgb(h, s, l)), 16); why['ok'] += 1
if 'neu' in sys.argv[2:]:
    B = json.load(open(HERE + '/farbe.json')); out = [(B[i] if i < len(B) else 0) or v for i, v in enumerate(out)]
part = {}                                                                 # other parts of the same building get its colour
for i, h in enumerate(H):
    if out[i]: part.setdefault(h[0], out[i])
for i, h in enumerate(H):
    if not out[i] and h[1] < 4 and h[0] in part and str(i) not in GS: out[i] = part[h[0]]; why['gleiches Gebäude'] += 1
json.dump(out, open(HERE + '/farbe.json', 'w'), separators=(',', ':')); K['farbe'] = out
json.dump(K, open(REPO + '/kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(dict(why), 'Häuser mit Farbe', sum(1 for v in out if v))

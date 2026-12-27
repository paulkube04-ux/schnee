"""Dächer der Kirchen (Typ 4) neu: auch zu niedrigeren Anbauten hin fällt das Dach schräg ab, statt dort als kahle hohe Wand zu enden.
Aufruf: python3 kirchendach.py   (nach heilen.py; mehrfach laufen lassen schadet nicht)"""
from heilen import *
H = json.load(open(REPO + 'haeuser.json')); n = 0
for i, h in enumerate(H):
    if h[1] != 4 or h[0] in (1841, 1847) or not h[5]: continue               # Immanuelkirche: ganz frei, Segenskirche: von Hand gebaut
    party = {h[8][k]: h[8][k + 1] for k in range(0, len(h[8]), 3)}; P = poly(h[7]); E = h[3]; fl = []; ei = 0; tief = False
    for r in h[7]:
        q = ring(r)
        for a, b in zip(q, q[1:] + q[:1]):
            if ei not in party or party[ei] < E - 10: fl.append(LineString([a, b])); tief |= ei in party
            ei += 1
    if not tief: continue
    FL = unary_union(fl); w = math.sqrt(P.area); d = min(6., w * .42)
    while d > 1.5:
        top = P.difference(FL.buffer(d, quad_segs=2))
        if top.area > .04 * P.area: break
        d *= .85
    T = sauber(top); B = sauber(P.difference(top))
    if not T or not B: continue
    h[4] = min(h[4], int(E + max(25, d * 14))); h[5] = round(d * 10); h[9] = [[ints(r) for r in t] for t in T]; h[10] = [[ints(r) for r in b] for b in B]; n += 1; print(i, h[0], 'E', E, 'R', h[4], 'D', h[5])
json.dump(H, open(REPO + 'haeuser.json', 'w'), separators=(',', ':')); print(n, 'Kirchendächer')

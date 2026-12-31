#!/usr/bin/env python3
"""Schreibt STAND.md: jede Kachel von 250 m mit Straßenfronten und Stand.
   python3 werkzeug/fotos/stand.py
   angesehen = Haus steht in erdgeschoss.json; gebaut und geprüft trägt man von Hand in stand.json ein: {"gebaut":[Haus,...],"geprueft":["Kachel",...]}"""
import collections, contextlib, io, json, math, os
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H))
s = open(R + '/werkzeug/farben/putz.py').read(); PZ = {'__file__': R + '/werkzeug/farben/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(s[:s.index('# ---- 1.')], PZ)          # Liste der Straßenfronten wie beim Putz
E = json.load(open(H + '/erdgeschoss.json')); p = H + '/stand.json'
S = json.load(open(p)) if os.path.exists(p) else {'gebaut': [], 'geprueft': []}
geb, gep = set(map(str, S['gebaut'])), set(S['geprueft'])
K = collections.defaultdict(list)
for i, f in PZ['FR'].items():
    x, y = f[0]; K[(math.floor(x / 250), math.floor(y / 250))].append(str(i))
M = json.load(open(R + '/map.json')); N = M['nodes']; St = collections.defaultdict(collections.Counter)
for st in M['st']:
    q = [(N[2 * k] / 10, N[2 * k + 1] / 10) for k in st[5]]
    for (ax, ay), (bx, by) in zip(q, q[1:]):
        l = math.hypot(bx - ax, by - ay); St[(math.floor((ax + bx) / 500), math.floor((ay + by) / 500))][M['names'][st[0]]] += l
Z = []; n = collections.Counter()
for k in sorted(K, key=lambda t: (-t[1], t[0])):
    h = K[k]; a = [i for i in h if i in E]; g = [i for i in h if i in geb]; name = f'{k[0]:+d}/{k[1]:+d}'
    st = 'geprüft' if name in gep else 'gebaut' if len(g) == len(h) else 'angesehen' if len(a) == len(h) else 'angefangen' if a else 'offen'
    n[st] += 1; Z.append(f"| {name} | {', '.join(w for w, _ in St[k].most_common(3) if w)} | {len(h)} | {len(a)} | {len(g)} | {st} |")
al = sum(map(len, K.values())); se = [o for i, o in E.items()]
open(H + '/STAND.md', 'w', encoding='utf8').write(f"""# Stand: Erdgeschosse nach Foto

Geschrieben von `stand.py`, nicht von Hand ändern. Kachel = 250 × 250 m, Name = Spalte/Zeile (Spielkoordinaten geteilt durch 250, abgerundet).

**{len(E)} von {al} Straßenfronten angesehen, davon {sum(o['sicher'] >= 2 for o in se)} sicher nach Foto und {sum(o['sicher'] < 2 for o in se)} geschätzt. Gebaut: {len(geb)}.**
Kacheln: {len(K)}, davon {', '.join(f'{v} {k}' for k, v in n.most_common())}.

| Kachel | Straßen | Fronten | angesehen | gebaut | Stand |
| --- | --- | ---: | ---: | ---: | --- |
""" + '\n'.join(Z) + '\n')
print(len(K), 'Kacheln', dict(n), al, 'Fronten')

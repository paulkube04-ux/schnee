#!/usr/bin/env python3
"""Teilt alle Straßenfronten in Kieze ein (nächster Mittelpunkt, Kiez 1 und 2 nach Liste) und schreibt kieze.json {Name: [Haus,...]} in Baureihenfolge.
   python3 werkzeug/fotos/kieze.py [KIEZ2.json]"""
import contextlib, io, json, os, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(H))
s = open(R + '/werkzeug/farben/putz.py').read(); PZ = {'__file__': R + '/werkzeug/farben/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(s[:s.index('# ---- 1.')], PZ)
F = {i: f[0] for i, f in PZ['FR'].items()}; M = json.load(open(R + '/map.json')); N = np.array(M['nodes']).reshape(-1, 2) / 10
def st(*n):
    q = [N[k] for x in M['st'] if M['names'][x[0]] in n for k in x[5]]
    if not q: raise SystemExit(f'Straße fehlt: {n}')
    return np.mean(q, 0)
def kr(a, b):
    A = {k for x in M['st'] if M['names'][x[0]] == a for k in x[5]}; B = {k for x in M['st'] if M['names'][x[0]] == b for k in x[5]}
    p, q = N[list(A)], N[list(B)]; d = np.hypot(*(p[:, None] - q[None]).transpose(2, 0, 1)); i = np.unravel_index(d.argmin(), d.shape); return (p[i[0]] + q[i[1]]) / 2
P = [('Teutoburger Platz und Schwedter Straße', kr('Christinenstraße', 'Zionskirchstraße')), ('Arkonaplatz und Weinbergspark', kr('Ruppiner Straße', 'Rheinsberger Straße')), ('Torstraße und Rosenthaler Platz', kr('Torstraße', 'Ackerstraße')),
 ('Kollwitzplatz', kr('Kollwitzstraße', 'Knaackstraße')), ('Winsstraße', kr('Winsstraße', 'Marienburger Straße')), ('Helmholtzplatz', kr('Lychener Straße', 'Raumerstraße')), ('Gleimstraße und Falkplatz', kr('Gleimstraße', 'Sonnenburger Straße')),
 ('Arnimplatz', kr('Schivelbeiner Straße', 'Driesener Straße')), ('Bornholmer Straße', kr('Bornholmer Straße', 'Finnländische Straße')), ('Humannplatz und Stargarder Straße', kr('Stahlheimer Straße', 'Wichertstraße')),
 ('Erich-Weinert-Straße', kr('Erich-Weinert-Straße', 'Prenzlauer Allee')), ('Bötzowstraße', kr('Bötzowstraße', 'Hufelandstraße')), ('Greifswalder Straße und Thälmannpark', kr('Greifswalder Straße', 'Danziger Straße')),
 ('Wisbyer Straße und Pankow', kr('Wisbyer Straße', 'Neumannstraße')), ('Langhansstraße und Weißensee', kr('Langhansstraße', 'Gustav-Adolf-Straße'))]
p = H + '/kieze.json'; alt = json.load(open(p)) if os.path.exists(p) else {}
K = {'Kastanienallee': alt.get('Kastanienallee') or sorted(map(int, json.load(open(H + '/erdgeschoss.json')))), 'Oderberger Straße bis Zionskirchplatz': json.load(open(sys.argv[1])) if len(sys.argv) > 1 else alt['Oderberger Straße bis Zionskirchplatz']}
weg = {h for v in K.values() for h in v}; Q = np.array([q for _, q in P])
for n, _ in P: K[n] = []
for i, m in sorted(F.items()):
    if i not in weg: K[P[int(np.hypot(*(Q - np.array(m)).T).argmin())][0]].append(i)
json.dump(K, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(sum(map(len, K.values())), 'von', len(F)); [print(len(v), k) for k, v in K.items()]

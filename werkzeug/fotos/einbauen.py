#!/usr/bin/env python3
"""erdgeschoss.json -> Schlüssel `eg`, `egl` in strasse.json, dazu die Hausnummern (`nr`) neben die Türen vom Foto.
   python3 werkzeug/fotos/einbauen.py      nach eg.py, und noch einmal nach jedem Lauf von werkzeug/strasse/strasse.py. Aufbau siehe LIESMICH.md."""
import contextlib, difflib, io, json, math, os, re, string
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..')
P = os.path.join(R, 'werkzeug/farben/putz.py'); PZ = {'__file__': P}; q = open(P).read()
with contextlib.redirect_stdout(io.StringIO()): exec(q[:q.index('# ---- 1.')], PZ)          # die Straßenfronten: Haus -> Mitte, Richtung nach außen, Straße, Enden, Länge, Kante
FR = PZ['FR']; D = json.load(open(H + '/erdgeschoss.json')); M = json.load(open(R + '/map.json'))['shops']; S = json.load(open(R + '/strasse.json'))
AB = string.ascii_uppercase + string.ascii_lowercase
LADEN = 'spaeti bar kneipe cafe baecker friseur doener imbiss rest asia pizza blumen buch mode apotheke rad praxis moebel galerie gemuese wein handy schmuck wasch tattoo eis spiel theater super cafe2 friseur2 mode2'.split()
AUCH = {'bio': 'gemuese', 'burger': 'imbiss', 'cannabis': 'praxis', 'computer': 'handy', 'druck': 'galerie', 'geschenk': 'galerie', 'kino': 'theater', 'papier': 'buch', 'laden': 'praxis'}      # Arten ohne eigenes Schaufensterbild
ART = {'spaeti': 'v', 'bar': 'b', 'kneipe': 'b', 'cafe': 'c', 'eis': 'c', 'baecker': 'k', 'doener': 'd', 'imbiss': 'd', 'rest': 'r', 'asia': 'r', 'pizza': 'r', 'apotheke': 'a', 'super': 'm', 'theater': 't', 'moebel': 'h'}      # Kennbuchstabe in map.json, sonst s
LICHT = [('rot', 1), ('orange', 2), ('Lampions', 1), ('rosa', 4), ('blau', 5), ('grün', 3), ('violett', 4), ('kalt', 5), ('kette', 6), ('Glühbirnen', 6)]
DINGE = [('Schaltkasten', 1), ('blauer Kasten', 1), ('Parkautomat', 2), ('ügel', 3), ('uegel', 3), ('Mülleimer', 4), ('Poller', 5), ('Infosäule', 6), ('Ladesäule', 6)]
col = lambda c: int(c[1:], 16) if c else -1
norm = lambda s: ''.join(c for c in s.lower() if c.isalnum())
def nah(a, b):
    a, b = norm(a), norm(b)
    if not a or not b: return 0
    return 1 if min(len(a), len(b)) > 2 and (a in b or b in a) else difflib.SequenceMatcher(None, a, b).ratio()
pos = np.array([s[1:3] for s in M]) / 10; EG = []; weg = []; alle = []; frei = []
for h, d in D.items():
    if not any('a' in p or 'm' in p for p in d['teile']): continue          # auf keinem Foto zu erkennen: bleibt geschätzt
    m, n, _, _, l, k = FR[int(h)]; m = np.array(m); n = np.array(n); t = np.array([-n[1], n[0]]); a = (pos - m) @ t + l / 2; o = abs((pos - m) @ n)
    alle.append((h, d, m, n, t, l, k)); frei += [(h, i, float(a[i])) for i in np.nonzero((a > -2) & (a < l + 2) & (o < 4) & (np.array([s[6] & 4 or s[0] != 'z' for s in M]) > 0))[0]]
# jeder Laden vom Foto bekommt seinen Eintrag aus map.json: erst über den Namen, dann über den Platz
paar = {}; belegt = set(); L = [(h, j, p) for h, d, *_ in alle for j, p in enumerate(d['teile']) if p['was'] == 'laden']
W = [(-nah(p['name'], M[i][5]), abs((p['a'] + p['b']) / 2 - a), (h, j), int(i)) for h, j, p in L for g, i, a in frei if g == h]
for namen in (True, False):
    for r, w, x, i in sorted(W, key=lambda q: (q[0], q[1]) if namen else q[1]):
        if x in paar or i in belegt or (r > -.6 if namen else w > 5): continue
        paar[x] = i; belegt.add(i)
weg = sorted({int(i) for h, i, a in frei if i not in belegt and 0 <= a <= next(q[5] for q in alle if q[0] == h)})
NT = S['nt'].split(','); NEU = []; ngeaendert = 0
for h, d, m, n, t, l, k in alle:
    T = []; na = round(math.atan2(n[1], n[0]) * 1000)
    for j, p in enumerate(d['teile']):
        r1 = lambda v: round(float(v), 2)
        if p['was'] == 'laden':
            i = paar.get((h, j), -1); art = AUCH.get(p['art'], p['art']); a, b = max(0, p['a']), min(l, p['b']); q = m + t * ((a + b) / 2 - l / 2); alt = M[i] if i >= 0 else None
            if p['art'] == 'laden' and not p['name'] and i >= 0: art = ''          # auf dem Foto nur "irgendein Laden": Art und Name aus map.json gehören zusammen
            if not art: art = LADEN[AB.index(S['la'][i])] if i >= 0 else 'mode2'
            if i >= 0 or p['name']:
                nm = alt[5] if alt and (not p['name'] or nah(p['name'], alt[5]) >= .6) else p['name']; kind = alt[0] if alt and nm == alt[5] and LADEN[AB.index(S['la'][i])] == art else ART.get(art, 's'); ngeaendert += bool(alt and nm != alt[5])
                NEU.append([i, [kind, round(float(q[0]) * 10), round(float(q[1]) * 10), na, round((b - a) * 10), nm, (alt[6] if alt else 0)], AB[LADEN.index(art)]]); nr = len(NEU) - 1
            else: nr = -1
            v = p.get('davor', {}); li = p.get('licht', '')
            T.append([0, r1(a), r1(b), r1(p['t']) if 't' in p else -1, col(p.get('r')), col(p.get('m')), col(p.get('s')), p.get('k', 0), nr, LADEN.index(art), [v.get(w, 0) for w in ('tische', 'schirme', 'bank', 'aufsteller', 'kuebel', 'obst', 'staender', 'raeder')], col(v.get('schirmfarbe')), next((c for w, c in LICHT if w in li), 0), int('ro=' in p.get('notiz', ''))])
        elif p['was'] in ('tuer', 'tor'): T.append([1 if p['was'] == 'tuer' else 2, r1(p['m']), p['b'], col(p['f']), (1 if p.get('bogen') else 0) | (2 if p.get('offen') else 0) | (4 if p.get('graffiti') else 0) | (8 if 'innen' in p.get('notiz', '') else 0), max(0, p.get('k', 0))])
        elif p['was'] == 'fenster': T.append([3, r1(p['a']), r1(min(l, p['b'])), p['n'], 1 if re.search(r'hoch|\bh\b', p.get('notiz', '')) else 2 if 'tief' in p.get('notiz', '') else 0, col((re.search(r'#[0-9a-f]{6}', p.get('notiz', '')) or [None])[0])])
        elif p['was'] == 'ding':
            c = next((c for w, c in DINGE if w in p['ding']), 0)
            if 'Plakatleiste' in p['ding']:
                g = p['ding'].split()[1].split('-'); T.append([4, float(g[0]), float(g[1]), .1 if 'Boden' in p['ding'] else 1.3])
            elif p['ding'].startswith('Tafel'):          # Tafel Breite von-bis Farbe Zeilen
                g = re.match(r'Tafel ([\d.]+) ([\d.]+)-([\d.]+) (#\w{6}) ?(\d*)', p['ding']); T.append([6, r1(p['m']), float(g[1]), float(g[2]), float(g[3]), col(g[4]), int(g[5] or 0)])
            elif p['ding'].startswith('Schrift'):          # Schrift "TEXT" Unterkante Größe Farbe [hoch]
                g = re.match(r'Schrift "([^"]+)" ([\d.]+) ([\d.]+) (#\w{6})( hoch)?', p['ding']); T.append([8, r1(p['m']), float(g[2]), float(g[3]), g[1], col(g[4]), int(bool(g[5]))])
            elif p['ding'].startswith('Bogenfenster'):          # Bogenfenster Breite unten-oben
                g = re.match(r'Bogenfenster ([\d.]+) ([\d.]+)-([\d.]+)', p['ding']); T.append([10, r1(p['m']), *(float(v) for v in g.groups())])
            elif p['ding'].startswith('Streifen'):          # Streifen von-bis unten-oben Farbe: andersfarbiges Wandfeld
                g = re.match(r'Streifen ([\d.]+)-([\d.]+) ([\d.]+)-([\d.]+) (#\w{6})', p['ding']); T.append([11, *(float(v) for v in g.groups()[:4]), col(g[5])])
            elif p['ding'].startswith('Ranke'):          # Ranke von-bis unten-oben: wilder Wein, Efeu
                g = re.match(r'Ranke ([\d.]+)-([\d.]+) ([\d.]+)-([\d.]+)', p['ding']); T.append([9, *(float(v) for v in g.groups())])
            elif (w := next((k for q, k in (('Metallfigur', 1), ('Kübelbaum', 2), ('Biertisch', 3)) if q in p['ding']), 0)): T.append([7, r1(p['m']), w])
            elif c and p.get('m') is not None: T.append([5, r1(p['m']), c])
    w = d.get('wand') or [None, 'g']; s = d.get('sockel') or [None, 0]
    EG.append([int(h), int(k), col(w[0]), 'grq'.index(w[1]) if w[1] in 'grq' else 0, col(s[0]), s[1], int(bool(d.get('graffiti'))), T])
    # Hausnummern an die nächste Tür vom Foto (hat eine Front mehrere Nummern, "12/13", bekommt jede ihre eigene Tür)
    tu = [p for p in d['teile'] if p['was'] in ('tuer', 'tor')]; mehr = d['nr'].lower().split('/'); C = []
    for i, x in enumerate(NT):
        v = np.array(S['nr'][i * 3:i * 3 + 2]) / 10 - m
        if x.lower() in mehr and abs(v @ t) < l / 2 + (25 if len(mehr) == 1 else 1) and abs(v @ n) < 4 and abs(math.remainder(S['nr'][i * 3 + 2] / 1000 - na / 1000, 2 * math.pi)) < .5: C.append((abs(v @ t), i, float(v @ t) + l / 2))
    if len(mehr) == 1: C = [min(C)] if C else []
    if tu and not C:          # keine eigene Nummer in den Daten, aber eine fremde auf der Front: die vom Foto gilt
        C = [(0, i, l / 2) for i in range(len(NT)) if abs((v := np.array(S['nr'][i * 3:i * 3 + 2]) / 10 - m) @ t) < l / 2 and abs(v @ n) < 3][:1]
        for _, i, _ in C: NT[i] = mehr[0]
    for _, i, a in sorted(C, key=lambda c: c[2]):
        if not tu: break
        p = min(tu, key=lambda p: (p['was'] == 'tor', abs(p['m'] - a))); x = p['m'] + p['b'] / 2 + .4; x = x if x < l - .2 else p['m'] - p['b'] / 2 - .4; q = m + t * (x - l / 2); S['nr'][i * 3], S['nr'][i * 3 + 1] = round(float(q[0]) * 10), round(float(q[1]) * 10)
        if len(mehr) > 1: tu = [o for o in tu if o is not p]
S['ort'] = [{k: v for k, v in o.items() if k in ('art', 'p', 'tor', 'r', 'frei', 'w', 'statt', 'teile')} for o in json.load(open(H + '/orte.json'))]
S['nt'] = ','.join(NT); S['eg'] = EG; S['egl'] = {'l': NEU, 'weg': weg}
json.dump(S, open(R + '/strasse.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(EG), 'Häuser,', len(NEU), 'Läden mit Schild,', sum(1 for q in NEU if q[0] < 0), 'neu,', ngeaendert, 'umbenannt,', len(weg), 'ohne Front:', [M[i][5] for i in weg]); print('umbenannt:', [(M[q[0]][5], q[1][5]) for q in NEU if q[0] >= 0 and M[q[0]][5] != q[1][5]]); print('neu:', [q[1][5] for q in NEU if q[0] < 0])

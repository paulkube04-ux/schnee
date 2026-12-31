#!/usr/bin/env python3
"""eg.txt (Mitschrift) -> erdgeschoss.json (Daten fürs Spiel und Nachweis).
   python3 werkzeug/fotos/eg.py [FOTOS.json ...]   FOTOS.json schreibt erdgeschoss.py: welche Fotos je Haus angesehen wurden.
   Je Haus: nr, sicher (0-3), monate, fotos (Mapillary-Nummern), wand [Farbe, Art], sockel [Farbe, Höhe], teile.
   Teil: L Laden {a,b,art,name,t,r,m,s,k,v,licht,offen}, D Haustür / G Tor {m,b,f,bogen}, F Fenster {a,b,n}, X Ding {m,was}.
   Fehlt bei einem Laden t, war die Tür auf keinem Foto zu sehen: Sie bleibt geschätzt."""
import json, os, re, sys
H = os.path.dirname(os.path.abspath(__file__))
Z = r'-?(?:\d+\.?\d*|\.\d+)'
FARBE = r'#[0-9a-f]{6}'
VOR = {'T': 'tische', 'S': 'schirme', 'B': 'bank', 'A': 'aufsteller', 'K': 'kuebel', 'O': 'obst', 'P': 'staender', 'R': 'raeder'}

def laden(t, wo):
    m = re.match(rf'L (?:({Z})-({Z}) )?(\S+) "([^"]*)"\s*(.*)$', t)
    if not m: raise SystemExit(f'{wo}: Laden nicht lesbar: {t}')
    a, b, art, name, rest = m.groups()
    o = {'was': 'laden', 'art': '' if art == '*' else art, 'name': name}
    if a: o['a'], o['b'] = float(a), float(b)
    note = re.findall(r'\(([^)]*)\)', rest); rest = re.sub(r'\([^)]*\)', ' ', rest)
    li = re.search(r'licht=(.*?)(?= [a-z]+=|$)', rest)
    if li: o['licht'] = li.group(1).strip(); rest = rest.replace(li.group(0), ' ')
    for w in rest.split():
        k, g, v = w.partition('=')
        if not g: note.append(w); continue
        if k in 'rms':
            if not re.fullmatch(FARBE, v): raise SystemExit(f'{wo}: Farbe {w}')
            o[k] = v
        elif k in 'tk': o[k] = float(v) if k == 't' else int(v)
        elif k == 'v':
            d = {}
            for q in v.split(','):
                x = re.fullmatch(rf'([TSBAKOPR])(\d*)(?::({FARBE}))?', q)
                if not x: raise SystemExit(f'{wo}: davor {q}')
                d[VOR[x[1]]] = int(x[2] or 1)
                if x[3]: d['schirmfarbe'] = x[3]
            o['davor'] = d
        else: note.append(w)
    if note: o['notiz'] = '; '.join(note)
    if a and not (o['a'] < o['b']): raise SystemExit(f'{wo}: Breite {t}')
    return o

def teil(t, wo):
    c = t[0]
    if c == 'L': return laden(t, wo)
    if c in 'DG':
        m = re.match(rf'[DG] ({Z}) ({Z})(?: ({FARBE}))?\s*(.*)$', t)
        if not m: raise SystemExit(f'{wo}: Tür nicht lesbar: {t}')
        o = {'was': 'tuer' if c == 'D' else 'tor', 'm': float(m[1]), 'b': float(m[2])}
        if m[3]: o['f'] = m[3]
        w = re.sub(r'\([^)]*\)', ' ', m[4]).split()
        if 'b' in w: o['bogen'] = 1
        if 'offen' in w or 'durch' in w: o['offen'] = 1
        if 'graffiti' in w: o['graffiti'] = 1
        for q in w:
            if q.startswith('k='): o['k'] = int(q[2:])
        n = re.findall(r'\(([^)]*)\)', m[4])
        if n: o['notiz'] = '; '.join(n)
        return o
    if c == 'F':
        m = re.match(rf'F ({Z})-({Z})\s*(\d*)\s*(.*)$', t)
        if not m: raise SystemExit(f'{wo}: Fenster nicht lesbar: {t}')
        return {'was': 'fenster', 'a': float(m[1]), 'b': float(m[2]), 'n': int(m[3] or 1), **({'notiz': m[4]} if m[4] else {})}
    if c == 'X':
        m = re.match(rf'X (?:({Z}) )?(.*)$', t)
        return {'was': 'ding', 'ding': m[2], **({'m': float(m[1])} if m[1] else {})}
    raise SystemExit(f'{wo}: unbekannt: {t}')

def lies(pfad):
    aus = {}
    for nz, z in enumerate(open(pfad, encoding='utf8'), 1):
        z = z.strip()
        if not z or z[0] == '#': continue
        s = [x.strip() for x in z.split(' | ', 5)]; wo = f'Zeile {nz} (Haus {s[0]})'
        if len(s) != 6: raise SystemExit(f'{wo}: {len(s)} Felder statt 6')
        if s[0] in aus: raise SystemExit(f'{wo}: doppelt')
        o = {'nr': s[1], 'sicher': int(s[2]), 'monate': s[3].split()}
        w = s[4].split(',', 1); m = re.match(rf'({FARBE})\s*(\S*)\s*(.*)', w[0])
        o['wand'] = [m[1], m[2]]
        if len(w) > 1:
            k = re.match(rf'\s*({FARBE})\s*({Z})', w[1])
            if k: o['sockel'] = [k[1], float(k[2])]
        if 'graffiti' in s[4]: o['graffiti'] = 1
        # am Zeilenende darf nach mehreren Leerzeichen eine Bemerkung zum ganzen Haus stehen
        b = re.search(r'\s{2,}\((.*)\)$', s[5])
        if b: o['notiz'] = b[1]; s[5] = s[5][:b.start()]
        o['teile'] = [teil(t.strip(), wo) for t in re.split(r' ; ', s[5])]
        aus[s[0]] = o
    return aus

if __name__ == '__main__':
    A = lies(os.path.join(H, 'eg.txt')); ziel = os.path.join(H, 'erdgeschoss.json')
    alt = json.load(open(ziel)) if os.path.exists(ziel) else {}
    for h, o in A.items():
        if alt.get(h, {}).get('fotos'): o['fotos'] = alt[h]['fotos']
    for p in sys.argv[1:]:
        for h, f in json.load(open(p)).items():
            if h in A: A[h]['fotos'] = [[x[0], x[2]] for x in f]          # Mapillary-Nummer, Monat
    with open(ziel, 'w', encoding='utf8') as f:
        f.write('{\n' + ',\n'.join(json.dumps(h) + ':' + json.dumps(o, ensure_ascii=False, separators=(',', ':')) for h, o in A.items()) + '\n}\n')
    L = [t for o in A.values() for t in o['teile'] if t['was'] == 'laden']
    print(len(A), 'Häuser, davon nach Foto', sum(o['sicher'] >= 2 for o in A.values()), 'und geschätzt', sum(o['sicher'] < 2 for o in A.values()),
          '|', len(L), 'Läden, Tür gesehen bei', sum('t' in t for t in L), '| ohne Fotonachweis', [h for h, o in A.items() if not o.get('fotos')])
    print('Arten', sorted({t['art'] for t in L}))

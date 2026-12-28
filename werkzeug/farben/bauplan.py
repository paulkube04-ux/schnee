"""Liest abgeschriebene Baupläne und schreibt sie nach bau.json (und die Bauart nach schmuck.json).
Aufruf: python3 bauplan.py PLAN.txt      danach putz.py, waende.py und ../clankrieg/bauen.py

Eine Zeile oder ein Eintrag je Haus, getrennt durch Zeilenumbruch oder Strichpunkt, ab # ist es Kommentar. Spätere Einträge gelten vor früheren.

    4348 6x5 E16.13t B25.13 D16r         Haus 4348: 6 Achsen, 5 Geschosse, Erker an Achse 1 und 6 vom 1. bis 3. Stock mit Balkon obendrauf …
    7543=6 5x6 S1.15                     dasselbe, dazu Bauart 6 (Neubau)
    3365 x                               Plan löschen

Achsen: von links, wenn man vor dem Haus steht, 1 bis 9, dann A bis Z (die zehnte ist A, nicht 10). Geschosse: 0 ist das Erdgeschoss.
Ab 55 m Länge schreibt das Skript selbst "44x4*18+13": 44 Achsen, das Gesehene (18 Achsen) beginnt nach der 13. und wiederholt sich nach beiden Seiten.
Bauteil: Buchstabe, Achsen (16 = zwei Teile, 2-3 = ein Teil über zwei Achsen), Punkt und zwei Ziffern (von, bis Geschoss), Form, Doppelpunkt und Farbe.
    E Erker (s schräg, r rund, t Balkon obendrauf)   R Vorbau bis zum Boden   B Balkon mit Eisengitter   S Balkon mit fester Brüstung   L Loggia (r mit Bogen)
    F Gitter vor dem Fenster   V Glasband am Treppenhaus   D Gaube (r rund, p spitz)   G Giebel (t gestuft, r rund, s spitz, p flach)   u Farbe des Erdgeschosses
Farben wie in gesehen.json (putz.py, TON). Es kommt nur hinein, was auf einem Foto zu sehen ist."""
import re, json, os, sys, io, contextlib
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE + '/putz.py').read(); PZ = {'__file__': HERE + '/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(src[:src.index('# ---- 1.')], PZ)
H, FR = PZ['H'], PZ['FR']; F = 'wcgdmroybpnklih'
TEIL = r'(?: (?:u[%s]|[ERBSLFVGD][0-9A-Z-]+(?:\.[0-9A-Z]{2})?[a-z]*(?::[%s])?))*' % (F, F)
ZEILE = re.compile(r'(\d+)(?:=([0-7]))? (\d+x\d+)(%s)' % TEIL)
def lade(n): p = HERE + '/' + n; return json.load(open(p)) if os.path.exists(p) else {}
def sichern(n, d): json.dump(d, open(HERE + '/' + n, 'w'), separators=(',', ':'))
def achsen(plan):
    """gibt es alle genannten Achsen? Fängt vor allem "S10-12" statt "SA-C" ab"""
    z = lambda c: int(c, 36); w = plan.split(); n = int(w[0].split('x')[0]); A = [c for q in w[1:] if q[0] != 'u' for c in re.findall(r'[0-9A-Z]-[0-9A-Z]|[0-9A-Z]', re.match(r'.([0-9A-Z-]+)', q)[1])]
    return all(1 <= z(c[0]) <= z(c[-1]) <= n for c in A)
def passt(i, plan):
    """prüft den Plan gegen die Maße des Hauses und kürzt ihn, wenn es im Spiel ein, zwei Geschosse niedriger ist. None: Foto und Haus passen nicht zusammen"""
    if i not in FR or not achsen(plan): return None
    ax, g = map(int, re.match(r'(\d+)x(\d+)', plan).groups()); h, b = H[i][3] / 10, FR[i][4]
    if b > 55:                                          # langer Wohnblock: das Foto zeigt die mittleren 50 m, der Plan rückt in die Mitte und wiederholt sich, wenn er mehrere gleiche Teile hat (kein Giebel)
        n = round(b / 50 * ax); w = plan.split()[1:]; T = [q for q in w if q[0] != 'u']; vor, plan = 50 / ax, ' '.join(['%dx%d%s+%d' % (n, g, '*%d' % ax if sum(len(re.findall(r'[0-9A-Z]-[0-9A-Z]|[0-9A-Z]', q.split('.')[0][1:])) for q in T) > 1 and not any(q[0] == 'G' for q in T) else '', (n - ax) // 2) if T else '%dx%d' % (n, g)] + w)
    else: vor = b / ax
    if not 1.15 <= vor <= 5.8 or h / g > 5: return None
    if h / g >= 2.3: return plan
    n = max(1, round(h / 2.9)); o = [re.sub(r'x\d+', 'x%d' % n, plan.split()[0])]
    if g - n > 2: return None
    for q in plan.split()[1:]:
        t = re.match(r'([A-Z][0-9A-Z-]+)\.(\d)(\d)(.*)', q)
        if not t: o.append(q)
        elif int(t[2]) <= n - 1: o.append('%s.%s%d%s' % (t[1], t[2], min(int(t[3]), n - 1), t[4]))
    return ' '.join(o)
if __name__ == '__main__':
    bau, sm = lade('bau.json'), lade('schmuck.json'); neu = weg = 0; falsch = []
    for z in (z.split('#')[0].strip() for r in open(sys.argv[1]) for z in r.split('#')[0].split(';')):
        if not z: continue
        if re.fullmatch(r'\d+ x', z): weg += bau.pop(z.split()[0], None) is not None; continue
        m = ZEILE.fullmatch(z); p = m and passt(int(m[1]), m[3] + m[4])
        if not p or not (m[2] or m[1] in sm):
            falsch.append(z)
            if m: bau.pop(m[1], None)
            continue
        if m[2]: sm[m[1]] = m[2] + sm.get(m[1], ' ')[1:]
        bau[m[1]] = p; neu += 1
    sichern('bau.json', bau); sichern('schmuck.json', sm); print(len(bau), 'Pläne,', neu, 'gelesen,', weg, 'gelöscht, nicht verstanden oder passt nicht zum Haus:', len(falsch), falsch[:40])

"""Macht aus den gemessenen Fassadenfarben (farbe.json) die Farben und Haustypen, die das Spiel zeigt: `farbe` und `stil` in kiez.json.
Aufruf: python3 putz.py   (nach uebernehmen.py; braucht nur numpy). Aufbau siehe LIESMICH.md, Abschnitt "Vom Messwert zur Hauswand"."""
import json, math, os, collections
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
H = json.load(open(REPO + '/haeuser.json')); K = json.load(open(REPO + '/kiez.json')); M = json.load(open(REPO + '/map.json')); F = json.load(open(HERE + '/farbe.json')); AL = K['alter']
MT = json.load(open(HERE + '/material.json'))['material']                 # ein Zeichen je Haus: b Ziegel, s Putz … (BMAT, siehe material.js)
F += [0] * (len(H) - len(F)); MT = MT.ljust(len(H), '.'); assert len(F) == len(H) == len(AL) == len(MT)      # später angehängte Häuser haben keine Messung
SM = {int(k): v for k, v in json.load(open(HERE + '/schmuck.json')).items()}      # was auf den Fotos wirklich zu sehen ist: Bauart, l m r Balkone, L M R Erker (links, Mitte, rechts), g Giebel, z grau und unsaniert, p verputzt, obwohl BMAT Ziegel sagt (LIESMICH.md)
GS = {int(k): v for k, v in json.load(open(HERE + '/gesehen.json')).items()}      # Farbe mit dem Auge vom Foto abgelesen, wo die Messung fehlt. Ein großer Buchstabe gilt auch gegen die Messung (Baum, Himmel, Nachbarhaus im Bild), X heißt: Messung verwerfen. Mit einem Plus dahinter (c+) bleibt der Messwert, rückt aber so nah an den abgelesenen Ton, dass er dazu passt
TON = {'w': 0xe0ddd3, 'c': 0xdccdb0, 'g': 0xaeaca6, 'm': 0x9a8a76, 'r': 0xb5684f, 'o': 0xd3946a, 'y': 0xddc07c, 'b': 0x9fadba, 'p': 0xd6b3a6, 'n': 0xb0bba0, 'd': 0x6e6c6c, 'l': 0xa898a8, 'i': 0xccd084, 'h': 0x84abd2, 'k': 0xa2c6b8, 'f': 0xd8683a}      # weiß, creme, grau, matt braun, rot, orange, gelb, blau, rosa, grün, dunkel (Anthrazit), lila, lindgrün, himmelblau, mint, kräftiges Orangerot, in derselben Skala wie farbe.json
KRAFT, HELL = 1.35, 1.0                             # wie viel bunter als gemessen, Kontrast hell/dunkel
BUNT = [(-10, .075), (25, .145), (60, .155), (105, .13), (130, .085), (165, .065), (230, .065), (280, .055), (320, .05), (350, .075)]      # größte Buntheit je Farbton (Grad): Sand, Ocker und Ziegel dürfen kräftig sein, Türkis, Blau und Lila streicht hier fast niemand

# ---- OKLab: gleicher Abstand sieht dort gleich groß aus
M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]]); N1, N2 = np.linalg.inv(M1), np.linalg.inv(M2)
def lab(v):
    c = np.array([v >> 16 & 255, v >> 8 & 255, v & 255]) / 255; return M2 @ np.cbrt(M1 @ np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))
def rgb(q):
    q = np.array(q, float)
    for _ in range(60):
        c = N1 @ ((N2 @ q) ** 3)
        if c.min() >= -.001 and c.max() <= 1.001: break
        q[1:] *= .95
    c = np.clip(c, 0, 1); c = np.where(c <= .0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - .055); return int(''.join('%02x' % int(round(x * 255)) for x in np.clip(c, 0, 1)), 16)
DUNKEL = [(-10, .62), (20, .52), (58, .52), (80, .64), (110, .68), (180, .65), (350, .62)]      # dunkelster Wert je Farbton: Ziegelrot darf tief sein, ein dunkles Oliv gibt es hier nicht
HOCH = [(-10, .62), (20, .62), (40, .65), (55, .73), (75, .83), (95, .88), (130, .84), (180, .80), (250, .74), (350, .62)]      # hellster Wert für ganz kräftige Farben
def hsh(x, y): v = math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - math.floor(v)

# ---- Straßenfronten: welche Wand schaut auf welche Straße, wohin zeigt sie
def ring(a):
    o = []
    for i, v in enumerate(a): o.append(v if i < 2 else o[i - 2] + v)
    return np.array(o, float).reshape(-1, 2) / 10
nd = np.array(M['nodes'], float).reshape(-1, 2) / 10
SG = np.array([(*nd[a], *nd[b], i) for i, s in enumerate(M['st']) if s[1] < 4 for a, b in zip(s[5], s[5][1:])]); SW = [s[2] for s in M['st']]
def near(p):
    ax, ay, bx, by, si = SG.T; dx, dy = bx - ax, by - ay; t = np.clip(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); d = np.hypot(p[0] - ax - dx * t, p[1] - ay - dy * t); i = int(d.argmin()); return d[i], int(si[i])
def kanten(h):                                         # die freien Wände eines Hauses: Nummer (wie im Spiel gezählt), Anfang, Ende, Richtung nach außen
    e = 0; party = set(h[8][0::3])
    for ri, q in enumerate(h[7]):
        r = ring(q); n = len(r); ar = (r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]).sum()
        for k in range(n):
            a, b = r[k], r[(k + 1) % n]; l = math.hypot(*(b - a))
            if e not in party and l > .25: yield e, a, b, np.array([b[1] - a[1], a[0] - b[0]]) / l * (1 if (ar > 0) == (ri == 0) else -1)
            e += 1
FR = {}                                             # Haus -> [Mitte, Richtung nach außen, Straße, Enden der Front, Länge]
for hi, h in enumerate(H):
    if h[1] >= 4: continue
    r = ring(h[7][0]); n = len(r); ar = (r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]).sum(); party = set(h[8][0::3]); best = None
    for k in range(n):
        a, b = r[k], r[(k + 1) % n]; l = math.hypot(*(b - a))
        if k in party or l < 4: continue
        o = np.array([b[1] - a[1], a[0] - b[0]]) / l * (1 if ar > 0 else -1); d, si = near((a + b) / 2 + o * 4)
        if d < SW[si] + 9 and (best is None or l > best[4]): best = [(a + b) / 2, o, M['st'][si][0], (a, b), l, k]
    if best: FR[hi] = best
ids = list(FR); P = np.array([FR[i][0] for i in ids]); O = np.array([FR[i][1] for i in ids]); ST = np.array([FR[i][2] for i in ids]); IX = {i: j for j, i in enumerate(ids)}
print('Straßenfronten', len(ids), 'gemessen', sum(1 for i in ids if F[i]))

for i in [i for i in GS if GS[i] == 'X']: F[i] = 0; del GS[i]      # X: im Foto steht ein Baum oder Auto davor, der Messwert ist wertlos
NAH = {i: GS[i][0] for i in GS if GS[i][-1] == '+'}; GS.update(NAH)
FEST = {i for i in GS if GS[i].isupper()}      # hier gilt das Auge
# ---- 1. Messwerte: wand.py hat sie schon vom Farbstich der Kamera befreit. Hier wird nichts mehr zum Nachbarn hin verschoben, sonst wird aus Gelb Rosa und aus Grau Grün
mj = [j for j, i in enumerate(ids) if F[i]]; Q = np.array([lab(F[ids[j]]) for j in mj]); med2 = np.median(Q, 0)
for a, j in enumerate(mj):                          # Schatten, Gegenlicht oder ein Stück Nachbarhaus im Bild: der Messwert weicht höchstens um .10 vom abgelesenen Ton ab
    if ids[j] in NAH: t = lab(TON[NAH[ids[j]]]); d = Q[a] - t; Q[a] = t + d * min(1, .10 / (1e-9 + math.sqrt((d[0] * .7) ** 2 + (d[1] * 2.2) ** 2 + (d[2] * 2.2) ** 2)))
print('typische Fassade (OKLab)', med2.round(3))

# ---- 2. Kräftiger: bunter und mit mehr Kontrast, der Farbton bleibt der vom Foto. Grau mit einem Hauch Blau (Himmelslicht) wird neutral
GRUND = np.array([.80, .002, .010])                 # so hell ist die typische Fassade im Spiel, mit einer Spur Sand
def kraft(q):
    a, b = q[1], q[2]; c = math.hypot(a, b)
    if c < .035 and b < 0: a, b = a * .4, b * .4
    a, b = a * KRAFT + GRUND[1], b * KRAFT + GRUND[2]; c = math.hypot(a, b); w = (math.degrees(math.atan2(b, a)) + 10) % 360 - 10; m = np.interp(w, *zip(*BUNT)); f = m * math.tanh(c / m) / c if c else 0
    return np.array([min(np.interp(c * f, [.045, .105], [.95, np.interp(w, *zip(*HOCH))]), max(np.interp(w, *zip(*DUNKEL)), GRUND[0] + (q[0] - med2[0]) * HELL)), a * f, b * f])      # kräftige Farben nicht ganz hell, sonst wird Goldgelb zu Zitrone und Rot zu Lachs
G = {ids[j]: kraft(Q[a]) for a, j in enumerate(mj) if ids[j] not in FEST}; echt = set(G); auge = [i for i in ids if i not in G and i in GS]
for i in auge: G[i] = kraft(lab(TON[GS[i].lower()]) + np.array([(hsh(i, 11) - .5) * .02, 0, 0]))

# ---- wer stößt an wen
adj = collections.defaultdict(set)
EP = np.array([(*FR[i][3][0], *FR[i][3][1]) for i in ids])
for j, i in enumerate(ids):
    a, b, c, d = EP[j]; q = np.minimum.reduce([np.hypot(EP[:, u] - x, EP[:, u + 1] - y) for x, y in ((a, b), (c, d)) for u in (0, 2)])
    for m in np.nonzero(q < 3.2)[0]:
        if m != j and H[ids[m]][0] != H[i][0]: adj[i].add(ids[m]); adj[ids[m]].add(i)

# ---- Ziegel: welche Häuser wirklich gemauert sind, sagt BMAT. Zusammenhängende Ziegelhäuser (Schule, Brauerei) bekommen eine gemeinsame Farbe: den mittleren
#      Messwert, auf Ziegelrot bis Ockergelb begrenzt und dunkler als Putz. Ist er grau oder grünlich (Schatten, Gegenlicht), gilt der nächste brauchbare Ziegelbau
ZIE = [i for i in ids if not ((i in FEST or i in NAH) and (GS[i] in 'WCGBPNDMwcgbpndm' or SM.get(i, '2')[0] != '2')) and (SM[i][0] == '2' or (MT[i] == 'b' and 'p' not in SM[i]) if i in SM else MT[i] == 'b')]; kopf = {i: i for i in ZIE}; IQ = {ids[j]: a for a, j in enumerate(mj)}
def oben(i):
    while kopf[i] != i: i = kopf[i]
    return i
for i in ZIE:
    for n in ZIE:
        if n < i and (n in adj[i] or H[n][0] == H[i][0]): kopf[oben(n)] = oben(i)
bau = collections.defaultdict(list)
for i in ZIE: bau[oben(i)].append(i)
gut, mitte = {}, {k: np.mean([FR[i][0] for i in v], 0) for k, v in bau.items()}
for k, v in bau.items():
    q = [Q[IQ[i]] if i in IQ and i not in FEST else lab(TON[GS[i].lower()]) for i in v if i in IQ or i in GS]
    if not q: continue
    z = np.median(q, 0); c = math.hypot(z[1], z[2]); w = math.degrees(math.atan2(z[2], z[1]))
    if 18 < w < 95 and c > .02:
        w = min(80, max(30, w))
        if c < .06 and w < 72: w += (72 - w) * min(1, max(0, (z[0] - .72) / .12))           # hell und blass: so sieht gelber Ziegel aus, roter ist nie hell
        gut[k] = (min(np.interp(w, [30, 45, 60, 72, 80], [.60, .64, .71, .81, .82]), max(np.interp(w, *zip(*DUNKEL)), z[0] - .05)), min(.125, max(np.interp(w, [60, 72], [.07, .09]), c * 1.6)), math.radians(w))
for k, v in bau.items():
    l, c, w = gut.get(k) or gut[min(gut, key=lambda g: np.hypot(*(mitte[g] - mitte[k])))]
    for i in v: G[i] = np.array([l + (hsh(i, 5) - .5) * .03, c * math.cos(w), c * math.sin(w)])
print('Ziegel', len(ZIE), 'Fronten,', len(bau), 'Bauten, davon', len(gut), 'mit brauchbarer Farbe'); ZIE = set(ZIE)

# ---- 3. Fronten ohne Messung: eine Farbe, die es in der Nachbarschaft gibt, und zwar die von dreien, die sich am besten von den Häusern daneben abhebt
dist = lambda u, v: math.sqrt(((u[0] - v[0]) * 1.0) ** 2 + ((u[1] - v[1]) * 2.2) ** 2 + ((u[2] - v[2]) * 2.2) ** 2)
def osm(i): return np.array([min(.95, max(.5, x[0])), *(x[1:] * min(1, .13 / (math.hypot(*x[1:]) + 1e-9)))]) if len(H[i]) > 11 and H[i][11] and (x := lab(int(H[i][11], 16))) is not None else None
KL = lambda i: 0 if AL[i] in '05' else int(AL[i]) if AL[i] in '123' else 9
gm = [j for j, i in enumerate(ids) if i in echt]; gk = np.array([KL(ids[j]) for j in gm]); est = 0
for j, i in enumerate(ids):
    if i in G: continue
    o = osm(i)
    if o is not None: G[i] = o; continue
    d = np.hypot(*(P[gm] - P[j]).T) + (gk != KL(i)) * 400; near60 = np.argsort(d)[:60]; c0, c1 = FR[i][0]; best = None
    for t in range(3):
        k = int(hsh(c0 * .37 + t * 7.1, c1 * .53) * 60)
        while ids[gm[near60[k]]] in ZIE: k = (k + 1) % 60                 # ein Putzhaus leiht sich keine Ziegelfarbe
        c = G[ids[gm[near60[k]]]] + np.array([(hsh(c1, c0 + t) - .5) * .05, 0, 0]); s = min([dist(c, G[n]) for n in adj[i] if n in G] or [1])
        if best is None or s > best[0]: best = (s, c)
    G[i] = best[1]; est += 1
print('Farbe gemessen', len(echt), 'vom Foto abgelesen', len(auge), 'aus der Nachbarschaft geschätzt', est)

# ---- 4. Nachbarn auseinanderziehen: zwei Häuser, die aneinanderstoßen und fast gleich aussehen, rücken in der Helligkeit etwas ab
MIN = .085; A0 = {i: G[i].copy() for i in G}
for _ in range(30):
    for i in ids:
        for n in adj[i]:
            if n <= i: continue
            d = dist(G[i], G[n])
            if d >= MIN: continue
            v = G[i] - G[n]; s = 1 if v[0] > 0 or (v[0] == 0 and hsh(i, n) < .5) else -1; e = (MIN - d) * .3
            for k, sg in ((i, s), (n, -s)):
                if k not in ZIE: G[k] = np.array([min(.95, max(min(G[k][0], .62), G[k][0] + sg * e)), G[k][1] * (1 - sg * e * .8), G[k][2] * (1 - sg * e * .8)])
    for i in ids: G[i] = G[i] * .93 + A0[i] * .07                         # nicht weiter weg vom Messwert als nötig
z = [dist(G[i], G[n]) for i in ids for n in adj[i] if n > i]; print('Abstand zum Nachbarn: Median %.3f, unter .05: %.0f %%' % (np.median(z), 100 * np.mean(np.array(z) < .05)))

# ---- 5. Bauart: 0 reicher Stuck, 1 ruhiger Stuck mit Bögen, 2 Klinker, 3 glatt abgeputzt, 4 zwanziger Jahre, 5 Nachkrieg, 6 Neubau, 7 Platte
BR = {}
def ziegel(q): c = math.hypot(q[1], q[2]); w = math.degrees(math.atan2(q[2], q[1])); return q[0] < .72 and c > .075 and 5 < w < 58
WEISS = {'Streustraße', 'Langhansstraße', 'Gustav-Adolf-Straße', 'Lehderstraße', 'Goethestraße', 'Charlottenburger Straße', 'Friesickestraße', 'Roelckestraße', 'Behaimstraße'}
def stil(i):
    t, a = H[i][1], AL[i]
    if i in SM: return int(SM[i][0])                                      # auf dem Foto gesehen: das gilt vor jeder Schätzung aus Baualter und Geschosshöhe
    if t == 1:                                                            # flaches Dach: hohe Häuser und niedrige Geschosse sind Platte, der Rest Siedlungen der zwanziger bis fünfziger Jahre
        fl = max(1, H[i][2]); g = H[i][3] / 8 / fl
        if 3 <= fl <= 5 and g > 3.4 and i in FR and M['names'][FR[i][2]] in WEISS: return (0, 1, 3)[int(hsh(i, 7) * 3)]      # Weißensee: auch hier stehen Mietshäuser um 1900
        return 7 if fl >= 7 or (fl >= 5 and g < 3.35) else 4
    if t == 3: return 3
    if a == '3': return 6
    if a == '2': return 5
    if a == '1': return 4
    if i in ZIE or (MT[i] == '.' and i in G and ziegel(G[i])): return 2       # was BMAT als Putz erkennt, ist nur rötlich gestrichen
    return int(code(i)[0])
# Fassaden, die auf keinem brauchbaren Foto zu sehen sind, sehen aus wie eine gesehene in der Nähe. Erker, Giebel und reicher Stuck werden dabei nie übernommen: Die gibt es nur, wo sie belegt sind
SI = [i for i in SM if i in FR and SM[i][0] in '013']; SP = np.array([FR[i][0] for i in SI]); GE = {}
def code(i):
    if i in SM: return SM[i]
    if i not in GE:
        p = FR[i][0] if i in FR else ring(H[i][7][0]).mean(0); n = np.argsort(np.hypot(*(SP - p).T))[:14]; v = SM[SI[n[int(hsh(p[0] * .713, p[1] * .291) * 14)]]]
        GE[i] = v[0].replace('0', '1') + ''.join(c for c in v[1:] if c in 'lmr')
    return GE[i]
for i in ids: BR[i] = stil(i)
for i in FEST:
    if GS[i] == 'D': G[i] = np.array([.47, .002, -.008])                      # Anthrazit und Schwarzblau: im Spiel sonst zu hell
for i in SM:
    if 'z' in SM[i] and i in G: G[i] = np.array([.60, .004, .018])             # seit dem Krieg nicht mehr gestrichen
for i, c in ((3500, 0xd99a62), (3422, 0xddcf9f)): G[i] = lab(c)              # zwei Eckhäuser mit Turm, Farbe von Hand nach Straßenfotos (nicht gemessen)
# ---- Wohnstadt Carl Legien (Bruno Taut, 1929/30, Welterbe): zur Straße überall sonniges Gelb, die Höfe je Block rot, blau oder grün (Landesdenkmalamt Berlin)
NM = M['names']; LEG = {'Küselstraße', 'Lindenhoekweg', 'Sodtkestraße', 'Trachtenbrodtstraße'}; LEG2 = LEG | {'Georg-Blank-Straße', 'Sültstraße', 'Gubitzstraße', 'Erich-Weinert-Straße'}
kern = np.array([FR[i][0] for i in ids if NM[FR[i][2]] in LEG and 4 <= H[i][2] <= 5]); leg = []
for i in ids:
    if NM[FR[i][2]] in LEG2 and 4 <= H[i][2] <= 6 and H[i][1] < 2 and AL[i] in '1590' and np.hypot(*(kern - FR[i][0]).T).min() < 75 and H[i][3] / 8 / H[i][2] > 3.3 and i not in FEST and NAH.get(i, 'y') == 'y': leg.append(i); G[i] = np.array([.885, .012, .118]) + np.array([(hsh(i, 3) - .5) * .03, 0, 0]); BR[i] = 4
def hofpaar(p):                                        # drei Hofpaare entlang der Erich-Weinert-Straße. Dass sie rot, blau und grün sind, ist belegt, die Reihenfolge nicht
    s = (p[0] - 782) * .875 - (p[1] - 779) * .485; return 0x4a6f9e if 95 < s < 175 else 0x5f8553 if 175 <= s < 252 else 0xa8503a if 252 <= s < 335 else 0
print('Carl Legien', len(leg), 'Häuser')
# ---- alle Teile eines Gebäudes wie die Front; Höfe und Rückgebäude ohne Front bleiben leer (das Spiel nimmt dort eine ruhige Farbe)
par = {}
for i in ids: par.setdefault(H[i][0], i)
out = [0] * len(H); st = []
for i, h in enumerate(H):
    q = i if i in G else par.get(h[0]) if h[1] < 4 else None
    if q is not None: out[i] = rgb(G[q])
    elif F[i] and h[1] < 4: out[i] = rgb(kraft(lab(F[i])))
    st.append(str(BR[i] if i in BR else (BR[q] if q is not None and h[1] == H[q][1] else stil(i)) if h[1] < 4 else 0))
# Hofwände: gegenüber steht innerhalb von 60 m ein anderes Haus der Siedlung, ohne dass eine Straße dazwischenliegt. Eintrag: Haus, Farbe, Nummern der Wände
LB = {H[i][0] for i in leg}; LE = [(i, e, a, b, o) for i, h in enumerate(H) if h[0] in LB and h[1] < 4 for e, a, b, o in kanten(h)]; hofw = collections.defaultdict(list)
A = np.array([[*a, *b] for _, _, a, b, _ in LE])
for i, e, a, b, o in LE:
    m = (a + b) / 2 + o * .3; c = hofpaar(m); d = A[:, 2:] - A[:, :2]; q = o[0] * d[:, 1] - o[1] * d[:, 0]; q[np.abs(q) < 1e-9] = 1e-9; w = A[:, :2] - m
    t = (w[:, 0] * d[:, 1] - w[:, 1] * d[:, 0]) / q; u = (w[:, 0] * o[1] - w[:, 1] * o[0]) / q
    v = SG[:, 2:4] - SG[:, :2]; z = o[0] * v[:, 1] - o[1] * v[:, 0]; z[np.abs(z) < 1e-9] = 1e-9; y = SG[:, :2] - m; ts = (y[:, 0] * v[:, 1] - y[:, 1] * v[:, 0]) / z; us = (y[:, 0] * o[1] - y[:, 1] * o[0]) / z; ab = ts[(ts > 0) & (us >= 0) & (us <= 1)]      # liegt eine Straße dazwischen, ist es die Straßenseite
    if c and ((t > 6) & (t < min(60, ab.min() if len(ab) else 60)) & (u > 0) & (u < 1)).any(): hofw[(i, c)].append(e)
K['hof'] = [[i, c, *e] for (i, c), e in hofw.items()]
for i, c in json.load(open(HERE + '/exakt.json')).items(): out[int(i)] = int(c[1:], 16)      # feste Farben, gelten vor Messung und Buchstabe
K['farbe'] = out; K['stil'] = ''.join(st)
# Schmuck je Haus an der Straße: Nummer, Bitfeld 1 2 4 Balkone, 8 16 32 Erker, 64 Giebel. Steht ein Haus nicht darin, hat es nichts davon
K['turm'] = json.load(open(HERE + '/ecktuerme.json'))      # Haus, Ecke x y, Winkel, Radius, Höhe über der Traufe, Haube, Farbe, nur auf dem Dach
# Bauplan je Haus nach Foto (bau.json, siehe LIESMICH.md): Haus, Nummer der Wand, ob sie von vorn gesehen von rechts nach links läuft, Plan
K['bau'] = [v for i, p in sorted((int(k), v) for k, v in json.load(open(HERE + '/bau.json')).items()) if i in FR for a, b in [FR[i][3]] for v in (i, FR[i][5], 0 if (b - a) @ np.array([-FR[i][1][1], FR[i][1][0]]) > 0 else 1, p)]
K['schmuck'] = [v for i in ids if BR[i] < 7 and (H[i][1] < 2 if i in SM else H[i][1] == 0 and BR[i] in (0, 1, 3)) and (m := sum(1 << 'lmrLMRg'.index(c) for c in code(i)[1:] if c in 'lmrLMRg')) for v in (i, m)]
json.dump(K, open(REPO + '/kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('Fronten angesehen', sum(1 for i in ids if i in SM), 'Häuser mit Farbe', sum(1 for v in out if v), 'mit Schmuck', len(K['schmuck']) // 2, 'Bauarten', collections.Counter(K['stil']), 'an der Straße', collections.Counter(BR.values()))

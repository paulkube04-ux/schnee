"""Echte Ampelmasten und Richtungspfeile aus der Straßenbefahrung Berlin (dl-de/zero-2.0), schreibt `ampel` in kiez.json.
Aufruf: python3 werkzeug/kiez/ampel.py     (holt die Daten selbst, dauert ein paar Sekunden, braucht numpy)
  m: x, y (dm), Art: 1 gerader Pfosten, 2 Mast mit geradem Ausleger, 3 Bogenmast, 0 unbekannt (in Mitte fehlt die Art)
  p: x, y (dm), Pfeil auf der Fahrbahn: 1 geradeaus, 2 geradeaus und links, 3 geradeaus und rechts, 4 links, 5 rechts
Nur im Umkreis der Ampelkreuzungen aus map.json. Was die Nummern bedeuten, ist an Straßenfotos (Mapillary) nachgesehen."""
import json, os, re, urllib.request, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.join(HERE, '..', '..')
L = json.load(open(HERE + '/lage.json')); Ri = np.array(L['Ri']); c0 = np.array(L['c0']); off = np.array(L['off'])
LI = np.array(json.load(open(REPO + '/map.json'))['lights']) / 10
def hol(n, umkreis, art):
    u = ('https://gdi.berlin.de/services/wfs/strassenbefahrung?service=WFS&version=2.0.0&request=GetFeature&typeNames=strassenbefahrung:%s'
         '&outputFormat=application/json&srsName=EPSG:25833&bbox=391000,5820000,395500,5823900,urn:ogc:def:crs:EPSG::25833' % n)
    o = []
    for f in json.load(urllib.request.urlopen(u, timeout=120))['features']:
        a = art(f['properties'])
        if a is None: continue
        p = (np.array(f['geometry']['coordinates'][:2]) - c0) @ Ri.T + off
        if np.hypot(*(LI - p).T).min() < umkreis: o.append([int(round(p[0] * 10)), int(round(p[1] * 10)), a])
    return [v for r in sorted(o) for v in r]
def pfeil(p):
    m = re.search(r'RP-([1-5])\b', p['pikt_nr'] or ''); return int(m[1]) if m else None
A = {'m': hol('at_mast_lsa', 45, lambda p: int((p['mas'] or '0').strip() or 0)), 'p': hol('an_fahrbahnmarkierung_piktogramm', 75, pfeil)}
K = json.load(open(REPO + '/kiez.json')); K['ampel'] = A
json.dump(K, open(REPO + '/kiez.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('Masten', len(A['m']) // 3, 'davon mit Ausleger', sum(a > 1 for a in A['m'][2::3]), 'Pfeile', len(A['p']) // 3)

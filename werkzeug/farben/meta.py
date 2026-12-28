"""Sucht alle Mapillary-Fotos vor den Straßenfronten des Spiels, schreibt meta.json ins aktuelle Verzeichnis (rund 20 Minuten).
Die Schnittstelle gibt je Anfrage nur wenige hundert Fotos her. In vollen Straßen fehlten deshalb mit großen Feldern (27 m) mehr als die Hälfte, darum Felder von 16 m.
Auch zu viele Anfragen auf einmal kosten Fotos: Mit 80 gleichzeitig fehlten in denselben Feldern gut zwei Drittel, ohne jede Fehlermeldung. Darum nur 24.
Der Zugangsschlüssel steht nicht hier: die Cloud-Umgebung hängt ihn an Anfragen an graph.mapillary.com an."""
import os, io, json, time, contextlib, urllib.request, concurrent.futures as cf
import numpy as np
from pyproj import Transformer
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE + '/putz.py').read(); PZ = {'__file__': HERE + '/putz.py'}
with contextlib.redirect_stdout(io.StringIO()): exec(src[:src.index('# ---- 1.')], PZ)          # dieselben Fronten wie in putz.py
L = json.load(open(HERE + '/../kiez/lage.json')); Rm = np.linalg.inv(np.array(L['Ri'])); c0 = np.array(L['c0']); off = np.array(L['off']); T = Transformer.from_crs(25833, 4326, always_xy=True)
Z = {(int(p[0] // 16), int(p[1] // 16)) for m, o, *_ in PZ['FR'].values() for d in (10, 20, 30, 42) for s in range(-24, 25, 8) for p in [m + o * d + np.array([-o[1], o[0]]) * s]}
F = 'id,computed_geometry,captured_at,camera_type,width,height,computed_rotation,camera_parameters,sequence'
def feld(z):
    u = Rm @ (np.array(z) * 16 + 8. - off) + c0; lo, la = T.transform(*u)
    for t in range(4):
        try: return json.load(urllib.request.urlopen('https://graph.mapillary.com/images?fields=%s&bbox=%.6f,%.6f,%.6f,%.6f&limit=300' % (F, lo - .00012, la - .000073, lo + .00012, la + .000073), timeout=50))['data']
        except Exception: time.sleep(1 + t)
if __name__ == '__main__':
    print('Felder', len(Z), flush=True); res = {}; fehlt = 0
    with cf.ThreadPoolExecutor(24) as ex:
        for k, d in enumerate(ex.map(feld, sorted(Z))):
            if d is None: fehlt += 1; continue
            for r in d:
                if 'computed_rotation' in r and 'computed_geometry' in r: res[r['id']] = r
            if k % 500 == 0: print(k, len(res), fehlt, flush=True)
    json.dump(list(res.values()), open('meta.json', 'w')); print('Fotos', len(res), 'Felder ohne Antwort', fehlt)

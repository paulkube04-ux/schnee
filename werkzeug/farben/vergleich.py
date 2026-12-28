"""Bilder zum Prüfen der Baupläne: oben das entzerrte Foto (aus fronten.py), darunter dasselbe Haus im Spiel von vorn und schräg.
Aufruf: THREE=/pfad/three.min.js python3 vergleich.py ORDNER bild.jpg HAUS [HAUS …]      ORDNER ist der von fronten.py. Die Bilder enthalten Mapillary-Fotos (CC BY-SA 4.0), nicht ins Repo legen"""
import sys, os, json, subprocess, tempfile
from PIL import Image, ImageDraw
sys.argv, ARG = ['bauplan.py'], sys.argv; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from bauplan import FR, H, PZ
ORD, OUT, ids = ARG[1], ARG[2], [int(x) for x in ARG[3:]]; W, Q = 420, 380; F = json.load(open(ORD + '/fronten.json')); t = tempfile.mkdtemp()
json.dump([[i, *map(float, FR[i][0]), *map(float, FR[i][1]), float(FR[i][4] / 2 + 2), H[i][3] / 10] for i in ids], open(t + '/l.json', 'w'))
subprocess.run(['node', HERE + '/vergleich.js', t + '/l.json', t + '/b.jpg'], check=True)
o = Image.new('RGB', (len(ids) * W, Q * 3 + 16), (24, 26, 34)); d = ImageDraw.Draw(o); o.paste(Image.open(t + '/b.jpg'), (0, 16 + Q))
for k, i in enumerate(ids):
    z = sorted(F.get(str(i), []), key=lambda z: -(z[3] or 0) * z[4]); d.text((k * W + 3, 2), '%d %s' % (i, PZ['M']['names'][FR[i][2]]), fill='white')
    if z: im = Image.open('%s/%d_%d.jpg' % (ORD, i, z[0][5])); s = min((W - 6) / im.width, Q / im.height); o.paste(im.resize((int(im.width * s), int(im.height * s))), (k * W, 16))
o.save(OUT, quality=88); print(OUT, o.size)

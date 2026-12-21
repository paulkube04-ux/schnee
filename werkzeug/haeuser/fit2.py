import json,numpy as np
from PIL import Image, ImageDraw
m=json.load(open('/home/user/schnee/map.json'))
def dec(w): return np.array(w,float).reshape(-1,2)/10
R=2.0 # m per px
W=1700; H=1700  # covers ±1700m
def ras(polys):
  im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im)
  for p in polys: d.polygon([(x/R+W/2,H/2-y/R) for x,y in p],fill=1)
  return np.array(im,np.float32)
G=ras([dec(b['w'][0]) for b in m['blocks']])
print('game cover',G.mean())
d=json.load(open('/tmp/geo/alkis.json'))
U=[]
for f in d['features']:
  if f['properties']['bezeich']!='AX_Gebaeude': continue
  if f['properties']['ofl'] not in (None,0,1000) : pass
  for poly in f['geometry']['coordinates']: U.append(np.array(poly[0]))
c0=np.array([392789.671,5822365.29])
best=None
Gf=np.fft.rfft2(G)
for rot in np.arange(-14,3,1.0):
 for s in [0.96,1.0,1.04]:
  a=np.radians(rot); Rm=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*s
  # utm -> game: g = Rm^-1 (u-c0)
  Ri=np.linalg.inv(Rm)
  I=ras([ (p-c0)@Ri.T for p in U])
  cc=np.fft.irfft2(Gf*np.conj(np.fft.rfft2(I)),s=G.shape)
  k=np.unravel_index(np.argmax(cc),cc.shape); v=cc[k]
  if best is None or v>best[0]: best=(v,rot,s,k)
  print(rot,s,v,k,flush=True)
print(best)

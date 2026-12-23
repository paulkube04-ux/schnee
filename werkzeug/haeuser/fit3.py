import json,numpy as np
from PIL import Image, ImageDraw
m=json.load(open('/home/user/schnee/map.json'))
def dec(w): return np.array(w,float).reshape(-1,2)/10
R=1.0; W=3400; H=3400
def ras(polys):
  im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im)
  for p in polys: d.polygon([(x/R+W/2,H/2-y/R) for x,y in p],fill=1)
  return np.array(im,np.float32)
G=ras([dec(b['w'][0]) for b in m['blocks']])
d=json.load(open('/tmp/geo/alkis.json'))
U=[np.array(poly[0]) for f in d['features'] if f['properties']['bezeich']=='AX_Gebaeude' for poly in f['geometry']['coordinates']]
c0=np.array([392789.671,5822365.29])
Gf=np.fft.rfft2(G);best=None
for rot in np.arange(-2.8,-1.19,0.2):
 for s in [0.99,0.995,1.0,1.005,1.01]:
  a=np.radians(rot); Rm=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*s; Ri=np.linalg.inv(Rm)
  I=ras([(p-c0)@Ri.T for p in U])
  cc=np.fft.irfft2(Gf*np.conj(np.fft.rfft2(I)),s=G.shape)
  k=np.unravel_index(np.argmax(cc),cc.shape); v=cc[k]
  r=k[0] if k[0]<H/2 else k[0]-H; c=k[1] if k[1]<W/2 else k[1]-W
  iou=v/(G.sum()+I.sum()-v)
  if best is None or v>best[0]: best=(v,rot,s,r,c,iou)
  print(round(rot,2),s,v,r,c,round(iou,3),flush=True)
print(best)
v,rot,s,r,c,iou=best
a=np.radians(rot); Rm=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*s; Ri=np.linalg.inv(Rm)
off=np.array([c*R,-r*R])
json.dump({'Ri':Ri.tolist(),'c0':c0.tolist(),'off':off.tolist()},open('xf.json','w'))

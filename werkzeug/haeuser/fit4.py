import json,numpy as np
from PIL import Image, ImageDraw
m=json.load(open('/home/user/schnee/map.json'));x=json.load(open('xf.json'))
Ri=np.array(x['Ri']);c0=np.array(x['c0']);off=np.array(x['off'])
d=json.load(open('/tmp/geo/alkis.json'))
U=[(np.array(poly[0])-c0)@Ri.T+off for f in d['features'] if f['properties']['bezeich']=='AX_Gebaeude' for poly in f['geometry']['coordinates']]
B=[np.array(b['w'][0]).reshape(-1,2)/10 for b in m['blocks']]
R=0.5; T=300; N=int(T/R)
def ras(polys,cx,cy):
  im=Image.new('L',(N,N),0);dr=ImageDraw.Draw(im)
  for p in polys:
    if p[:,0].max()<cx-T/2 or p[:,0].min()>cx+T/2 or p[:,1].max()<cy-T/2 or p[:,1].min()>cy+T/2: continue
    dr.polygon([((a-cx)/R+N/2,N/2-(b-cy)/R) for a,b in p],fill=1)
  return np.array(im,np.float32)
out=[]
for cx in range(-1350,1351,150):
 for cy in range(-1450,1451,150):
  G=ras(B,cx,cy); 
  if G.mean()<0.08: continue
  I=ras(U,cx,cy)
  win=np.outer(np.hanning(N),np.hanning(N))
  cc=np.fft.irfft2(np.fft.rfft2(G*win)*np.conj(np.fft.rfft2(I*win)),s=G.shape)
  # limit to ±10m
  L=int(10/R); sub=np.full_like(cc,-1e9)
  for i in range(-L,L+1): 
    sub[i%N, np.r_[0:L+1, N-L:N]]=cc[i%N, np.r_[0:L+1, N-L:N]]
  k=np.unravel_index(np.argmax(sub),sub.shape)
  r=k[0] if k[0]<N/2 else k[0]-N; c=k[1] if k[1]<N/2 else k[1]-N
  out.append((cx,cy,float(c*R),float(-r*R),float(G.mean())))
  print(cx,cy,c*R,-r*R,round(G.mean(),2),flush=True)
json.dump(out,open('grid.json','w'))

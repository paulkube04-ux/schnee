import json,numpy as np
from pyproj import Transformer
from PIL import Image, ImageDraw
T=Transformer.from_crs(4326,25833,always_xy=True)
m=json.load(open('/home/user/schnee/map.json'))
pts={'Kollwitzplatz':(52.5365,13.4172),'Rosenthaler Platz':(52.5297,13.4014),'Falkplatz':(52.5467,13.4053),'Humannplatz':(52.5486,13.4228),'Senefelderplatz':(52.5325,13.4125)}
P=dict(m['places'])
A=[];B=[]
for k,(la,lo) in pts.items():
  if k in P: e,n=T.transform(lo,la); A.append([P[k][0]/10,P[k][1]/10]); B.append([e,n]); print(k,P[k],e,n)
A=np.array(A);B=np.array(B)
# fit similarity game->utm
M=np.c_[A,np.ones(len(A))]
sol,*_=np.linalg.lstsq(M,B,rcond=None);print(sol); print('resid',np.c_[A,np.ones(len(A))]@sol-B)
np.save('aff0.npy',sol)

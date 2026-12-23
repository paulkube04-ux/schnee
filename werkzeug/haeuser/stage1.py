import json,numpy as np,pickle
from shapely.geometry import Polygon,box
from shapely.strtree import STRtree
from shapely import make_valid
m=json.load(open('/home/user/schnee/map.json'));x=json.load(open('xf2.json'))
Ri=np.array(x['Ri']);c0=np.array(x['c0']);off=np.array(x['off'])
tf=lambda pts:(np.array(pts)[:,:2]-c0)@Ri.T+off
BOX=box(-1460,-1580,1460,1570)
P=json.load(open('/tmp/geo/lod2parts.json'))
parts=[]
for p in P:
  for gi,g in enumerate(p['g']):
    try: poly=make_valid(Polygon(tf(g),[tf(h) for h in p['gh']] if gi==0 else []))
    except Exception as e: continue
    if poly.is_empty or not BOX.intersects(poly): continue
    if poly.geom_type!='Polygon':
      polys=[q for q in getattr(poly,'geoms',[]) if q.geom_type=='Polygon']
      if not polys: continue
      poly=max(polys,key=lambda q:q.area)
    parts.append(dict(p,poly=poly))
print('parts',len(parts))
blocks=[];bt=[]
for i,b in enumerate(m['blocks']):
  rings=[np.array(w).reshape(-1,2)/10 for w in b['w']]
  try: bp=make_valid(Polygon(rings[0],rings[1:]))
  except: continue
  blocks.append(bp);bt.append(i)
tree=STRtree(blocks)
for q in parts:
  ov={}
  for j in tree.query(q['poly']):
    a=q['poly'].intersection(blocks[j]).area
    if a>0: ov[bt[j]]=ov.get(bt[j],0)+a
  q['ov']=ov; q['frac']=sum(ov.values())/max(q['poly'].area,1e-6)
pickle.dump(parts,open('/tmp/geo/parts.pkl','wb'))
fr=np.array([q['frac'] for q in parts]); A=np.array([q['poly'].area for q in parts])
print('area total',A.sum(),'covered>0.4',A[fr>0.4].sum(), 'n>0.4',(fr>0.4).sum(),'n<0.1',(fr<0.1).sum(),'area<0.1',A[fr<0.1].sum())

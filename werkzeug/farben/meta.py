"""Sucht alle Mapillary-Fotos entlang der Straßen des Spiels, schreibt meta.json ins aktuelle Verzeichnis (rund 20 Minuten).
Der Zugangsschlüssel steht nicht hier: die Cloud-Umgebung hängt ihn an Anfragen an graph.mapillary.com an."""
import os,json,urllib.request,concurrent.futures as cf,time,sys,numpy as np
from pyproj import Transformer
from shapely.geometry import LineString
HERE=os.path.dirname(os.path.abspath(__file__))
M=json.load(open(HERE+'/../../map.json'));L=json.load(open(HERE+'/../kiez/lage.json'))
Ri=np.array(L['Ri']);Rm=np.linalg.inv(Ri);c0=np.array(L['c0']);off=np.array(L['off'])
T=Transformer.from_crs(25833,4326,always_xy=True)
N=np.array(M['nodes']).reshape(-1,2)/10
pts=[]
for st in M['st']:
    if st[1]>=4 or len(st[5])<2: continue
    ln=LineString(N[st[5]])
    for d in np.arange(10,ln.length,22):
        p=ln.interpolate(d)
        if abs(p.x)<1340 and -1460<p.y<1450: pts.append((p.x,p.y))
print('points',len(pts),flush=True)
F='id,computed_geometry,computed_compass_angle,captured_at,is_pano,camera_type,width,height,computed_rotation,computed_altitude,camera_parameters,sequence'
def get(p):
    u=Rm@(np.array(p)-off)+c0; lo,la=T.transform(u[0],u[1]); dx=0.00020; dy=0.00012
    url='https://graph.mapillary.com/images?fields=%s&bbox=%f,%f,%f,%f&limit=200'%(F,lo-dx,la-dy,lo+dx,la+dy)
    for k in range(4):
        try: return json.load(urllib.request.urlopen(url,timeout=60))['data']
        except Exception as e: time.sleep(1+2*k)
    return None
res={};fail=0;t0=time.time()
with cf.ThreadPoolExecutor(10) as ex:
    for k,d in enumerate(ex.map(get,pts)):
        if d is None: fail+=1;continue
        for r in d: res[r['id']]=r
        if k%100==0: print(k,len(res),fail,round(time.time()-t0),flush=True)
        if k%500==0: json.dump(list(res.values()),open('meta.json','w'))
json.dump(list(res.values()),open('meta.json','w'));print('images',len(res),'fail',fail,flush=True)

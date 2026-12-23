import glob,json,sys
from lxml import etree
NS={'gml':'http://www.opengis.net/gml','bldg':'http://www.opengis.net/citygml/building/2.0','core':'http://www.opengis.net/citygml/2.0'}
def nsfix(root):
  for k,v in root.nsmap.items():
    if k in ('gml','bldg','core') : NS[k]=v
def polys(el):
  out=[]
  for p in el.iter('{%s}Polygon'%NS['gml']):
    rings=[]
    for lr in p.iter('{%s}LinearRing'%NS['gml']):
      pl=lr.find('{%s}posList'%NS['gml'])
      if pl is not None: v=list(map(float,pl.text.split()))
      else: v=[float(t) for pos in lr.iter('{%s}pos'%NS['gml']) for t in pos.text.split()]
      rings.append([v[i:i+3] for i in range(0,len(v),3)])
    out.append(rings)
  return out
def part(el,bid,pid):
  B=NS['bldg']
  rt=el.find('{%s}roofType'%B); fn=el.find('{%s}function'%B); mh=el.find('{%s}measuredHeight'%B)
  g=[];r=[];w=[]
  for bb in el.findall('{%s}boundedBy'%B):
    for s in bb:
      tag=etree.QName(s).localname
      if tag=='GroundSurface': g+=polys(s)
      elif tag=='RoofSurface': r+=polys(s)
  if not g: return None
  gz=min(p[2] for P in g for R in P for p in R)
  rz=[p[2] for P in r for R in P for p in R] or [gz]
  # roof surfaces: area-weighted check of flatness
  return {'b':bid,'p':pid,'rt':rt.text if rt is not None else None,'fn':fn.text if fn is not None else None,
          'mh':float(mh.text) if mh is not None else None,'gz':gz,'ez':min(rz),'rz':max(rz),
          'g':[[ [round(p[0],2),round(p[1],2)] for p in R] for P in g for R in P[:1]],
          'gh':[[ [round(p[0],2),round(p[1],2)] for p in R] for P in g for R in P[1:]],
          'roof':[[[round(p[0],2),round(p[1],2),round(p[2],2)] for p in P[0]] for P in r]}
out=[]
for f in sorted(glob.glob('/tmp/geo/lod2/*.xml')):
  root=etree.parse(f).getroot(); nsfix(root)
  for b in root.iter('{%s}Building'%NS['bldg']):
    bid=b.get('{%s}id'%NS['gml'])
    parts=b.findall('{%s}consistsOfBuildingPart/{%s}BuildingPart'%(NS['bldg'],NS['bldg']))
    if parts:
      for p in parts:
        x=part(p,bid,p.get('{%s}id'%NS['gml']))
        if x: out.append(x)
    else:
      x=part(b,bid,bid)
      if x: out.append(x)
  print(f,len(out),file=sys.stderr)
json.dump(out,open('/tmp/geo/lod2parts.json','w'))

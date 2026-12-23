import json,numpy as np
g=np.array(json.load(open('grid.json')))
X=np.c_[g[:,0],g[:,1],np.ones(len(g))];D=g[:,2:4]
keep=np.ones(len(g),bool)
for it in range(4):
  A,*_=np.linalg.lstsq(X[keep],D[keep],rcond=None); r=np.linalg.norm(X@A-D,axis=1); keep=r<1.5
  print(it,keep.sum(),np.sqrt((r[keep]**2).mean()))
print(A)
x=json.load(open('xf.json'))
Ri=np.array(x['Ri']);c0=np.array(x['c0']);off=np.array(x['off'])
# g1 = Ri(u-c0)+off ; g = g1 + A^T [g1,1] = (I+A[:2].T) g1 + A[2]
M=np.eye(2)+A[:2].T
Ri2=M@Ri; off2=M@off+A[2]
json.dump({'Ri':Ri2.tolist(),'c0':c0.tolist(),'off':off2.tolist()},open('xf2.json','w'))
print(Ri2,off2, 'scale',np.sqrt(abs(np.linalg.det(Ri2))), 'rot',np.degrees(np.arctan2(Ri2[1,0],Ri2[0,0])))

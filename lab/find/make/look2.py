"""lay out the closest pairs, best first, to look at every one"""
from pairs import *;import cv2,sys
from track import path
R=load();B={}
for o in R:
    if o['i'] not in B or o['v']>B[o['i']]['v']:B[o['i']]=o
L=sorted(B.values(),key=lambda o:-o['v']);src=sys.argv[1] if len(sys.argv)>1 else '';L=[o for o in L if src in o['src']][int(sys.argv[2]):int(sys.argv[3])];O=[]
print(len(B),'shots with pairs')
for q,o in enumerate(L):
    c=cv2.VideoCapture(path(o['i']));c.set(1,int(o['t']*(c.get(5) or 25)));_,g=c.read();h=g.shape[0]
    for k in(o['a']['k'],o['b']['k']):
        for a,z in [(5,6),(5,7),(7,9),(6,8),(8,10),(5,11),(6,12),(11,12)]:
            if min(k[a,2],k[z,2])>.35:cv2.line(g,*[tuple(int(v*h) for v in k[w,:2]) for w in(a,z)],(0,220,255),max(1,h//160))
    g=cv2.resize(g,(180,135),interpolation=3);cv2.putText(g,f"{q+int(sys.argv[2])} {o['v']:.2f}",(3,12),0,.42,(0,0,0),3);cv2.putText(g,f"{q+int(sys.argv[2])} {o['v']:.2f}",(3,12),0,.42,(80,255,80),1);O.append(g)
O+=[O[0]*0]*(-len(O)%10);cv2.imwrite(sys.argv[4],np.vstack([np.hstack(O[a:a+10]) for a in range(0,len(O),10)]),[1,84]);json.dump([[o['i'],round(o['t'],3)] for o in L],open(sys.argv[4]+'.json','w'))

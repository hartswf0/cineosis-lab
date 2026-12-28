import pickle,json,cv2,numpy as np,sys
from track import path
R=pickle.load(open(sys.argv[1],'rb'));K=[tuple(x[:2]) for x in json.load(open(sys.argv[2]))];a,b=int(sys.argv[3]),int(sys.argv[4]);I=[]
for q,k in enumerate(K):
    if not a<=q<b or k not in R:continue
    r=R[k];c=cv2.VideoCapture(path(k[0]));c.set(1,int(k[1]*(c.get(5) or 25)));_,g=c.read();W=int(225*g.shape[1]/g.shape[0]);g=(cv2.resize(g,(W,225),interpolation=3)*.85).astype(np.uint8);cv2.polylines(g,[np.int32(np.array(z)*225) for z in r['L']],True,(40,220,255),2,16)
    if W>300:g=cv2.resize(g,(300,int(225*300/W)))
    p=np.zeros((228,303,3),np.uint8);p[:g.shape[0],:g.shape[1]]=g;T=f"{q} {min(min(x) for x in r['agree']):.2f} {r.get('overlap',0):.2f}{'' if all(r['found']) else ' nobox'}"
    cv2.putText(p,T,(4,18),0,.55,(0,0,0),4);cv2.putText(p,T,(4,18),0,.55,(80,255,80),1);I.append(p)
I+=[I[0]*0]*(-len(I)%6);cv2.imwrite(sys.argv[5],np.vstack([np.hstack(I[k:k+6]) for k in range(0,len(I),6)]));print(len(I))

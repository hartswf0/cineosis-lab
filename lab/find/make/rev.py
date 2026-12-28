"""Every outline on the page, big enough to judge. python3 rev.py pairs|things -> zr_*.jpg, 30 a sheet, numbered by row in the json"""
import json,sys,cv2,numpy as np
from track import path
O=[x[0] for x in json.load(open('order.json'))];w=sys.argv[1];J=json.load(open(sys.argv[2] if len(sys.argv)>2 else f'site/{w}.json'));I=[]
for q,r in enumerate(J):
    L=r[7] if w=='pairs' else r[9];c=cv2.VideoCapture(path(O[r[0]]));c.set(1,int(r[2]*(c.get(5) or 25)));_,g=c.read();h=g.shape[0];s=225/h;g=cv2.resize(g,(int(g.shape[1]*s),225),interpolation=3);g=(g*.85).astype(np.uint8)
    cv2.polylines(g,[np.int32(np.array(z)*225) for z in L],False,(40,220,255),2,16);p=np.zeros((228,303,3),np.uint8);g=g[:,max(0,(g.shape[1]-300)//2):][:,:300] if g.shape[1]<=420 else cv2.resize(g,(300,int(225*300/g.shape[1])));p[:g.shape[0],:g.shape[1]]=g
    cv2.putText(p,str(q),(4,20),0,.65,(0,0,0),4);cv2.putText(p,str(q),(4,20),0,.65,(80,255,80),2);I.append(p)
for a in range(0,len(I),36):
    b=I[a:a+36];b+=[b[0]*0]*(36-len(b));cv2.imwrite(f'zr_{w}{a//36}.jpg',np.vstack([np.hstack(b[k:k+6]) for k in range(0,36,6)]))

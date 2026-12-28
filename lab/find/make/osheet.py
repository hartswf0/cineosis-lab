import json,cv2,numpy as np,pickle,sys
from track import path;from outline import jobs
R=pickle.load(open('outline.pkl','rb'));I=[]
for i,t,P in jobs()[int(sys.argv[1]):int(sys.argv[2])]:
    r=R.get((i,t));
    if not r or not r[0]:continue
    c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));_,g=c.read();h=g.shape[0];l=np.zeros_like(g);Q=[np.int32(np.array(z)*h) for z in r[0]['L']];cv2.polylines(l,Q,True,(60,210,255),h//40,16);l=cv2.GaussianBlur(l,(0,0),h/50);g=cv2.add((g*.75).astype(np.uint8),l);cv2.polylines(g,Q,True,(150,235,255),max(2,h//160),16);g=cv2.resize(g,(225,168),interpolation=3);cv2.putText(g,f"{r[0]['s'][0]:.2f} {r[0]['s'][1]:.2f} {min(r[0]['hit']):.1f}",(3,12),0,.4,(80,255,80),1);I.append(g)
I+=[I[0]*0]*(-len(I)%8);cv2.imwrite('zo.jpg',np.vstack([np.hstack(I[a:a+8]) for a in range(0,len(I),8)]))

"""The few cut-outs that leaked into plain sky or grass: cut again by colour, inside the box."""
import pickle,cv2,numpy as np
from track import path
D=pickle.load(open('tout.pkl','rb'));L=pickle.load(open('things_pick.pkl','rb'));I=[]
for q in(0,1,3,68,85,103,104,105,106,107,109,138,139,140,158,163,177,54):
    i,t,o=k=L[q];c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));_,g=c.read();h,w=g.shape[:2];_,_,cx,cy,bw,bh=o
    x0,x1,y0,y1=[int(v) for v in(max(1,(cx-bw*.52)*w),min(w-2,(cx+bw*.52)*w),max(1,(cy-bh*.52)*h),min(h-2,(cy+bh*.52)*h))]
    m=np.zeros((h,w),np.uint8);cv2.setRNGSeed(1);cv2.grabCut(g,m,(x0,y0,x1-x0,y1-y0),np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_RECT);U=((m==1)|(m==3)).astype(np.uint8);U=cv2.morphologyEx(U,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8));U=(cv2.GaussianBlur(U.astype(np.float32),(0,0),h*.005)>.5).astype(np.uint8)
    c,_=cv2.findContours(U,0,1);c=sorted(c,key=lambda x:-cv2.contourArea(x));c=[x for x in c[:2] if cv2.contourArea(x)>.2*cv2.contourArea(c[0])];C=[[[round(float(x)/h,3),round(float(y)/h,3)] for x,y in cv2.approxPolyDP(x,h*.0035,True)[:,0]] for x in c];D['g',q]=C
    Z=[np.int32(np.array(z)*h) for z in C];l=np.zeros_like(g);cv2.polylines(l,Z,True,(60,210,255),h//40,16);p=cv2.add((g*.8).astype(np.uint8),cv2.GaussianBlur(l,(0,0),h/50));cv2.polylines(p,Z,True,(150,235,255),2,16);p=cv2.resize(p,(260,195));cv2.putText(p,str(q),(3,16),0,.55,(80,255,80),2);I.append(p)
cv2.imwrite('zg.jpg',np.vstack([np.hstack(I[a:a+6]) for a in range(0,18,6)]));pickle.dump({k:v for k,v in D.items() if k[0]=='g'},open('tgrab.pkl','wb'))

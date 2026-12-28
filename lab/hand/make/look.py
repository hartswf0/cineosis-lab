import pickle,cv2,numpy as np,sys
from track import path
from concurrent.futures import ThreadPoolExecutor
K=pickle.load(open('cand.pkl','rb'));a,b=map(int,sys.argv[1:3])
def tile(n):
    q,i,s,L,u,v,cnt,fr,ar,cu,ext=K[n];c=cv2.VideoCapture(path(i));f=c.get(5);o=[]
    for z in(.0,.5,1.):
        c.set(1,int((s+z*L)/12*f));ok,g=c.read();h=120;w=160;g=cv2.resize(g,(int(h*ar),h)) if ok else np.zeros((h,w,3),np.uint8);p=(u*h).astype(np.int32);cv2.polylines(g,[p],0,(0,220,255),1,16);k=p[int(round(z*15))];cv2.circle(g,tuple(map(int,k)),4,(0,0,255),-1,16)
        x=max(0,min(g.shape[1]-w,int(u[:,0].mean()*h-w/2)));g=g[:,x:x+w];o.append(cv2.copyMakeBorder(g,0,0,0,w-g.shape[1],0))
    r=np.hstack(o);cv2.putText(r,f'{n}{"" if fr<.55 else " cam"} {L/12:.1f}s',(3,12),0,.42,(0,0,0),3,16);cv2.putText(r,f'{n}{"" if fr<.55 else " cam"} {L/12:.1f}s',(3,12),0,.42,(255,255,255),1,16);return r
with ThreadPoolExecutor(4) as e:R=list(e.map(tile,range(a,b)))
while len(R)%4:R.append(np.zeros_like(R[0]))
cv2.imwrite(f'look{a}.jpg',np.vstack([np.hstack(R[k:k+4]) for k in range(0,len(R),4)]),[1,85])

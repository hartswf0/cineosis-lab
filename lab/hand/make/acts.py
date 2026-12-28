import cv2,json,numpy as np,sys
J={s['id']:s for s in json.load(open('site/shots.json'))};R=[]
for n in map(int,sys.argv[2:]):
    if n not in J:print('no',n);continue
    s=J[n];c=cv2.VideoCapture(f'clips/{n}.mp4');N=int(c.get(7));o=[]
    for z in(0,.33,.66,.97):
        c.set(1,int(z*(N-1)));ok,g=c.read();h=200;w=230;g=cv2.resize(g,(int(h*s['ar']),h));p=(np.array(s['path'])*h).astype(np.int32);cv2.polylines(g,[p],0,(0,220,255),1,16);cv2.circle(g,tuple(map(int,p[int(z*15)])),5,(0,0,255),-1);x=max(0,min(g.shape[1]-w,int(p[:,0].mean()-w/2)));g=g[:,x:x+w];o.append(cv2.copyMakeBorder(g,0,0,0,w-g.shape[1],0))
    r=np.hstack(o);cv2.putText(r,f"{n} {s['title'][:44]} {s['year']} {s['dur']}s".encode('ascii','ignore').decode(),(4,14),0,.45,(0,0,0),3);cv2.putText(r,f"{n} {s['title'][:44]} {s['year']} {s['dur']}s".encode('ascii','ignore').decode(),(4,14),0,.45,(255,255,255),1);R.append(r)
if len(R)%2:R.append(R[0]*0)
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(R[k:k+2]) for k in range(0,len(R),2)]),[1,84])

import json,pickle,cv2,numpy as np,sys
R=json.load(open('res.json'));F=[f for v in pickle.load(open('e.pkl','rb')).values() for f in v];ks=sys.argv[2].split(',');n=int(sys.argv[3]);rows=[]
for k in ks:
    u=np.array(R[k]['u']);row=[]
    for r in R[k]['r'][:n]:
        g=cv2.imdecode(np.frombuffer(F[r['i']][3],np.uint8),1);h=180;p=((u*r['k']+[r['x'],r['y']]+1/120)*h).astype(np.int32);cv2.polylines(g,[p],0,(0,0,0),4,16);cv2.polylines(g,[p],0,(40,210,255),2,16);w=240;g=g[:,:w] if g.shape[1]>w and p[:,0].max()<w else cv2.resize(g,(w,180));g=cv2.copyMakeBorder(g,0,0,0,w-g.shape[1],0);cv2.putText(g,f"{r['s']:.2f}",(4,14),0,.45,(80,255,80),1);row.append(g)
    while len(row)<n:row.append(np.zeros((180,240,3),np.uint8))
    rows+=[np.hstack(row[i:i+8]) for i in range(0,n,8)]
cv2.imwrite(sys.argv[1],np.vstack(rows),[1,82])

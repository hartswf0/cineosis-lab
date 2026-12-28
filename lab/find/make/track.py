"""Every shot -> the real lines things travel along. LK point tracks, checked forwards and backwards, grouped by shape."""
import cv2,numpy as np,os,sys,pickle,time
from concurrent.futures import ProcessPoolExecutor
SP='/tmp/claude-0/s/267548595198/scratchpad/';LAB='/home/user/cineosis-lab/lab/clips/';FPS=12;HT=240
def path(i):
    for d in (LAB,SP+'media/',SP+'more/v/'):
        if os.path.exists(d+i+'.mp4'):return d+i+'.mp4'
P=dict(winSize=(17,17),maxLevel=3,criteria=(3,20,.03))
def run(i):
    cv2.setNumThreads(1);c=cv2.VideoCapture(path(i));f=c.get(5) or 25;G=[];n=0;t=0
    while n/f<16:
        if not c.grab():break
        if n/f>=t-1e-6:
            ok,g=c.retrieve();h,w=g.shape[:2]
            if not ok:break
            G.append(cv2.cvtColor(cv2.resize(g,(int(round(w*HT/h)),HT),interpolation=3),6));t+=1/FPS
        n+=1
    if len(G)<14:return i,None
    W=G[0].shape[1];T=len(G);d=np.array([0]+[cv2.absdiff(a,b).mean() for a,b in zip(G,G[1:])]);cut=d>max(24,7*np.median(d));R=[]
    for s in range(0,T-13,6):
        m=np.zeros_like(G[0]);m[10:-10,10:-10]=255;p=cv2.goodFeaturesToTrack(G[s],140,.02,9,mask=m)
        if p is None:continue
        Q=[p[:,0]];al=np.ones(len(p),bool);life=[al.copy()]
        for k in range(s+1,min(T,s+43)):
            if cut[k]:break
            q,st,_=cv2.calcOpticalFlowPyrLK(G[k-1],G[k],p,None,**P);b,s2,_=cv2.calcOpticalFlowPyrLK(G[k],G[k-1],q,None,**P)
            al=al&(st[:,0]>0)&(s2[:,0]>0)&(np.linalg.norm((b-p)[:,0],axis=1)<.8)&(q[:,0,0]>3)&(q[:,0,0]<W-4)&(q[:,0,1]>3)&(q[:,0,1]<HT-4);p=q;Q.append(q[:,0]);life.append(al.copy())
        Q=np.array(Q)/HT
        for L in(14,20,28,42):
            if len(Q)<=L:continue
            z=life[L];X=Q[:L+1,z]
            if X.shape[1]<4:continue
            u=np.stack([X[np.minimum(L,np.round(np.linspace(0,L,16)).astype(int)),j] for j in range(X.shape[1])]);v=u-u.mean(1,keepdims=True);ext=np.ptp(u,axis=1).max(1);good=ext>.17
            tot=len(u);left=np.where(good)[0]
            for _ in range(3):
                if len(left)<3:break
                D=np.linalg.norm(v[left][:,None]-v[left][None],axis=3).mean(2);near=D<.13*np.minimum(ext[left][:,None],ext[left][None])+.012;k=near.sum(1).argmax();mem=left[near[k]]
                if len(mem)<3:break
                xs=u[mem].mean(1);spread=np.linalg.norm(xs-xs.mean(0),axis=1).mean()
                me=mem[np.linalg.norm(v[mem]-v[mem].mean(0),axis=2).mean(1).argmin()]
                R.append((s,L,u[me].astype(np.float32),v[mem].mean(0).astype(np.float32),len(mem),len(mem)/tot,float(spread),W/HT))
                left=np.setdiff1d(left,mem)
    return i,R
if __name__=='__main__':
    import json;ids=[c['id'] for c in json.load(open(SP+'more/picked.json')) if path(c['id'])];done=pickle.load(open('t.pkl','rb')) if os.path.exists('t.pkl') else {};todo=[i for i in ids if i not in done];t0=time.time()
    with ProcessPoolExecutor(4) as ex:
        for a in range(0,len(todo),48):
            done.update(ex.map(run,todo[a:a+48],chunksize=2));pickle.dump(done,open('t.pkl','wb'));print(len(done),len(ids),round(time.time()-t0),sum(len(r or[]) for r in done.values()),flush=True)

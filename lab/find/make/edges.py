"""Every shot -> a few still frames -> where the clear edges run, and which way. 4-px cells on a 240-line picture, 8 directions a cell."""
import cv2,numpy as np,json,re,pickle,time,sys
from concurrent.futures import ProcessPoolExecutor
from track import path
def box(g):
    r=g.max(1)>26;c=g.max(0)>26;a=np.where(r)[0];b=np.where(c)[0]
    return (a[0],a[-1]+1,b[0],b[-1]+1) if len(a)>40 and len(b)>40 else None
def cells(g):
    h,w=g.shape;b=cv2.bilateralFilter(g,7,38,5);gx=cv2.Sobel(b,3,1,0);gy=cv2.Sobel(b,3,0,1);m=np.hypot(gx,gy);hi=max(70,np.percentile(m,93));e=cv2.Canny(b,.45*hi,hi)>0
    e[:5]=0;e[-5:]=0;e[:,:5]=0;e[:,-5:]=0
    n,l,st,_=cv2.connectedComponentsWithStats(e.astype(np.uint8),connectivity=8);keep=(st[:,4]>=26);keep[0]=False;e&=keep[l]
    a=(np.degrees(np.arctan2(gy,gx))+90)%180;o=(np.floor((a+11.25)/22.5).astype(int))%8
    y,x=np.where(e);M=np.zeros((h//4+1,w//4+1,8),np.uint8);np.add.at(M,(y//4,x//4,o[y,x]),1);return np.packbits(M>=2,axis=2,bitorder='little')[:,:,0]
def run(i):
    cv2.setNumThreads(1);c=cv2.VideoCapture(path(i));f=c.get(5) or 25;n=int(c.get(7));L=min(n/f,14);out=[];last=None
    for t in np.arange(.4,max(.5,L-.3),1.3):
        c.set(1,int(t*f));ok,g=c.read()
        if not ok:break
        h,w=g.shape[:2];W=int(round(w*240/h));s=cv2.resize(g,(W,240),interpolation=3);q=cv2.cvtColor(s,6);B=box(q)
        if B is None or q.std()<14:continue
        z=cv2.resize(q,(32,24)).astype(float)
        if last is not None and any(np.abs(z-k).mean()<13 for k in last):continue
        last=(last or[])+[z];M=np.zeros((60,W//4+1),np.uint8);a,b,x,y=B;a4,x4=-(-a//4),-(-x//4);m=cells(q[a4*4:b,x4*4:y]);m=m[:60-a4,:M.shape[1]-x4];M[a4:a4+m.shape[0],x4:x4+m.shape[1]]=m
        out.append((round(float(t),2),W/240,M,cv2.imencode('.jpg',cv2.resize(s,(int(round(W*.75)),180),interpolation=3),[1,62])[1].tobytes()))
        if len(out)==4:break
    return i,out
if __name__=='__main__':
    t0=time.time();ids=json.load(open('../hand/ids.json'))
    with ProcessPoolExecutor(4) as ex:R=dict(ex.map(run,ids,chunksize=6))
    pickle.dump(R,open('e.pkl','wb'));F=[f for v in R.values() for f in v];print(len(R),'shots',len(F),'frames',round(time.time()-t0),'s; stills MB',sum(len(f[3]) for f in F)/1e6,'cells lit',np.mean([(f[2]>0).mean() for f in F]))
    import struct;b=open('raw.bin','wb');J=[]
    for i,v in R.items():
        for t,ar,M,_ in v:J.append([i,t,round(ar,4),M.shape[1]]);b.write(M.tobytes())
    json.dump(J,open('raw.json','w'))

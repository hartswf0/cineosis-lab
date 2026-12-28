"""Outline of each thing that faces somewhere: SlimSAM from points inside its box; keep the cut-out that fills the box best."""
import cv2,numpy as np,pickle,os,time,sys;import outline as OU
from concurrent.futures import ProcessPoolExecutor
from track import path
def cut(g,B):
    h,w=g.shape[:2];k=1024/max(h,w);r=cv2.resize(g,(round(w*k),round(h*k)))[:,:,::-1].astype(np.float32);r=(r-[123.675,116.28,103.53])/[58.395,57.12,57.375];H,W=r.shape[:2]
    I=np.zeros((1024,1024,3),np.float32);I[:H,:W]=r;e,pe=OU.E.run(None,{'pixel_values':I.transpose(2,0,1)[None]});out=[]
    for _,_,cx,cy,bw,bh in B:
        x0,x1,y0,y1=(cx-bw/2)*W,(cx+bw/2)*W,(cy-bh/2)*H,(cy+bh/2)*H;best=None
        for pts in([(0,0)],[(0,0),(-.22,.08),(.22,.08)],[(0,0),(-.25,0),(.25,0),(0,-.25),(0,.25)],[(0,.15),(-.3,.15),(.3,.15),(0,-.15)]):
            for neg in(0,1):
                P=[((cx+a*bw)*W,(cy+b*bh)*H) for a,b in pts];N=[(x,y) for x,y in((x0-.06*bw*W,cy*H),(x1+.06*bw*W,cy*H),(cx*W,y0-.08*bh*H),(cx*W,y1+.08*bh*H)) if 0<x<W and 0<y<H] if neg else []
                s,m=OU.D.run(None,{'input_points':np.array(P+N,np.float32)[None,None],'input_labels':np.array([1]*len(P)+[0]*len(N),np.int64)[None,None],'image_embeddings':e,'image_positional_embeddings':pe})
                for q in range(3):
                    M=cv2.resize(m[0,0,q],(1024,1024))[:H,:W]>0;ys,xs=np.where(M)
                    if len(xs)<50:continue
                    a0,a1,b0,b1=*np.percentile(xs,[1,99]),*np.percentile(ys,[1,99]);iw=max(0,min(a1,x1)-max(a0,x0))*max(0,min(b1,y1)-max(b0,y0));iou=iw/((a1-a0)*(b1-b0)+(x1-x0)*(y1-y0)-iw+1);v=iou+.25*float(s[0,0,q])
                    if best is None or v>best[0]:best=(v,iou,M)
        if best is None:out.append(None);continue
        U=best[2].astype(np.uint8);U=cv2.morphologyEx(U,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8));U=cv2.morphologyEx(U,cv2.MORPH_OPEN,np.ones((7,7),np.uint8));U=(cv2.GaussianBlur(U.astype(np.float32),(0,0),h*k*.005)>.5).astype(np.uint8);c,_=cv2.findContours(U,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);c=sorted(c,key=lambda x:-cv2.contourArea(x));c=[x for x in c[:3] if cv2.contourArea(x)>.12*cv2.contourArea(c[0])]
        out.append(([[[round(float(x)/(h*k),3),round(float(y)/(h*k),3)] for x,y in cv2.approxPolyDP(x,h*k*.0035,True)[:,0]] for x in c],float(best[1])))
    return out
def run(a):
    i,t,B=a;c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));_,g=c.read();return [((i,t,b),o) for b,o in zip(B,cut(g,B))]
if __name__=='__main__':
    D=pickle.load(open('things_pick.pkl','rb'));F='tout.pkl';R=pickle.load(open(F,'rb')) if os.path.exists(F) else {};G={}
    for i,t,b in D:
        if (i,t,b) not in R:G.setdefault((i,t),[]).append(b)
    T=[(i,t,b) for (i,t),b in G.items()];t0=time.time();print(len(T),flush=True)
    with ProcessPoolExecutor(2,initializer=OU.init) as ex:
        for a in range(0,len(T),24):
            for r in ex.map(run,T[a:a+24]):R.update(r)
            pickle.dump(R,open(F,'wb'));print(len(R),round(time.time()-t0),flush=True)

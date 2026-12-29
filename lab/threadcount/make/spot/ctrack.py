"""follow a circle through a clip -> ad/c/N.npy rows x,y,r in source px"""
import json,numpy as np,cv2,os,sys
from scipy.ndimage import gaussian_filter1d
from concurrent.futures import ProcessPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';os.makedirs(S+'ad/c',exist_ok=True);D={r[1]:r for r in json.load(open(S+'ad/circ.json'))};cv2.setNumThreads(1)
def go(n):
    c=cv2.VideoCapture(S+f'ad/src/{n}.mp4');fps=c.get(5);G=[]
    while True:
        ok,g=c.read()
        if not ok:break
        G.append(g)
    H,W=G[0].shape[:2];k=240/H;_,_,t,x,y,r=D[n];x,y,r=x*240,y*240,r*240;i0=min(int(t*fps),len(G)-1);a=np.linspace(0,2*np.pi,120,False);ca,sa=np.cos(a),np.sin(a);out=np.zeros((len(G),4))
    def fit(g,p,span):
        q=cv2.GaussianBlur(cv2.cvtColor(cv2.resize(g,None,fx=k,fy=k,interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY),(0,0),1.2);gx,gy=cv2.Sobel(q,cv2.CV_32F,1,0),cv2.Sobel(q,cv2.CV_32F,0,1);m=np.sqrt(np.hypot(gx,gy))
        X,Y,R=np.meshgrid(p[0]+span,p[1]+span,p[2]*(1+np.array(span)*.006),indexing='ij');xx=(X[...,None]+R[...,None]*ca);yy=(Y[...,None]+R[...,None]*sa);h,w=q.shape;ins=(xx>1)&(xx<w-2)&(yy>1)&(yy<h-2);xi,yi=np.clip(xx,0,w-1).astype(int),np.clip(yy,0,h-1).astype(int);s=(np.abs(gx[yi,xi]*ca+gy[yi,xi]*sa)/(m[yi,xi]**2+1)*m[yi,xi]*ins).sum(-1)/np.maximum(ins.sum(-1),40)
        s-=.02*(np.abs(X-p[0])+np.abs(Y-p[1]));j=np.unravel_index(s.argmax(),s.shape);return X[j],Y[j],R[j],s.max()
    for d in(1,-1):
        p=(x,y,r,0)
        for i in range(i0,len(G) if d>0 else -1,d):p=fit(G[i],p,np.arange(-5,6,1.));out[i]=p
    o=gaussian_filter1d(out,2,axis=0);o[:,:3]/=k;np.save(S+f'ad/c/{n}.npy',o);T=[]
    for i in(0,len(G)//3,2*len(G)//3,len(G)-1):
        g=G[i].copy();cv2.circle(g,(int(o[i,0]),int(o[i,1])),int(o[i,2]),(0,220,255),max(1,H//200));T.append(cv2.resize(g,(260,195)))
    t=np.hstack(T);cv2.putText(t,f'{n} {W}x{H} {len(G)/fps:.1f}s',(4,190),0,.5,(0,255,0),1);return t
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:T=list(e.map(go,map(int,sys.argv[1:])))
    if len(T)%2:T.append(T[0]*0)
    cv2.imwrite(S+'ad/ctrack.jpg',np.vstack([np.hstack(T[i:i+2]) for i in range(0,len(T),2)]))

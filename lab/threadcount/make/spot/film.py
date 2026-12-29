import numpy as np,cv2,json,os,sys,functools
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter1d as gf
S='/tmp/claude-0/s/267548595198/scratchpad/';W,H,FPS=1920,1080,30;cv2.setNumThreads(1);YEL=(0,212,255)
IN=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];FF=1130.
sm=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1));lerp=lambda a,b,t:a+(b-a)*t
fill=lambda q:np.array([np.interp(np.arange(len(q)),np.flatnonzero(np.isfinite(c)),c[np.isfinite(c)]) for c in q.reshape(len(q),-1).T]).T.reshape(q.shape)
@functools.lru_cache(4)
def info(n):
    c=cv2.VideoCapture(S+f'ad/src/{n}.mp4');return c.get(5) or 25,int(c.get(7)),int(c.get(3)),int(c.get(4))
_c={}
def clip(n):
    if n not in _c:
        if len(_c)>14:_c.pop(next(iter(_c)))
        c=cv2.VideoCapture(S+f'ad/src/{n}.mp4');G=[]
        while len(G)<300:
            ok,g=c.read()
            if not ok:break
            G.append(g)
        _c[n]=(c.get(5) or 25,G)
    return _c[n]
@functools.lru_cache(200)
def lm(n):return fill(np.load(S+f'ad/lm/{n}.npy'))
@functools.lru_cache(200)
def lms(n):return gf(lm(n),1.2,axis=0)
class Shot:
    """n clip, t0 its time at arrival, kind of hole, at = source point in the middle on arrival (0..1), sc = zoom on arrival over 'cover'"""
    def __init__(s,n,A,t0,kind='circ',at=(.5,.5),sc=1.,cut=1.,spin=0,rate=1.,wipe='iris',tail=180,arrive=None,lift=1.,stop=.8):
        s.__dict__.update(locals());fps,G=clip(n);s.fps=fps;s.h,s.w=G[0].shape[:2];s.S=max(W/s.w,H/s.h)*sc;s.a=np.array([at[0]*s.w,at[1]*s.h])
        if kind=='circ':c=np.load(S+f'ad/c/{n}.npy')
        if arrive:s.S,s.a=arrive
    def i(s,b):
        if s.kind=='mouth':b=min(b,s.A+s.stop)   # the mouth stays open while we go through it
        return int(np.clip((s.t0+(b-s.A)*.5*s.rate)*s.fps,0,len(clip(s.n)[1])-1))
    def frame(s,b):
        g=clip(s.n)[1][s.i(b)];return cv2.convertScaleAbs(g,alpha=s.lift) if s.lift!=1 else g
    def hole(s,b):
        """polygon in source px, its centre, its radius (the largest circle that fits)"""
        i=s.i(b)
        if s.kind=='circ':
            c=np.load(S+f'ad/c/{s.n}.npy');x,y,r=c[min(i,len(c)-1),:3];r*=s.cut
        elif s.kind=='fix':x,y,r=s.cut
        elif s.kind=='eye':
            q=lms(s.n)[i];x,y=q[473];r=np.linalg.norm(q[474:478]-q[473],axis=1).mean()*s.cut
        else:
            p=lms(s.n)[i][IN].astype(float);w_=np.ptp(p[:,0]);h_=max(np.ptp(p[:,1]),1e-3);y_=p[:,1].mean();p[:,1]=y_+(p[:,1]-y_)*max(1,.52*w_/h_);m=cv2.moments(p.astype(np.float32));A=max(m['m00'],1e-3)
            c=p.mean(0) if abs(m['m00'])<1 else np.array([m['m10']/m['m00'],m['m01']/m['m00']]);d=np.linalg.norm(p-c,axis=1);return p,c,max(1.5,float(np.sort(d)[2:5].mean()))
        a=np.linspace(-np.pi/2,1.5*np.pi,121)[:-1];return np.stack([x+r*np.cos(a),y+r*np.sin(a)],1),np.array([x,y]),r
def warp(g,M,border=cv2.BORDER_REFLECT_101):
    big=np.hypot(M[0,0],M[0,1]);return cv2.warpAffine(g,M,(W,H),flags=cv2.INTER_CUBIC if big>.6 else cv2.INTER_AREA,borderMode=border)
def mat(scale,rot,src,dst):
    c,s_=scale*np.cos(rot),scale*np.sin(rot);R=np.array([[c,-s_],[s_,c]]);return np.hstack([R,(np.array(dst)-R@src)[:,None]])
ap=lambda M,p:p@M[:,:2].T+M[:,2]
def stroke(img,P,w,col=YEL,shadow=True,closed=False):
    if len(P)<2:return img
    q=np.round(P*16).astype(np.int32)[:,None]
    w=max(1,int(round(w)))
    if shadow:
        x0,y0=np.maximum(P.min(0)-w*4,0).astype(int);x1,y1=np.minimum(P.max(0)+w*4,(W,H)).astype(int)
        if x1-x0>4 and y1-y0>4:
            m=np.zeros((y1-y0,x1-x0),np.uint8);cv2.polylines(m,[np.round((P-[x0,y0-w*.5])*16).astype(np.int32)[:,None]],closed,150,min(w+4,255),cv2.LINE_AA,4);m=cv2.GaussianBlur(m,(0,0),w*.8);r=img[y0:y1,x0:x1];r[:]=(r*(1-m[...,None]/255.*.75)).astype(np.uint8)
    cv2.polylines(img,[q],closed,col,min(w,255),cv2.LINE_AA,4);return img
def part(P,f):
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];L=d[-1]*np.clip(f,0,1);k=np.searchsorted(d,L);k=min(max(k,1),len(P)-1);t=(L-d[k-1])/max(d[k]-d[k-1],1e-6);return np.vstack([P[:k],P[k-1]+(P[k]-P[k-1])*t])
def zoomp(u):return .10*(1-(1-u)**5)+.06*u+.84*u**3.3
def smooth(P):
    if len(P)<60:
        for _ in range(3):Q=np.roll(P,-1,0);P=np.stack([.75*P+.25*Q,.25*P+.75*Q],1).reshape(-1,2)
    return P
class Fall:
    def __init__(s,L,end):s.L=L;s.end=end   # end: arrival beat after the last shot
    def T(s,k,b):
        q=s.L[k];nx=s.L[k+1].A if k+1<len(s.L) else s.end
        if b<q.A and k:
            M,P,C,R,_=s.geo(k-1,b);g=R/FF;return mat(q.S*g*(1+.62*(1-min(1,g))**.5*(not q.arrive)),np.radians(q.spin)*(1-min(1,g)**.7),q.a,C)
        u=np.clip((b-q.A)/(nx-q.A),0,1);_,c,r=q.hole(b);Z=np.log(max(1.02,FF/(r*q.S)));z=Z*zoomp(u);f=sm(u/.72);return mat(q.S*np.exp(z),np.radians(-q.spin*.35)*u**2,lerp(q.a,c,f),(W/2,H/2))
    def geo(s,k,b):
        M=s.T(k,b);p,c,r=s.L[k].hole(b);return M,ap(M,p),ap(M,c[None])[0],r*np.hypot(M[0,0],M[0,1]),None
    def at(s,b,line_=True):
        k=max(i for i,q in enumerate(s.L) if q.A<=b+1e-9);q=s.L[k];last=k+1>=len(s.L);nx=s.end if last else s.L[k+1].A;u=(b-q.A)/(nx-q.A);M,P,C,R,_=s.geo(k,b);img=warp(q.frame(b),M)
        if last:return img
        o=sm((u-.5)/.34)
        if o>0:
            n=s.L[k+1];inn=warp(*padded(lit(n.n,n.i(b)),s.T(k+1,b))) if n.arrive else warp(n.frame(b),s.T(k+1,b));m=np.zeros((H,W),np.uint8)
            if q.wipe=='clock':
                a=np.linspace(-np.pi/2,-np.pi/2+2*np.pi*o,90);w=np.vstack([C[None],C+R*1.0*np.stack([np.cos(a),np.sin(a)],1)]);cv2.fillPoly(m,[np.round(np.clip(w,-3e4,3e4)*16).astype(np.int32)],255,cv2.LINE_AA,4);Q=None
            else:Q=C+(P-C)*o;Q=C+(smooth(P)-C)*o;cv2.fillPoly(m,[np.round(np.clip(Q,-3e4,3e4)*16).astype(np.int32)],255,cv2.LINE_AA,4)
            RR=R*o if Q is not None else R
            if RR<1400:   # depth: the rim throws a shadow on what lies behind
                y,x=np.ogrid[:H,:W];d=np.sqrt((x-C[0])**2+(y-C[1])**2)/max(RR,1);sh=(1-.55*np.clip((d-.6)/.4,0,1)**2)[...,None];inn=(inn*sh).astype(np.uint8)
            a=m[...,None].astype(np.float32)/255;img=(img*(1-a)+inn*a).astype(np.uint8)
        # the line: flung in from the edge, once round
        if not line_:return img
        return s.line(img,b)
    def line(s,img,b):
        k=max(i for i,q in enumerate(s.L) if q.A<=b+1e-9);q=s.L[k]
        if k+1>=len(s.L):return img
        u=(b-q.A)/(s.L[k+1].A-q.A);M,P,C,R,_=s.geo(k,b)
        d=sm((u-.03)/.5);an=np.radians(q.tail);e=C+np.array([np.cos(an),np.sin(an)])*1500;P=smooth(P);j=int(np.argmin(np.linalg.norm(P-(C+np.array([np.cos(an+1.2),np.sin(an+1.2)])*R),axis=1)));ring=np.roll(P,-j,0);ring=np.vstack([ring,ring[:4]]);tn=ring[0]-ring[2];tn=tn/(np.linalg.norm(tn)+1e-6);t=np.linspace(0,1,40)[:,None];c1=ring[0]+tn*min(500,R*2.2+120);w_=(1-t)**2*e+2*t*(1-t)*c1+t*t*ring[0]
        line=part(np.vstack([w_,ring[1:]]),d) if d>0 else np.zeros((0,2))
        if len(line)>1 and R<2600:img=stroke(img,line,lerp(9,34,sm((np.log(max(R,1))-5.5)/1.8)))
        return img
    def speed(s,b):
        k=max(i for i,q in enumerate(s.L) if q.A<=b+1e-9);return abs(np.log(s.geo(k,b+.02)[3]/s.geo(k,b-.02)[3])/.04) if s.L[k].A<b-.02 else 0
# ---- faces pinned by the eyes
@functools.lru_cache(400)
def pinned(n,i,fh,ex,ey):
    q=lms(n)[i];a,b=q[468],q[473]
    if a[0]>b[0]:a,b=b,a
    e=(a+b)/2;d=b-a;an=np.arctan2(d[1],d[0]);k=fh/np.linalg.norm(q[152]-e);M=mat(k,-an,e,(ex,ey));return M,ap(M,np.array([a,b]))
@functools.lru_cache(300)
def gain(n,i):
    g=clip(n)[1][i];q=lms(n)[i];x0,y0=np.maximum(q.min(0),0).astype(int);x1,y1=q.max(0).astype(int)+1;f=g[y0:y1,x0:x1];return float(np.clip(118/max(f.mean(),1),.62,2.3)) if f.size else 1.
def lit(n,i):return cv2.convertScaleAbs(clip(n)[1][i],alpha=gain(n,i))
def place(img,g,M,shadow=True):
    h,w=g.shape[:2];q=ap(M,np.array([[2,2],[w-3,2],[w-3,h-3],[2,h-3]],float));m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.round(np.clip(q,-3e4,3e4)*16).astype(np.int32)],255,cv2.LINE_AA,4);t=warp(g,M)
    if shadow:
        s=cv2.resize(cv2.GaussianBlur(cv2.resize(m,(W//4,H//4)),(0,0),7),(W,H));img=(img*(1-.45*s[...,None]/255.)).astype(np.uint8)
    a=m[...,None].astype(np.float32)/255;return (img*(1-a)+t*a).astype(np.uint8)

def padded(g,M,p=.9):
    """the same frame, with a soft blur of itself around it"""
    h,w=g.shape[:2];q=int(max(h,w)*p);o=cv2.copyMakeBorder(g,q,q,q,q,cv2.BORDER_REFLECT_101);s=cv2.resize(o,None,fx=.12,fy=.12,interpolation=cv2.INTER_AREA);o2=(cv2.resize(cv2.GaussianBlur(s,(0,0),5),(o.shape[1],o.shape[0]))*.55).astype(np.uint8);o2[q:q+h,q:q+w]=g;N=M.copy();N[:,2]-=M[:,:2]@np.array([q,q],float);return o2,N

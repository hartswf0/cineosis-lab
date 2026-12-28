"""Every pair in pairs.json -> one outline round the two bodies. SlimSAM, told where each person's joints are and where the neighbours' are not."""
import cv2,numpy as np,json,sys,os,time,pickle
import onnxruntime as ort
from concurrent.futures import ProcessPoolExecutor
from track import path
X='/tmp/claude-0/s/267548595198/scratchpad/ext/slimsam/'
def init():
    global E,D;cv2.setNumThreads(1);o=ort.SessionOptions();o.intra_op_num_threads=2;o.enable_cpu_mem_arena=False;E=ort.InferenceSession(X+'enc.onnx',o,providers=['CPUExecutionProvider']);D=ort.InferenceSession(X+'dec.onnx',o,providers=['CPUExecutionProvider'])
MID=[(5,6),(11,12),(5,11),(6,12),(5,7),(7,9),(6,8),(8,10),(11,13),(12,14),(13,15),(14,16)]
def spots(k,far=True):  # joints, points between them, and the head
    J=lambda i:np.array(k[i][:2]) if k[i] else None;P=[np.array(k[17][:2]),np.array([k[17][0],k[17][1]-.45*k[17][2]])]
    n=[J(i) for i in(5,6) if J(i) is not None]
    if n:P.append((np.mean(n,0)*.75+P[0]*.25))
    for a,b in MID if far else MID[:4]:
        if J(a) is not None and J(b) is not None:P.append((J(a)+J(b))/2)
    if all(J(i) is not None for i in(5,6,11,12)):P.append(np.mean([J(i) for i in(5,6,11,12)],0))
    return P
def ray(q,P):return len(P)
def cut(g,pairs):
    h,w=g.shape[:2];k=1024/max(h,w);r=cv2.resize(g,(round(w*k),round(h*k)))[:,:,::-1].astype(np.float32);r=(r-[123.675,116.28,103.53])/[58.395,57.12,57.375]
    I=np.zeros((1024,1024,3),np.float32);I[:r.shape[0],:r.shape[1]]=r;e,pe=E.run(None,{'pixel_values':I.transpose(2,0,1)[None]});out=[]
    ar=w/h
    def one(me,ot,both=False):
        S=me[17][2]/.36;xs=[q[0] for q in spots(me)]+([q[0] for q in spots(ot)] if both else [])
        p=[q for q in spots(me) if 0<=q[0]<ar and 0<=q[1]<1];n=[q for q in spots(ot,False)[:3] if 0<=q[0]<ar and 0<=q[1]<1 and min(np.linalg.norm(q-z) for z in p)>.25*me[17][2]] if p and not both else []
        if both:p+=[q for q in spots(ot) if 0<=q[0]<ar and 0<=q[1]<1]
        if not p:return None
        pt=np.array(p+n,np.float32)*h*k;lb=np.array([1]*len(p)+[0]*len(n),np.int64);s,m=D.run(None,{'input_points':pt[None,None],'input_labels':lb[None,None],'image_embeddings':e,'image_positional_embeddings':pe});s,m=s[0,0],m[0,0];best=None
        for q in range(3):
            M=cv2.resize(m[q],(1024,1024))[:r.shape[0],:r.shape[1]]>0;hit=np.mean([M[min(M.shape[0]-1,int(y)),min(M.shape[1]-1,int(x))] for x,y in pt[:len(p)]]);v=s[q]+hit-.8*max(0,M.mean()-.75);c0,c1=int((min(xs)-.55*S)*h*k),int((max(xs)+.55*S)*h*k);v-=3*float(M[:,:max(0,c0)].sum()+M[:,max(0,c1):].sum())/max(1,M.sum())
            if best is None or v>best[0]:best=(v,M,hit,float(s[q]))
        return best
    for a,b in pairs:
        A,B=one(a,b),one(b,a)
        if A is None or B is None:out.append(None);continue
        U=A[1]|B[1];C=one(a,b,True)
        if C and C[2]>.93 and U.sum()*.9<C[1].sum()<1.7*U.sum() and C[0]>1.6:U=U|C[1]
        U=U.astype(np.uint8);z=max(3,int(1024*k and h*k*.012))|1;U=cv2.morphologyEx(U,cv2.MORPH_CLOSE,np.ones((z*2+1,z*2+1),np.uint8));U=cv2.morphologyEx(U,cv2.MORPH_OPEN,np.ones((z,z),np.uint8));U=(cv2.GaussianBlur(U.astype(np.float32),(0,0),h*k*.006)>.5).astype(np.uint8)
        c,_=cv2.findContours(U,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);c=sorted([x for x in c if cv2.contourArea(x)>.004*h*h*k*k],key=lambda x:-cv2.contourArea(x))[:3]
        out.append(dict(L=[[[round(float(x)/(h*k),3),round(float(y)/(h*k),3)] for x,y in cv2.approxPolyDP(x,h*k*.0035,True)[:,0]] for x in c],s=[A[3],B[3]],hit=[float(A[2]),float(B[2])],area=float(U.mean())))
    return out
def run(a):
    i,t,P=a;c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));k,g=c.read();return (i,t),cut(g,P) if k else [None]*len(P)
def jobs():
    O=[x[0] for x in json.load(open('order.json'))];G={}
    for f in json.load(open('pairs_first.json')):G.setdefault((O[f[0]],f[2]),[]).append((f[7],f[5]+f[6]))
    # the two best stills of a shot, and in each the two best pairs
    n={};out=[]
    for (i,t),v in sorted(G.items(),key=lambda z:-max(q for _,q in z[1])):
        n[i]=n.get(i,0)+1
        if n[i]<=1+(max(q for _,q in v)>1.2):out.append((i,t,[p for p,_ in sorted(v,key=lambda z:-z[1])[:2]]))
    return out
if __name__=='__main__':
    T=jobs();F='outline.pkl';R=pickle.load(open(F,'rb')) if os.path.exists(F) else {};N=int(sys.argv[1]) if len(sys.argv)>1 else len(T);T=[t for t in T[:N] if t[:2] not in R];t0=time.time();print(len(T),'stills')
    with ProcessPoolExecutor(2,initializer=init) as ex:
        for a in range(0,len(T),80):
            R.update(ex.map(run,T[a:a+80],chunksize=2));pickle.dump(R,open(F,'wb'));print(len(R),round(time.time()-t0),flush=True)

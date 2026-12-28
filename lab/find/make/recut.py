"""Ask three ways, compare. A cut-out is trusted when different ways of asking give the same answer; where they don't, a person looks.
 full = box + head, hair, chest, hips + 'not' on the other's face | box = box alone | old = points only, the way it was asked before"""
import sam2 as S,torch,json,pickle,cv2,os,sys,numpy as np
from track import path
PE=pickle.load(open('people.pkl','rb'))
def pts(k):  # in picture heights
    J=lambda i:np.array(k[i][:2]) if k[i] else None;h=np.array(k[17][:2]);r=k[17][2];o=[h,h-[0,.55*r]];sh=[J(i) for i in(5,6) if k[i]];hp=[J(i) for i in(11,12) if k[i]]
    if sh:o.append(np.mean(sh,0)+[0,.25*r])
    if sh and hp:o.append((np.mean(sh,0)+np.mean(hp,0))/2)
    return o
def jbox(k,ar):
    P=np.array([p[:2] for p in k[:17] if p]);r=k[17][2];h=np.array(k[17][:2]);P=np.vstack([P,h-r*1.15,h+r*1.1]) if len(P) else np.array([h-r*1.15,h+[r*1.4,r*3]]);a,b=P.min(0)-.25*r,P.max(0)+.3*r;return [max(0,a[0]/ar),max(0,a[1]),min(1,b[0]/ar),min(1,b[1])]
def box(k,ot,B,ar):
    j=jbox(k,ar);h=k[17];o=ot[17];best=None
    for _,s,cx,cy,w,h2 in B:
        b=[cx-w/2,cy-h2/2,cx+w/2,cy+h2/2]
        if not(b[0]<h[0]/ar<b[2] and b[1]-.03<h[1]<b[1]+.62*h2):continue
        iw=max(0,min(b[2],j[2])-max(b[0],j[0]))*max(0,min(b[3],j[3])-max(b[1],j[1]));u=iw/((b[2]-b[0])*(b[3]-b[1])+(j[2]-j[0])*(j[3]-j[1])-iw)
        if u>.35 and(best is None or u>best[0]):best=(u,b)
    if not best:return j,0
    b=best[1];return [max(0,b[0]-.01),max(0,b[1]-.01),min(1,b[2]+.01),min(1,b[3]+.01)],1
IO=lambda a,b:float((a&b).sum()/max(1,(a|b).sum()))
def edge(Ls,w,h,seam=.016):  # smooth answers up to picture size -> one outline, closing the thin seam where two bodies touch
    H=432;W=round(H*w/h);U=np.zeros((H,W),np.uint8)
    for L in Ls:U|=(cv2.GaussianBlur(cv2.resize(L,(W,H),interpolation=cv2.INTER_CUBIC),(0,0),1.6)>0).astype(np.uint8)
    p=20;U=cv2.copyMakeBorder(U,p,p,p,p,cv2.BORDER_REPLICATE);z=2*int(seam*H)+1;K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(z,z));U=cv2.morphologyEx(U,cv2.MORPH_CLOSE,K);U=cv2.morphologyEx(U,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7)));U=(cv2.GaussianBlur(U.astype(np.float32),(0,0),2)>.5).astype(np.uint8)[p:-p,p:-p]
    c,_=cv2.findContours(U.copy(),0,1);c=sorted(c,key=lambda x:-cv2.contourArea(x));c=[x for x in c[:3] if cv2.contourArea(x)>.06*cv2.contourArea(c[0])] if c else []
    return [[[round(float(x)/H,3),round(float(y)/H,3)] for x,y in cv2.approxPolyDP(x,1.1,True)[:,0]] for x in c]
def vote(M):  # the answer the others agree with most, and how much
    n=len(M);a=[np.mean([IO(M[i]>0,M[j]>0) for j in range(n) if j!=i]) for i in range(n)];j=int(np.argmax(np.array(a)+[.02]+[0]*(n-1)) if False else np.argmax(a));two=sorted([IO(M[j]>0,M[k]>0) for k in range(n) if k!=j])[-2:];return M[j],float(np.mean(two)),j
def ways(e,bx,P,N):
    f,_=S.ask(e,bx,P,N);b,_=S.ask(e,bx);c,_=S.ask(e,bx,P[:1]+P[2:],());d,_=S.ask(e,None,P,N,multi=True);return [f,b,c,d]
def load(i,t):return [x.float() for x in torch.load(f'emb/{i}_{t}.pt',weights_only=True)]
def pair(i,t,k):
    e=load(i,t);c=cv2.VideoCapture(path(i));w,h=c.get(3),c.get(4);ar=w/h;A=[];ag=[];ok=lambda P:[(float(p[0]/ar),float(p[1])) for p in P if 0<=p[0]<ar and 0<=p[1]<1];fd=[];bs=[]
    for a,b in((0,1),(1,0)):
        me,ot=k[a],k[b];bx,f=box(me,ot,PE.get((i,t),[]),ar);m,s,j=vote(ways(e,bx,ok(pts(me)),ok([np.array(ot[17][:2])])));A.append(m);ag.append([s]);fd.append(f);bs.append(bx)
    return dict(L=edge(A,w,h),agree=ag,found=fd,box=bs,overlap=IO(A[0]>0,A[1]>0),size=[float((x>0).mean()) for x in A])
def thing(i,t,o):
    e=load(i,t);c=cv2.VideoCapture(path(i));w,h=c.get(3),c.get(4);_,_,cx,cy,bw,bh=o;bx=[max(0,cx-bw/2-.01),max(0,cy-bh/2-.01),min(1,cx+bw/2+.01),min(1,cy+bh/2+.01)];P=[(cx,cy),(cx-.2*bw,cy+.08*bh),(cx+.2*bw,cy+.08*bh)]
    M=[S.ask(e,bx)[0],S.ask(e,bx,P[:1])[0],S.ask(e,bx,P)[0],S.ask(e,None,P,multi=True)[0]];m,s,j=vote(M);return dict(L=edge([m],w,h,.006),agree=[[s]],found=[1],box=[bx],size=[float((m>0).mean())])
if __name__=='__main__':
    import time;S.load();torch.set_num_threads(2);w=sys.argv[1];F={'pairs':'recut.pkl','things':'recut_t.pkl'}[w];R={};J=[tuple(x) for x in(json.load(open('recut_pairs.json')) if w=='pairs' else pickle.load(open('things_pick.pkl','rb')))];t0=time.time()
    for q,(i,t,k) in enumerate(J):
        if os.path.exists(f'emb/{i}_{t}.pt'):R[i,t]=(pair if w=='pairs' else thing)(i,t,k)
        if q%30==29:pickle.dump(R,open(F,'wb'));print(q,round(time.time()-t0),flush=True)
    pickle.dump(R,open(F,'wb'));print('done',len(R),flush=True)

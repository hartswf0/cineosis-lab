"""A head to turn: the average of the faces found in the films, straightened and made even, with a skull and neck grown on behind."""
import pickle,json,numpy as np,cv2,sys,os
from scipy.spatial import cKDTree
from mediapipe.tasks.python.vision.face_landmarker import FaceLandmarksConnections as C
A=[f for p in('f_old.pkl','f_new.pkl') if os.path.exists(p) for v in pickle.load(open(p,'rb')).values() for _,fs in v for f in fs]
Q=[]
for a in A:
    R=a['R'];y=np.degrees(np.arctan2(R[0,2],R[2,2]))
    if abs(y)>28 or a['h']<.14:continue
    p=a['P'][:468]*[1,-1,-1];p=(p-p.mean(0))@R;Q.append(p/np.sqrt((p**2).sum(1).mean()))
M=np.median(Q,0);mir=cKDTree(M).query(M*[-1,1,1])[1];M=(M+M[mir]*[-1,1,1])/2
E=lambda n:[(c.start,c.end) for c in getattr(C,'FACE_LANDMARKS_'+n)]
def chain(e):
    n={};[n.setdefault(a,[]).append(b) or n.setdefault(b,[]).append(a) for a,b in e];out=[];left=set(map(frozenset,e))
    while left:
        ends=[v for v in n if sum(frozenset((v,w)) in left for w in n[v])==1];v=ends[0] if ends else next(iter(next(iter(left))));c=[v]
        while True:
            w=next((w for w in n[v] if frozenset((v,w)) in left),None)
            if w is None:break
            left.discard(frozenset((v,w)));c.append(w);v=w
        out.append(c)
    return out
oval=chain(E('FACE_OVAL'))[0][:-1];nb={}
for a,b in E('TESSELATION'):nb.setdefault(a,set()).add(b);nb.setdefault(b,set()).add(a)
T=sorted({tuple(sorted((a,b,c))) for a in nb for b in nb[a] for c in nb[a]&nb[b]})
T=[t for t in T if not set(t)<=set(oval)]
V=[*map(list,M)];N0=len(V)
for t in range(len(T)):  # face front
    a,b,c=(M[i] for i in T[t]);n=np.cross(b-a,c-a)
    if n[2]<0:T[t]=(T[t][0],T[t][2],T[t][1])
O=M[oval];top=O[:,1].max();chin=O[:,1].min();H=top-chin;wd=np.ptp(O[:,0]);zc=O[:,2].mean()
c0=np.array([0,chin+H*.71,zc-.30*H]);rx=wd*.56;K=9;rings=[list(oval)]   # skull
for k in range(1,K+1):
    u=k/K;row=[]
    for i in oval:
        p=M[i];ph=np.arctan2(p[1]-c0[1],p[0]*1.05);ry=H*(.50 if np.sin(ph)>0 else .50);th=np.radians(62+(180-62)*u)
        e=c0+[rx*np.sin(th)*np.cos(ph),ry*np.sin(th)*np.sin(ph),H*.60*np.cos(th)];w=min(1,(u+.03)/.42);w=w*w*(3-2*w);b=p+np.array([0,.10*H*max(0,np.sin(ph))*min(1,u*3),-u*.62*H]);row.append(len(V));V.append(list(b*(1-w)+e*w))
    a=rings[-1]
    for j in range(len(oval)):
        q=(j+1)%len(oval);T+=[(a[j],row[j],a[q]),(a[q],row[j],row[q])]
    rings.append(row)
nk=[];n=20   # neck
for lv in range(4):
    row=[]
    for j in range(n):
        an=2*np.pi*j/n;f=1+.10*(lv==3);row.append(len(V));V.append([wd*.27*f*np.cos(an),chin+H*.20-lv*H*.17,zc-.42*H-lv*.03*H+H*.25*f*np.sin(an)])
    nk.append(row)
for a,b in zip(nk,nk[1:]):
    for j in range(n):q=(j+1)%n;T+=[(a[j],b[j],a[q]),(a[q],b[j],b[q])]
V=np.array(V);adj={}
for t in T:
    for a in t:adj.setdefault(a,set()).update(set(t)-{a})
sk=[i for r in rings[1:6] for i in r]
for _ in range(3):
    W=V.copy()
    for i in sk:W[i]=.5*V[i]+.5*V[list(adj[i])].mean(0)
    V=W
def fix(t,ctr):
    a,b,c=V[list(t)];return t if np.dot(np.cross(b-a,c-a),(a+b+c)/3-ctr)>0 else (t[0],t[2],t[1])
hc=np.array([0,chin+H*.55,zc-.35*H]);nc=np.array([0,0,zc-.42*H]);T=[t if max(t)<N0 else fix(t,hc if min(t)<nk[0][0] else np.array([0,V[t[0]][1],zc-.42*H])) for t in map(tuple,T)]
fh=float(np.linalg.norm(M[10]-M[152]));L=[c for n in('LEFT_EYE','RIGHT_EYE','LEFT_EYEBROW','RIGHT_EYEBROW','LIPS') for c in chain(E(n))]+[oval+[oval[0]],[168,6,197,195,5,4,1],[98,97,2,326,327]]
json.dump(dict(v=[[round(float(x/fh),3) for x in p] for p in V],t=[list(map(int,t)) for t in T],face=N0,oval=[len(l) for l in L].index(37),lines=[list(map(int,l)) for l in L]),open('site/head.json','w'),separators=(',',':'));print(len(Q),'faces averaged',len(V),'points',len(T),'triangles',os.path.getsize('site/head.json'))

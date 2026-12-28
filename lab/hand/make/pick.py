"""Choose phrases worth answering with: long clear lines, a real thing or the whole view, varied shapes. Then sheets for the eye."""
import pickle,numpy as np,json,cv2,sys
from track import path
_ok=set(json.load(open('ids.json')));T={k:v for k,v in pickle.load(open('t.pkl','rb')).items() if k in _ok};C=[]
def nrm(v):v=v-v.mean(0);return v/(np.sqrt((v**2).sum(1).mean())+1e-6)
for i,R in T.items():
    B=[]
    for s,L,u,v,n,fr,sp,ar in R or[]:
        ext=float(np.ptp(v,axis=0).max());st=np.linalg.norm(np.diff(v,axis=0),axis=1);ln=st.sum();jit=np.linalg.norm(np.diff(v,2,axis=0),axis=1).mean()/(st.mean()+1e-6)
        if ext<.2 or jit>.9:continue
        chord=np.linalg.norm(v[-1]-v[0]);curv=1-chord/ln;pause=(st<.25*st.max()).mean()
        body=fr<.55;q=min(ext,.6)*1.6+.5*min(n,14)/14+(.45 if body else 0)+.9*min(curv,.6)+.35*(.1<pause<.7)-.5*jit+(.15 if L>=20 else 0)
        B.append((q,s,L,u,v,n,fr,ar,curv,ext))
    B.sort(key=lambda b:-b[0]);K=[]
    for b in B:
        if any(np.linalg.norm(nrm(b[4])-nrm(k[4]),axis=1).mean()<.35 for k in K) :continue
        K.append(b)
        if len(K)==2:break
    C+=[(b[0],i)+b[1:] for b in K]
C.sort(key=lambda c:-c[0]);print('shots',len(T),'phrases',len(C),'body',sum(c[7]<.55 for c in C))
# spread over shapes: greedy, a phrase counts less when many alike are in
F=np.array([nrm(c[5]).ravel() for c in C]);D=np.linalg.norm((F[:,None]-F[None]).reshape(len(F),len(F),16,2),axis=3).mean(2);dens=np.zeros(len(C));q=np.array([c[0] for c in C]);take=[];cnt={}
for _ in range(min(420,len(C))):
    g=q-.09*dens;g[take]=-9
    for j in np.argsort(-g):
        if g[j]<-5:break
        if cnt.get(C[j][1],0)<2:break
    take.append(int(j));cnt[C[j][1]]=cnt.get(C[j][1],0)+1;dens+=np.exp(-(D[j]/.45)**2)
pickle.dump([C[j] for j in take],open('cand.pkl','wb'));print('taken',len(take))

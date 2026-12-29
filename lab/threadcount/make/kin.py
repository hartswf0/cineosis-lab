import json,numpy as np
G='game/site/';D=json.load(open(G+'films.json'));F=D['films'];Z=np.load('br/e.npz');E,C,X=Z['E'],Z['C'],Z['X'];t=np.load('br/t.npz');T,NM=t['T'],list(t['N']);n_=len(F)
fid=np.array([f[6] for f in F]);yr=np.array([f[1] or 0 for f in F]);Q=E@T.T
skip={581,1093,472,535,365,103,411,196,229,667,604,282,377,562};pod=[NM.index(w) for w in('PODIUM','INTERVIEW')]
top=np.argsort(-Q,1)
for i in range(n_):
    if yr[i]>=1985 and top[i,0] in pod: skip.add(i)
Zw=(Q-Q.mean(0))/Q.std(0)
Ec=E-E.mean(0);Ec/=np.linalg.norm(Ec,axis=1,keepdims=True);M=Ec@Ec.T;zm=(M-np.median(M))/M.std()
H=np.sqrt(C[:,36:].reshape(n_,5,81).sum(1)+1e-6);H/=np.linalg.norm(H,axis=1,keepdims=True);col=H@H.T;c=X>9;v=col[np.ix_(c,c)];zc=np.where(c[:,None]&c[None],(col-np.median(v))/v.std(),-9)
bad=(fid[:,None]==fid[None]);bad[:,list(skip)]=True
# every film under a word was looked at. Faces come from the face finder
OK={l.split()[0]:[int(q) for q in l.split()[1:]] for l in open('br/ok.txt') if l.strip()}
hd=json.load(open(G+'ways.json'))['heads']
OK['FACE']=sorted({int(h[0]) for h in hd if h[1]==0 and h[6]>.3 and h[16]>.55})
NM=list(OK);has=np.zeros((n_,len(NM)),bool)
for k,w in enumerate(NM): has[OK[w],k]=True
low={'ANIMAL':1.2,'FACE':2.2,'MACHINE':.5}
pr=np.array([low.get(w,0)+np.log2(len(OK[w]))*.12 for w in NM])
kin=[]
for a in range(n_):
    o=[]
    if has[a].any():
        for b in np.where(has[:,has[a]].any(1))[0]:
            if bad[a,b] or b==a:continue
            ks=np.where(has[a]&has[b])[0];k=ks[np.argmin(pr[ks])]
            if NM[k] in low and zm[a,b]<1.2:continue
            cc=zc[a,b]>.75;o.append((float(min(zm[a,b],4.5)+(1.2 if cc else 0)-pr[k]),int(b),int(k),int(cc)))
    o.sort(reverse=True);kin.append([q[1:] for q in o[:10]])
fold={}
if __name__=='__main__':
    for nme,m in(('colour',c),('grey',~c)):
        I=[i for i in range(n_) if m[i] and i not in skip];L=[]
        for a in I:
            u={fid[a]};x=a;l=0
            while l<6:
                q=next((k for k in kin[x] if fid[k[0]] not in u),None)
                if not q:break
                x=q[0];u.add(fid[x]);l+=1
            L.append(l)
        L=np.array(L);print(nme,len(I),{k:round(float((L==k).mean()),2) for k in range(7)})
    import cv2
    def lab1(q): return cv2.cvtColor(np.uint8([[q]]),cv2.COLOR_LAB2BGR)[0,0]
    out=[]
    for i in range(n_):
        L=F[i][4];b=open(f'{G}v/{i}.bin','rb').read();x=cv2.imdecode(np.frombuffer(b[L[0]:L[0]+L[1]],np.uint8),1);x=cv2.resize(x,(80,60),interpolation=cv2.INTER_AREA);l=cv2.cvtColor(x.astype(np.float32)/255,cv2.COLOR_BGR2LAB).reshape(-1,3)
        cv2.setRNGSeed(1);_,g,ce=cv2.kmeans(l,6,None,(3,20,.5),2,cv2.KMEANS_PP_CENTERS);sh=np.bincount(g.ravel(),minlength=6)/len(l)
        out.append([[int(round(v)) for v in ce[k]]+[int(round(sh[k]*100))] for k in np.argsort(-sh)] if c[i] else [])
    json.dump({'words':NM_ if (NM_:=[str(q) for q in NM]) else 0,'kin':[[[int(q[0]),NM.index(fold.get(NM[q[1]],NM[q[1]])),int(q[2])] for q in k] for k in kin],'pal':out,'skip':sorted(int(q) for q in skip),'grey':[int(i) for i in range(n_) if not c[i]]},open('game/site/kin.json','w'),separators=(',',':'))
    from collections import Counter
    print(Counter(NM[k[1]] for q in kin for k in q).most_common(60))

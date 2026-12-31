import os,json,numpy as np,cv2,collections
S='/tmp/claude-0/s/267548595198/scratchpad/';D_=S+'game/dev/';N=S+'grow2/store/';F=json.load(open(D_+'films.json'))['films'];m0=len(F);PK=json.load(open(S+'grow2/pack.json'));F=F+PK['films'];n_=len(F);Z=np.load(S+'grow2/all.npz');E,C,X=Z['E'],Z['C'],Z['X'];old=json.load(open(S+'grow/old/kin.json'));n0=len(old['kin']);lab=json.load(open(S+'grow/lab.json'))+PK['lab'];core=json.load(open(D_+'kin.json'))
NO=set(json.load(open(S+'grow2/no.json')) if os.path.exists(S+'grow2/no.json') else [])|{2078,2136,2682,1949,2391,1548,2145,2155,2480,4343,4619,4640,1583,1935,2739,3359,4151,2376,4721,4321,3557,1858,1491,4621,1753,3699} # the word was wrong
for i in NO:lab[i]=None
HIDE=set(json.load(open(S+'grow2/hide_n.json')) if os.path.exists(S+'grow2/hide_n.json') else [])|{1702,2156,2213,2280,2339,2846,2921,3069,3454,3869,3945,4319,4417,4420,2720,2682,4474,1981,3944,4258,2801,4113,2953,4094,4257,3444,4015,2195,4573,4648,2136} # too dark, blurred, text, twice, upside down
t=np.load(S+'br/t.npz');T,NM0=t['T'],[str(x) for x in t['N']];Q=E@T.T;fid=np.array([f[6] for f in F]);yr=np.array([f[1] or 0 for f in F]);top=Q.argmax(1)
skip=set(old['skip'])|{i for i in range(n0,n_) if i in HIDE or yr[i]>=1985 and NM0[top[i]] in('PODIUM','INTERVIEW')}
OK={l.split()[0]:[int(q) for q in l.split()[1:]] for l in open(S+'br/ok.txt') if l.strip()}
for i,l in enumerate(lab):
    if l and l!='FACE':OK.setdefault(l,[]).append(i)
    if l in('BEAR','CAT','DOG','COW','HORSE','SHEEP','PIG','BIRD'):OK['ANIMAL'].append(i)
hd=json.load(open(D_+'ways.json'))['heads']+PK['heads'];OK['FACE']=sorted({int(h[0]) for h in hd if h[0] not in NO and h[1]==0 and h[6]>.3 and h[16]>.55}|{i for i,l in enumerate(lab) if l=='FACE' and any(h[0]==i and h[6]>.25 for h in hd)})
NM=old['words'];assert set(OK)<=set(NM),set(OK)-set(NM);has=np.zeros((n_,len(NM)),bool)
for k,w in enumerate(NM):has[sorted(set(OK.get(w,[]))),k]=True
Ec=E-E.mean(0);Ec/=np.linalg.norm(Ec,axis=1,keepdims=True);M=(Ec@Ec.T).astype(np.float32);zm=(M-np.median(M[::7]))/M[::7].std();del M
H=np.sqrt(C[:,36:].reshape(n_,5,81).sum(1)+1e-6);H/=np.linalg.norm(H,axis=1,keepdims=True);col=(H@H.T).astype(np.float32);c=X>9;I=np.where(c)[0];v=col[np.ix_(I[::3],I[::3])];md,sd=np.median(v),v.std()
low={'WATER':.3,'SPACE':.3,'ANIMAL':1.2,'FACE':2.2,'MACHINE':.5};pr=np.array([low.get(w,0)+np.log2(max(1,len(OK.get(w,[]))))*.12 for w in NM]);sk=np.zeros(n_,bool);sk[list(skip)]=True;kin=[]
for a in range(n_):
    o=[]
    if has[a].any():
        for b in np.where(has[:,has[a]].any(1)&(fid!=fid[a])&~sk)[0]:
            ks=np.where(has[a]&has[b])[0];k=ks[np.argmin(pr[ks])]
            if NM[k] in low and zm[a,b]<1.2:continue
            cc=bool(c[a] and c[b] and (col[a,b]-md)/sd>1.45);o.append((float(min(zm[a,b],4.5)+(1.2 if cc else 0)-pr[k]),int(b),int(k),int(cc)))
    o.sort(reverse=True);u=set();L=[]
    for q in o:  # one shot a film, so ten links are ten films
        if fid[q[1]] in u:continue
        u.add(fid[q[1]]);L.append([q[1],q[2],q[3]])
        if len(L)==10:break
    kin.append(L)
pal=list(core['pal']);assert len(pal)==m0
for i in range(m0,n_):
    if not c[i]:pal.append([]);continue
    if not os.path.exists(f'{N}v/{i}.bin'):pal.append([[50,0,0,100]]);continue # taken out
    b=open(f'{N}v/{i}.bin','rb').read();x=cv2.imdecode(np.frombuffer(b[F[i][4][0]:],np.uint8),1);x=cv2.resize(x,(80,60),interpolation=cv2.INTER_AREA);l=cv2.cvtColor(x.astype(np.float32)/255,cv2.COLOR_BGR2LAB).reshape(-1,3);cv2.setRNGSeed(1);_,g,ce=cv2.kmeans(l,6,None,(3,20,.5),2,cv2.KMEANS_PP_CENTERS);sh=np.bincount(g.ravel(),minlength=6)/len(l);pal.append([[int(round(v)) for v in ce[k]]+[int(round(sh[k]*100))] for k in np.argsort(-sh)])
new=lambda L:[int(x) for x in L if x>=m0]
json.dump({'from':m0,'films':PK['films'],'quiet':PK['quiet'],'heads':PK['heads'],'kin':kin,'pal':pal[m0:],'skip':new(sorted(skip)),'grey':[int(i) for i in range(m0,n_) if not c[i]],'cut':json.load(open(S+'grow2/cuts.json')) if os.path.exists(S+'grow2/cuts.json') else {}},open(N+'more.json','w'),separators=(',',':'),ensure_ascii=False);print('more.json',os.path.getsize(N+'more.json')//1000,'KB')
print('linked',sum(bool(k) for k in kin),'of',n_,'was',sum(bool(k) for k in old['kin']),'colour',int(c.sum()),'was',n0-len(old['grey']),'skip',len(skip))
def runs(K,n,sk,fd):
    L=[]
    for a in range(n):
        if a in sk or len(K[a])<3:continue
        u={fd[a]};x=a;l=0
        while l<7:
            q=next((k for k in K[x] if fd[k[0]] not in u and k[0] not in sk),None)
            if not q:break
            x=q[0];u.add(fd[x]);l+=1
        L.append(l)
    return len(L),round(np.mean(L),2),round(np.mean(np.array(L)==7),2)
print('chains: starts, mean links, full | before',runs(old['kin'],n0,set(old['skip']),fid),'after',runs(kin,n_,skip,fid));print({w:int(has[:,k].sum()) for k,w in enumerate(NM)})

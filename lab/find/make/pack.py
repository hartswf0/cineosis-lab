"""e.pkl (stills + edges), t.pkl (movements), v/ (clips) -> site/a (stills, 18 parts), site/v (clips, 8 to a pack), site/shots.json"""
import pickle,json,re,base64,gzip,cv2,os,glob,numpy as np
from concurrent.futures import ProcessPoolExecutor
from track import path
L='/home/user/cineosis-lab/lab/';rt=json.load(open(L+'turn/index/rights.json'));S={s['id']:s for s in json.load(open(L+'lab-data.json'))['shots']};S.update({k:v for k,v in json.load(open('../work/extra.json')).items() if k not in S})
AS=re.compile(r"JFK EXHIBIT|crematorium|Joodsche invalide|^Cancer|^World Trade Center|^All My Babies|^Iraq")
E=pickle.load(open('e.pkl','rb'));ok=[i for i in E if not AS.search(S[i]['title'] or '') and rt[S[i]['slug']]['public_domain_status']=='public_domain']
T=pickle.load(open('../hand/t.pkl','rb'))
def nrm(v):v=v-v.mean(0);return v/(np.sqrt((v**2).sum(1).mean())+1e-6)
def moves(i):
    B=[]
    for s,l,u,v,n,fr,sp,ar in T.get(i) or []:
        ext=float(np.ptp(u,axis=0).max());st=np.linalg.norm(np.diff(u,axis=0),axis=1);jit=np.linalg.norm(np.diff(u,2,axis=0),axis=1).mean()/(st.mean()+1e-6)
        if ext<.2 or jit>.8 or s/12>7.2 or (s+l)/12>8.4:continue
        cv=1-np.linalg.norm(u[-1]-u[0])/st.sum();B.append((min(ext,.6)*1.6+.5*min(n,14)/14+(.6 if fr<.55 else 0)+.9*min(cv,.6)-.5*jit,s,l,u,fr))
    B.sort(key=lambda b:-b[0]);K=[]
    for b in B:
        if all(np.linalg.norm(nrm(b[3])-nrm(k[3]),axis=1).mean()>.35 for k in K):K.append(b)
        if len(K)==3:break
    return K
def webp(g,h=180):
    w=int(round(g.shape[1]*h/g.shape[0]));return cv2.imencode('.webp',cv2.resize(g,(w,h),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,46])[1].tobytes()
def shot(i):
    cv2.setNumThreads(1);c=cv2.VideoCapture(path(i));f=c.get(5) or 25;o=[]
    def at(t):
        c.set(1,int(t*f));k,g=c.read();return base64.b64encode(webp(g)).decode() if k else None
    M=b''
    for t,ar,m,_ in E[i]:
        if t>7:continue
        q=at(t)
        if q:o.append(dict(t=t,w=m.shape[1],img=q));M+=m.tobytes()
    P=[]
    for q,s,l,u,fr in moves(i):
        im=at(s/12)
        if im:P.append(dict(t=round(s/12,3),d=round(l/12,3),own=int(fr<.55),p=[[round(float(x),3),round(float(y),3)] for x,y in u],img=im))
    return i,o,M,P
if __name__=='__main__':
    for d in('a','v'):
        os.makedirs('site/'+d,exist_ok=True)
        for f in glob.glob(f'site/{d}/*'):os.remove(f)
    with ProcessPoolExecutor(4) as ex:R=[r for r in ex.map(shot,ok,chunksize=6) if r[1] or r[3]]
    ix=np.random.default_rng(3).permutation(len(R));R=[R[j] for j in ix];NP=18;J=[];nf=nm=0
    for k in range(NP):
        part=[(n,r) for n,r in enumerate(R) if n%NP==k];e=b''.join(r[2] for _,r in part)
        json.dump(dict(edges=base64.b64encode(gzip.compress(e,9)).decode(),stills=[dict(n=n,**o) for n,r in part for o in r[1]],moves=[dict(n=n,**o) for n,r in part for o in r[3]]),open(f'site/a/{k:02d}.json','w'),separators=(',',':'))
        nf+=sum(len(r[1]) for _,r in part);nm+=sum(len(r[3]) for _,r in part)
    for n,r in enumerate(R):
        a=S[r[0]];g=rt[a['slug']];c=cv2.VideoCapture(f"v/{r[0]}.mp4");J.append(dict(film=a['slug'],title=a['title'] or a['slug'],year=a.get('year'),by=g.get('creator'),src=g.get('source_url'),ar=round(c.get(3)/c.get(4),4),pack=n//8))
    for k in range(0,len(R),8):json.dump({n:base64.b64encode(open(f"v/{R[n][0]}.mp4",'rb').read()).decode() for n in range(k,min(k+8,len(R)))},open(f'site/v/{k//8:03d}.json','w'))
    open('site/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in J)+'\n]')
    for d in('a','v'):z=[os.path.getsize(f) for f in glob.glob(f'site/{d}/*')];print(d,len(z),'files, biggest',max(z)//1000,'KB, all',sum(z)/1e6,'MB')
    print(len(J),'shots',len({x['film'] for x in J}),'films',nf,'stills',nm,'moves')

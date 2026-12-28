"""Old shots keep their numbers and clip packs. New ones follow. -> site/a (edges, tones, movements), site/s (small pictures), site/v (clips), heads.json, mean.json, shots.json"""
import expr,pairs as PR
import pickle,json,re,base64,gzip,cv2,os,glob,sys,hashlib,numpy as np
from concurrent.futures import ProcessPoolExecutor
from track import path
sys.path.insert(0,'../any')
import importlib.util
sp=importlib.util.spec_from_file_location('oldpack','../any/pack.py');wd=os.getcwd();os.chdir('../any');old=importlib.util.module_from_spec(sp);sp.loader.exec_module(old);os.chdir(wd)
E={**old.E,**pickle.load(open('e_new.pkl','rb'))};T={**old.T,**pickle.load(open('t.pkl','rb'))};old.T=T;moves=old.moves;webp=old.webp
LV=json.load(open('love_keep.json')) if os.path.exists('love_keep.json') else []
if LV:E.update(pickle.load(open('e_love.pkl','rb')));T.update(pickle.load(open('t_love.pkl','rb')))
TH=json.load(open('thing_keep.json')) if os.path.exists('thing_keep.json') else []
if TH:E.update(pickle.load(open('e_thing.pkl','rb')));T.update(pickle.load(open('t_thing.pkl','rb')))
P={c['id']:c for c in json.load(open('../more/picked.json'))};RT=json.load(open('../work/rights.json'));OUT=set(json.load(open('out.json'))) if os.path.exists('out.json') else set()
def shot(i):
    cv2.setNumThreads(1);c=cv2.VideoCapture(path(i));f=c.get(5) or 25;o=[];M=b'';TN=b'';im=[];lim=7 if i in old.E else 5.3
    def at(t):
        c.set(1,int(t*f));k,g=c.read();return g if k else None
    for t,ar,m,_ in E[i]:
        if t>7:continue
        g=at(t)
        if g is None:continue
        o.append((t,m.shape[1]));M+=m.tobytes();im.append(base64.b64encode(webp(g)).decode());TN+=cv2.resize(cv2.cvtColor(g,6),(16,12),interpolation=cv2.INTER_AREA).tobytes()
    Q=[];mi=[]
    for q,s,l,u,fr in moves(i):
        if (s+l)/12>lim:continue
        g=at(s/12)
        if g is not None:mi.append(base64.b64encode(webp(g)).decode());Q.append(dict(t=round(s/12,3),d=round(l/12,3),own=int(fr<.55),p=[[round(float(x),3),round(float(y),3)] for x,y in u]))
    return i,o,M,TN,im,Q,mi
if __name__=='__main__':
    H=lambda b:hashlib.md5(b).hexdigest();by={H(open(f,'rb').read()):os.path.basename(f)[:-4] for f in glob.glob('../any/v/*.mp4')};order={}
    for f in sorted(glob.glob('../any/site/v/*.json')):
        for n,b in json.load(open(f)).items():order[int(n)]=by[H(base64.b64decode(b))]
    J0=json.load(open('../any/site/shots.json'));ids=[order[n] for n in range(len(J0))];new=[i for i in P if i in E and i not in OUT and ('read' in sys.argv or os.path.exists(f'v/{i}.mp4'))];new=[new[j] for j in np.random.default_rng(5).permutation(len(new))]+LV+TH
    KEEP=pickle.load(open('shot.pkl','rb')) if os.path.exists('shot.pkl') else {};todo=[i for i in ids+new if i not in KEEP and (i in old.E or i in T)]
    P.update({c['id']:c for q in('love','thing') for c in json.load(open(f'../{q}/picked.json'))})
    with ProcessPoolExecutor(4) as ex:
        for a in range(0,len(todo),200):
            for r in ex.map(shot,todo[a:a+200],chunksize=4):KEEP[r[0]]=r
            pickle.dump(KEEP,open('shot.pkl','wb'));print('read',len(KEEP),flush=True)
    if 'read' in sys.argv:sys.exit()
    R=[KEEP[i] for i in ids+new if i in KEEP]
    n0=len(ids);keep=R[:n0]+[r for r in R[n0:] if r[1]];J=J0[:]
    for d in('a','s','v'):
        os.makedirs('site/'+d,exist_ok=True)
        for f in glob.glob(f'site/{d}/*'):os.remove(f)
    base=max(x['pack'] for x in J0)+1
    for k,r in enumerate(keep[n0:]):
        c=P[r[0]];g=RT[c['sourceSlug']];v=cv2.VideoCapture(f'v/{r[0]}.mp4');J.append(dict(film=c['sourceSlug'],title=c['sourceTitle'] or c['sourceSlug'],year=c.get('sourceYear'),by=g.get('creator'),src=g.get('source_url'),ar=round(v.get(3)/v.get(4),4),pack=base+k//12))
    NP=24;nf=nm=0
    for k in range(NP):
        part=[(n,r) for n,r in enumerate(keep) if n%NP==k];z=lambda q:base64.b64encode(gzip.compress(b''.join(r[q] for _,r in part),9)).decode()
        json.dump(dict(edges=z(2),tones=z(3),stills=[dict(n=n,j=j,t=t,w=w) for n,r in part for j,(t,w) in enumerate(r[1])],moves=[dict(n=n,j=j,**o) for n,r in part for j,o in enumerate(r[5])]),open(f'site/a/{k:02d}.json','w'),separators=(',',':'));nf+=sum(len(r[1]) for _,r in part);nm+=sum(len(r[5]) for _,r in part)
    B=base64.b64decode;PX=[]   # raw bytes end to end; pics.json and each shot's `at` say where each one lies
    for b in range(0,len(keep),15):
        with open(f'site/s/{b//15:03d}.webp','wb') as f:
            for n in range(b,min(b+15,len(keep))):
                e=[[],[]]
                for k,q in enumerate((4,6)):
                    for x in keep[n][q]:y=B(x);e[k].append([f.tell(),len(y)]);f.write(y)
                PX.append(e)
    json.dump(PX,open('site/pics.json','w'),separators=(',',':'))
    for q in sorted({x['pack'] for x in J}):
        with open(f'site/v/{q:03d}.mp4','wb') as f:
            for n,x in enumerate(J):
                if x['pack']==q:y=open(('../any/v/' if n<n0 else 'v/')+keep[n][0]+'.mp4','rb').read();x['at']=[f.tell(),len(y)];f.write(y)
    M=json.load(open('site/head.json'));V=np.array(M['v']);FC={**{k:v for p in('g_old.pkl','g_new.pkl','g_love.pkl','g_thing.pkl') if os.path.exists(p) for k,v in pickle.load(open(p,'rb')).items()}};HD=[]
    FB=json.load(open('faces_bad.json'))
    for n,r in enumerate(keep):
        F={} if r[0] in FB['no'] else dict(FC.get(r[0],[]))
        for j,(t,w) in enumerate(r[1]):
            for q,f in enumerate(F.get(t,[])):
                fr=f['R']; 
                if fr[2,2]<.26 or fr[1,1]<.5 or f['s']<.76:continue
                p=V@f['R'].T;m=p[:M['face']].mean(0);S=f['h']/max(.35,np.linalg.norm((p[10]-p[152])[:2]));HD.append([n,j,q,t,*[round(float(a),3) for a in(f['c'][0]-m[0]*S,f['c'][1]+m[1]*S,f['h'],S)],*[round(float(a),3) for a in f['R'].ravel()],*[0 if r[0] in FB['dull'] else round(float(a),2) for a in expr.code(f['b'])]])
    json.dump(HD,open('site/heads.json','w'),separators=(',',':'))
    json.dump([[r[0]] for r in keep],open('order.json','w'))
    BAD=set(json.load(open('pairs_bad.json'))) if os.path.exists('pairs_bad.json') else set();bys={}
    for o in PR.load():
        if o['i'] not in BAD:bys.setdefault((o['i'],o['t']),[]).append(o)
    import outline as OL
    PO=[];LN=pickle.load(open('outline.pkl','rb'));JB={(i,t):p for i,t,p in json.load(open('outline_jobs.json'))};ID={r[0]:n for n,r in enumerate(keep)};PF={(f[0],f[2],json.dumps(f[7])):f for f in json.load(open('pairs_first.json'))};OB={tuple(x) for x in json.load(open('outline_bad.json'))} if os.path.exists('outline_bad.json') else set()
    for (i,t),o in LN.items():
        for p,q in zip(JB[i,t][:1],o):
            f=PF[ID[i],t,json.dumps(p)]
            if q and q['L'] and i not in BAD and (i,round(t,3)) not in OB:PO.append([f[0],f[1],t,*f[3:7],[l+l[:1] for l in q['L']]])
    TO=pickle.load(open('tout.pkl','rb')) if os.path.exists('tout.pkl') else {};FD=pickle.load(open('facing.pkl','rb')) if os.path.exists('facing.pkl') else {};TP=pickle.load(open('things_pick.pkl','rb')) if os.path.exists('things_pick.pkl') else [];TJ=[]
    for k in TP:
        i,t,b=k;v=FD[k];q=TO.get(k)
        if i not in ID or not q or q[1]<.55:continue
        n=ID[i];j=[j for j,(x,_) in enumerate(keep[n][1]) if abs(x-t)<.002]
        if j:TJ.append([n,j[0],t,b[0].lower(),round(v[5]),round(v[6]),0,round(min(v[3],v[7]),2),round(b[5],2),[l+l[:1] for l in q[0]]])
    json.dump(TJ,open('site/things.json','w'),separators=(',',':'));print(len(TJ),'things')
    json.dump(PO,open('site/pairs.json','w'),separators=(',',':'));print(len(PO),'pairs')
    raw=open('raw.bin','wb');RJ=[];TB=open('tone.bin','wb')
    for n,r in enumerate(keep):
        raw.write(r[2]);TB.write(r[3]);RJ+=[[n,j,t,w] for j,(t,w) in enumerate(r[1])]
    raw.close();TB.close();json.dump(RJ,open('raw.json','w'))
    for x in J:
        for k in('title','by'):
            v=x.get(k)
            if v and any(c in v for c in 'âÃ'):
                try:x[k]=v.encode('latin1').decode('utf8')
                except Exception:x[k]=v.replace('â','’')
        x['title']=x['title'].replace('\\(','(').replace('\\)',')')
    open('site/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in J)+'\n]')
    for d in('a','s','v'):z=[os.path.getsize(f) for f in glob.glob(f'site/{d}/*')];print(d,len(z),'files, biggest',max(z)//1000,'KB, all',sum(z)/1e6,'MB')
    print(len(J),'shots',len({x['film'] for x in J}),'films',nf,'stills',nm,'moves',len(HD),'faces')

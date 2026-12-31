"""The shots of the second store: numbers go on from 4992. Everything goes to grow2/store; the core archive is not touched."""
import json,pickle,gzip,io,os,sys,collections,shutil,numpy as np,cv2
S='/tmp/claude-0/s/267548595198/scratchpad/';D=S+'game/dev/';N=S+'grow2/store/';sys.path[:0]=['/home/user/cineosis-lab/lab/find/make'];os.chdir('/home/user/cineosis-lab/lab/find')
import expr
R=json.load(open(S+'work/rights.json'));C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'));FO={c['id']:c for v in json.load(open(S+'work/forage.json')).values() for c in v}
F0=json.load(open(D+'films.json'))['films'];n0=len(F0);ids=json.load(open(S+'grow/ids_all.json'));assert len(ids)==n0
fin=json.load(open(S+'grow2/final.json'));em={};A=[]
for k in range(4):
    z=np.load(f'{S}grow2/se{k}.npz');em.update({str(i):(e,c,x) for i,e,c,x in zip(z['I'],z['E'],z['C'],z['X'])})
SKIP=set(json.load(open(S+'grow2/hide.json'))) if os.path.exists(S+'grow2/hide.json') else set();lost=0;bad=[]
for i,l,t,y in fin:
    p=S+'grow2/out/'+i+'.pkl'
    if i in SKIP or not os.path.exists(p):lost+=1;continue
    o=pickle.load(open(p,'rb'))
    if o and (b'moov' not in o['clip'] or b'mdat' not in o['clip'] or len(o['clip'])<4000):bad.append(i);o=None
    if o and i in em:o.update(label=l,c=C[i]);A.append(o)
    else:lost+=1
A=[A[k] for k in np.random.default_rng(8).permutation(len(A))];slug={}
for n,i in enumerate(ids):
    s=(C.get(i) or FO.get(i) or {}).get('sourceSlug')
    if s:slug.setdefault(s,F0[n][6])
key=lambda t,y:(''.join(c for c in t.lower() if c.isalnum()),y or 0);byt={}
for f in F0:byt.setdefault(key(f[0],f[1]),f[6])
def fix(v):
    if any(c in v for c in 'âÃ'):
        try:v=v.encode('latin1').decode('utf8')
        except Exception:v=v.replace('â','’')
    return v.replace('\\(','(').replace('\\)',')')
V=json.load(open(D+'head.json'));H=V;V=np.array(H['v'])
if os.path.isdir(N):shutil.rmtree(N)
os.makedirs(N+'v');os.makedirs(N+'snd');F=[];quiet=[];heads=[];E=[bytearray() for _ in range(3)];lab=[];sz=0
for q,o in enumerate(A):
    n=n0+q;c=o['c'];s=c['sourceSlug'];t=fix(c['sourceTitle'] or s);y=c.get('sourceYear');fd=slug.get(s,byt.get(key(t,y)))
    if fd is None:fd=n
    slug[s]=fd;g=cv2.imdecode(np.frombuffer(o['webp'],np.uint8),1);F.append([t,y,R[s].get('source_url'),round(g.shape[1]/g.shape[0],4),[len(o['clip']),len(o['webp'])],[[o['t'],o['w']]],fd]);open(f'{N}v/{n}.bin','wb').write(o['clip']+o['webp']);E[n%3]+=o['cells'];sz+=len(o['clip'])+len(o['webp'])+len(o['snd'])
    if o['snd']:open(f'{N}snd/{n}.mp3','wb').write(o['snd'])
    else:quiet.append(n)
    for j,f in enumerate(o['faces']):
        r=f['R']
        if r[2,2]<.26 or r[1,1]<.5 or f['s']<.76:continue
        p=V@r.T;m=p[:H['face']].mean(0);z=f['h']/max(.35,np.linalg.norm((p[10]-p[152])[:2]));heads.append([n,0,j,o['t'],*[round(float(a),3) for a in(f['c'][0]-m[0]*z,f['c'][1]+m[1]*z,f['h'],z)],*[round(float(a),3) for a in r.ravel()],*[round(float(a),2) for a in expr.code(f['b'])]])
    lab.append(o['label'] if o['sim']>.55 else None)
for k in range(3):open(f'{N}edges{k}.bin','wb').write(gzip.compress(bytes(E[k]),9))
z=np.load(S+'grow/all.npz');assert len(z['E'])==n0,len(z['E'])
np.savez(S+'grow2/all.npz',E=np.concatenate([z['E'],[em[o['i']][0] for o in A]]),C=np.concatenate([z['C'],[em[o['i']][1] for o in A]]),X=np.concatenate([z['X'],[em[o['i']][2] for o in A]]))
json.dump(dict(films=F,quiet=quiet,heads=heads,lab=lab,ids=[o['i'] for o in A],sim=[round(float(o['sim']),2) for o in A]),open(S+'grow2/pack.json','w'));print('broken clips',len(bad),bad[:5]);print(len(F),'shots, lost',lost,'| all films',len({f[6] for f in F0+F}),'was',len({f[6] for f in F0}),'| faces',len(heads),'quiet',len(quiet),'MB',round(sz/1e6))

"""Adds the new shots after the old ones: numbers never move, so old dares, rooms and links still open. Writes to grow/new, touches nothing else."""
import json,pickle,gzip,struct,io,os,sys,collections,numpy as np,cv2
S='/tmp/claude-0/s/267548595198/scratchpad/';G=S+'grow/old/';N=S+'grow/new/';sys.path[:0]=['/home/user/cineosis-lab/lab/find/make'];os.chdir('/home/user/cineosis-lab/lab/find')
import expr
R=json.load(open(S+'work/rights.json'));C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'));FO={c['id']:c for v in json.load(open(S+'work/forage.json')).values() for c in v}
D=json.load(open(G+'films.json'));F=D['films'];n0=len(F);ids=json.load(open(S+'game/ids.json'));W=json.load(open(G+'ways.json'));who=json.load(open(G+'who.json'));A=[]
fin=json.load(open(S+'grow/final.json'));em={}
for k in range(4):
    p=f'{S}grow/se{k}.npz'
    if os.path.exists(p):z=np.load(p);em.update({str(i):(e,c,x) for i,e,c,x in zip(z['I'],z['E'],z['C'],z['X'])})
for i,l,t,y in fin:
    p=S+'grow/out/'+i+'.pkl'
    if not os.path.exists(p):continue
    o=pickle.load(open(p,'rb'))
    if o and i in em:o.update(label=l,c=C[i]);A.append(o)
# mix the order so that every third holds a bit of everything
A=[A[k] for k in np.random.default_rng(7).permutation(len(A))]
slug={};
for n,i in enumerate(ids):
    s=(C.get(i) or FO.get(i) or {}).get('sourceSlug')
    if s:slug.setdefault(s,F[n][6])
key=lambda t,y:(''.join(c for c in t.lower() if c.isalnum()),y or 0);byt={}
for f in F:byt.setdefault(key(f[0],f[1]),f[6])
def fix(v):
    if any(c in v for c in 'âÃ'):
        try:v=v.encode('latin1').decode('utf8')
        except Exception:v=v.replace('â','’')
    return v.replace('\\(','(').replace('\\)',')')
raw=[gzip.decompress(open(f'{G}edges{k}.bin','rb').read()) for k in range(3)];ton=[gzip.decompress(open(f'{G}tones{k}.bin','rb').read()) for k in range(3)];raw=[bytearray(x) for x in raw];ton=[bytearray(x) for x in ton]
for k in range(3):assert len(raw[k])==sum(60*q[1] for n,f in enumerate(F) if n%3==k for q in f[5]),k
H=json.load(open(G+'head.json'));V=np.array(H['v']);quiet=list(D['quiet']);tb=open(G+'thumbs.bin','rb').read();cnt=struct.unpack('<H',tb[:2])[0];assert cnt==n0;ln=list(struct.unpack(f'<{cnt}H',tb[2:2+2*cnt]));body=[tb[2+2*cnt:]]
os.makedirs(N+'v',exist_ok=True);os.makedirs(N+'snd',exist_ok=True);lab=[None]*n0;nf=0
from PIL import Image
for q,o in enumerate(A):
    n=n0+q;c=o['c'];s=c['sourceSlug'];t=fix(c['sourceTitle'] or s);y=c.get('sourceYear');fd=slug.get(s,byt.get(key(t,y)))
    if fd is None:fd=n
    slug[s]=fd;g=cv2.imdecode(np.frombuffer(o['webp'],np.uint8),1);v=cv2.VideoCapture;ar=round(g.shape[1]/g.shape[0],4)
    F.append([t,y,R[s].get('source_url'),ar,[len(o['clip']),len(o['webp'])],[[o['t'],o['w']]],fd]);open(f'{N}v/{n}.bin','wb').write(o['clip']+o['webp']);raw[n%3]+=o['cells'];ton[n%3]+=o['tone']
    if o['snd']:open(f'{N}snd/{n}.mp3','wb').write(o['snd'])
    else:quiet.append(n)
    im=Image.open(io.BytesIO(o['webp'])).convert('RGB').resize((round(72*ar),72),Image.LANCZOS);b=io.BytesIO();im.save(b,'WEBP',quality=46,method=6);b=b.getvalue();ln.append(len(b));body.append(b)
    has=0
    for j,f in enumerate(o['faces']):
        r=f['R']
        if r[2,2]<.26 or r[1,1]<.5 or f['s']<.76:continue
        p=V@r.T;m=p[:H['face']].mean(0);z=f['h']/max(.35,np.linalg.norm((p[10]-p[152])[:2]));W['heads'].append([n,0,j,o['t'],*[round(float(a),3) for a in(f['c'][0]-m[0]*z,f['c'][1]+m[1]*z,f['h'],z)],*[round(float(a),3) for a in r.ravel()],*[round(float(a),2) for a in expr.code(f['b'])]]);has=1;nf+=1
    small=cv2.cvtColor(cv2.resize(g,(80,60),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2LAB).astype(float).reshape(-1,3);l_=small[:,0]/255;X=np.stack([l_**0,l_,l_**2,l_**3],1);a=small[:,1:]-X@np.linalg.lstsq(X,small[:,1:],rcond=None)[0];who.append(chr(48+(has|(8 if np.hypot(*a.std(0))<2 else 0))))
    e=em[o['i']][0];ok=o['sim']>.55;lab.append(o['label'] if ok else None);o['n']=n
D['quiet']=quiet;dump=lambda f,x:json.dump(x,open(N+f,'w'),separators=(',',':'),ensure_ascii=False);dump('films.json',D);dump('ways.json',W);dump('who.json',who)
for k in range(3):
    open(f'{N}edges{k}.bin','wb').write(gzip.compress(bytes(raw[k]),9));open(f'{N}tones{k}.bin','wb').write(gzip.compress(bytes(ton[k]),9))
open(N+'thumbs.bin','wb').write(struct.pack('<H',len(ln))+struct.pack(f'<{len(ln)}H',*ln)+b''.join(body))
old=np.load(S+'br/e.npz');E=np.concatenate([old['E'],[em[o['i']][0] for o in A]]);CC=np.concatenate([old['C'],[em[o['i']][1] for o in A]]);XX=np.concatenate([old['X'],[em[o['i']][2] for o in A]]);np.savez(S+'grow/all.npz',E=E,C=CC,X=XX);json.dump(lab,open(S+'grow/lab.json','w'));json.dump(ids+[o['i'] for o in A],open(S+'grow/ids_all.json','w'))
print(len(F),'shots',len({f[6] for f in F}),'films',nf,'new faces',len(quiet),'quiet; new clips MB',sum(len(o['clip'])+len(o['webp']) for o in A)/1e6,'sound MB',sum(len(o['snd']) for o in A)/1e6,{f:os.path.getsize(N+f)//1000 for f in os.listdir(N) if '.' in f},'label lost',sum(o['label'] is not None and o['sim']<=.55 for o in A))

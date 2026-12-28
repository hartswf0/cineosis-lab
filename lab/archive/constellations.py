"""Rebuild visual groups from the archived shot vectors. Run from the repository checkout."""
import os, json, hashlib
from pathlib import Path
os.environ.update(OPENBLAS_NUM_THREADS="2", OMP_NUM_THREADS="2")
import numpy as np
root=Path(__file__).resolve().parent
spec=json.loads((root/'catalog.json').read_bytes())
data=json.loads((root/'records.json').read_bytes())
assert spec['revision']==data['revision']
rows=data['rows']
def matrix(p,n,h):
    f=root.parent/p
    if not f.exists() and os.environ.get('LAB_BASE'):f=Path(os.environ['LAB_BASE'])/p
    b=f.read_bytes()
    assert hashlib.sha256(b).hexdigest()==h
    return np.frombuffer(b,'i1').reshape(n,512)
def unit(x):
    return x/np.maximum(1e-7,np.linalg.norm(x,axis=1,keepdims=True))
def cluster(X,k):
    pos=[int((X@X.mean(0)).argmax())]
    sim=X@X[pos[0]]
    for i in range(1,k):
        a=int(sim.argmin());pos.append(a)
        sim=np.maximum(sim,X@X[a])
    means=X[pos]
    for _ in range(16):
        s=X@means.T
        assigned=s.argmax(1)
        # Never discard a rare cluster. Re-seed at the previous exemplar.
        means=unit(np.stack([X[assigned==j].mean(0) if (assigned==j).any() else means[j] for j in range(k)]))
    return means,assigned
def order(Z):
    # Traverse by visual proximity, then uncross jumps.
    p=[np.argmax(Z@Z.mean(0))]
    sim=Z@Z.T
    while len(p)<len(Z):p.append(max((j for j in range(len(Z)) if j not in p),key=lambda j:sim[p[-1],j]))
    for _ in range(4):
        for i in range(1,len(p)-2):
            for j in range(i+1,len(p)-1):
                a,b,c,d=p[i-1],p[i],p[j],p[j+1]
                if sim[a,c]+sim[b,d]>sim[a,b]+sim[c,d]+1e-6:p[i:j+1]=p[i:j+1][::-1]
    return p
vectors=unit(np.concatenate([matrix(p,n,h) for p,off,n,h in spec['matrices']]).astype('f'))
# Subtract the archive mean so that a typical monochrome stock is not the whole query.
X=unit(vectors-vectors.mean(0))
C,labels=cluster(X,120)
groups=[]
for i in order(C):
    ids=np.flatnonzero(labels==i)
    dist=X[ids]@C[i]
    ids=ids[np.argsort(-dist,kind='stable')]
    if not len(ids):continue
    primary=[];rest=[];seen=set()
    for a in ids:
        key=data['films'][rows[a][1]][0]
        (rest if key in seen else primary).append(int(a));seen.add(key)
    groups.append(primary+rest)
assert sorted(sum(groups,[]))==list(range(spec['n']))
out={'revision':spec['revision'],'groups':groups}
print(len(groups),sum(map(len,groups)),min(map(len,groups)),max(map(len,groups)))
import unicodedata
def fold(x):
    return ''.join(c for c in unicodedata.normalize('NFKD',x).lower() if not '\u0300'<=c<='\u036f')
def family(f):
    return f[8] if f[8] and (f[9] or 0)>=1 else fold(f[1])+'|'+str(f[2] or '')
films=data['films']
fam=np.unique([family(films[r[1]]) for r in rows],return_inverse=True)[1].tolist()
folder=np.unique([films[r[1]][0] for r in rows],return_inverse=True)[1].tolist()
# Precompute immediate neighbours for the wings. The browser can use these
# before loading the full matrices. Exclude duplicate films and source folders.
def relatives(k,s,count):
    found=[]
    mask=512
    while True:
        keys=np.argpartition(-s,mask-1)[:mask] if mask<len(s) else np.arange(len(s))
        visited={fam[k]};sources={folder[k]}
        for i in keys[np.lexsort((keys,-s[keys]))]:
            if fam[i] in visited or folder[i] in sources:continue
            found.append(int(i));visited.add(fam[i]);sources.add(folder[i])
            if len(found)==count:return found
        assert mask<len(s)
        mask*=4;found=[]
def cover(a):
    def cost(k):
        r=rows[k];s=films[r[1]];pd=s[7] and 'publicdomain' in s[7] and (s[9] or 0)>=1
        return a.index(k)+(0 if pd else 26)+(0 if r[9]>=0 else 10)+(0 if r[7]&1 else 1600)
    return min(a,key=cost)
out['covers']=[cover(a) for a in groups]
assert all(rows[k][7]&1 for k in out['covers'])
out['width']=32
assert len(rows)<65536
table=np.empty((len(rows),out['width']),dtype='<u2')
for first in range(0,len(rows),192):
    if first%3840==0:print(first,flush=True)
    batch=vectors[first:first+192]@vectors.T
    for j,s in enumerate(batch):table[first+j]=relatives(first+j,s,out['width'])
out['sha256']=hashlib.sha256(table.tobytes()).hexdigest()
table.tofile(root/'near.bin')
# A different, eligible shot is a doorway into an unavailable analysis.
# Keep the preview honest by pointing it at a real cross-film neighbour.
motion_keys={s[0] for s in json.loads((root/'motion.json').read_bytes())['tracks']}
links=np.empty((len(rows),2),dtype='<u2')
for col,pool in enumerate([[j for j,r in enumerate(rows) if r[0] in motion_keys],
                           [j for j,r in enumerate(rows) if r[9]>=0]]):
    ids=np.array(pool)
    subset=vectors[ids]
    for first in range(0,len(rows),384):
        batch=vectors[first:first+384]@subset.T
        for j,s in enumerate(batch):
            k=first+j
            while True:
                pos=s.argmax()
                i=pool[pos]
                if fam[i]!=fam[k] and folder[i]!=folder[k]:break
                s[pos]=-2
            links[k,col]=i
links.tofile(root/'bridge.bin')
out['bridgeSHA256']=hashlib.sha256(links.tobytes()).hexdigest()
(root/'groups.json').write_text(json.dumps(out,separators=(',',':'))+'\n')

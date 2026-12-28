"""Validate the shipped search coverage, neighbors and identity constraints offline."""
from pathlib import Path
from hashlib import sha256
import os,json,unicodedata
os.environ['OPENBLAS_NUM_THREADS']='2'
import numpy as np
a=Path(__file__).resolve().parent
def read(s):return json.loads((a/s).read_bytes())
def digest(s):return sha256((a/s).read_bytes()).hexdigest()
d=read('records.json');p=read('preview.json');g=read('groups.json');m=read('catalog.json')
assert g['revision']==p['revision']==d['revision']==m['revision']
assert m['recordsSHA256']==digest('records.json')
assert digest('near.bin')==g['sha256'] and digest('bridge.bin')==g['bridgeSHA256']
assert p['icaroSHA']==digest('../match/tune.bin')
rows=d['rows'];films=d['films'];N=m['n']
assert sorted([k for group in g['groups']for k in group])==list(range(N))
assert g['covers']==p['cover'] and len(g['covers'])==len(g['groups'])==120
assert all(k in ids and k in p['tiles']and len(ids)==n for k,ids,n in zip(g['covers'],g['groups'],p['groupSizes']))
def family(f):
 if f[8]and(f[9] or 0)>=1:return f[8]
 folded=''.join(c for c in unicodedata.normalize('NFKD',f[1]).lower() if not '\u0300'<=c<='\u036f')
 return folded+'|'+str(f[2]or '')
def index(f):return np.unique([f(films[r[1]]) for r in rows],return_inverse=True)[1]
near=np.fromfile(a/'near.bin','<u2').reshape(N,32)
alt=np.fromfile(a/'bridge.bin','<u2').reshape(N,2)
assert max(near.max(),alt.max())<N and list(near[p['seed']])==p['opening'][1:]
for attr in [index(family),index(lambda f:f[0])]:
 labels=attr[near]
 assert not np.any(attr[:,None]==labels)
 assert not np.any(attr[:,None]==attr[alt])
 assert np.all(np.diff(np.sort(labels,axis=1),axis=1)>0)
allowed={t[0]for t in read('motion.json')['tracks']}
assert all(rows[i][0] in allowed and rows[j][9]>=0 for i,j in alt)
ids=read('../match/index.json')['rows']
assert all(r[9]<0 or r[0]==ids[r[9]]['id']for r in rows)
def matrix(filename,n,h):
 f=a.parent/filename
 if not f.exists()and os.environ.get('LAB_BASE'):f=Path(os.environ['LAB_BASE'])/filename
 b=f.read_bytes()
 assert sha256(b).hexdigest()==h
 return np.frombuffer(b,'i1').reshape(n,512)
x=np.concatenate([matrix(f,n,h)for f,o,n,h in m['matrices']]).astype('f')
x/=np.linalg.norm(x,axis=1,keepdims=True)
families=index(family);folders=index(lambda f:f[0])
# Independent brute force with a small tolerance for tied scores.
checks=np.r_[p['seed'],np.random.default_rng(4921).choice(N,96,replace=False)]
for q,score in zip(checks,x[checks]@x.T):
 seen_f={families[q]};seen_d={folders[q]};v=[]
 for j in np.argsort(-score,kind='stable'):
  if families[j]in seen_f or folders[j]in seen_d:continue
  seen_f.add(families[j]);seen_d.add(folders[j]);v.append(j)
  if len(v)==32:break
 assert len(v)==32 and np.allclose(score[v],score[near[q]],rtol=0,atol=1e-6)
print(json.dumps(dict(shots=N,groups=len(g['groups']),neighborPairs=near.size,availableAlternatives=alt.size,recomputedQueries=len(checks),revision=g['revision'])))

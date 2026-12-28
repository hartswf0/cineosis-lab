"""Pack actual full-clip fields. First input uses Schism signals/<video SHA-256>.npz.
The second input uses per-ID sampled public domain clips from scan.py. Both hold
12 columns, see signals.py. Only measured data is written. Run after build.py.
"""
import json,sys,hashlib
from pathlib import Path
import numpy as np
out=Path(__file__).resolve().parent
meta=json.loads((out/'catalog.json').read_bytes())
rows=json.loads((out/'records.json').read_bytes())['rows']
match=json.loads((out.parent/'match/index.json').read_bytes())['rows']
src,more=map(Path,sys.argv[1:3])
tracks=[];parts=[]
# Reuse a published pack when the original 1,080 intermediate files are unavailable.
stored={}
if (src/'motion.json').is_file():
    prev=json.loads((src/'motion.json').read_bytes())
    prevdata=(src/'motion.bin').read_bytes()
    assert hashlib.sha256(prevdata).hexdigest()==prev['sha256']
    y=np.frombuffer(prevdata,'i1').reshape(-1,9)
    cur=0
    for ident,size,digest,phase,fps0 in prev['tracks']:
        stored[ident]=(digest,phase,fps0,y[cur:cur+size])
        cur+=size

for s in rows:
    i=s[0];n=s[9]
    if n>=0:
        assert i==match[n]['id']
        sha=match[n]['sha']
        if stored:
            digest,origin,fps,x=stored[i]
            assert digest==sha
            tracks.append([i,len(x),sha,origin,fps]);parts.append(x);continue
        d=np.load(src/(sha+'.npz'))
        fps=float(d['fps']);origin=0
    else:
        f=more/(i+'.npz')
        if not f.exists():continue
        d=np.load(f)
        if 'sha'not in d:continue
        sha=str(d['sha']);fps=float(d['fps']);origin=.5
    x=d['features'][:,3:].astype('f')
    assert x.shape[1]==9 and np.isfinite(x).all()
    if len(x)<7:continue
    parts.append(x);tracks.append([i,len(x),sha,origin,round(fps,6)])
x=np.concatenate(parts)
# Compress high velocities after retaining the sign. Match small movements above camera noise.
floor=np.array([.12,.20,.20,.15,.15,.08,.08,.16,.16],'f')
y=np.arcsinh(x/floor)
scale=np.maximum(.01,np.percentile(np.abs(y),99.85,axis=0)/120)
for a,b in [(1,2),(3,4),(5,6)]:scale[a]=scale[b]=max(scale[a],scale[b])
q=np.clip(np.rint(y/scale),-127,127).astype('i1')
if stored:
    scale=np.asarray(prev['scale']);floor=np.asarray(prev['floor'])
    q=np.concatenate([a if a.dtype==np.int8 else np.clip(np.rint(np.arcsinh(a/floor.astype('f'))/scale),-127,127).astype('i1')for a in parts])
q.tofile(out/'motion.bin')
assert len(set(t[0] for t in tracks))==len(tracks)
m=dict(revision=meta['revision'],rate=6,channels=9,fields=['change','edgeX','edgeY','centerMinusEdgeX','centerMinusEdgeY','rotation','expansion','edgeResidual','centerResidual'],format='signed int8 / asinh(value/floor) / scale',floor=floor.tolist(),scale=scale.tolist(),samples=len(x),windows=sum(max(0,t[1]-6)for t in tracks),clips=len(tracks),sha256=hashlib.sha256(q.tobytes()).hexdigest(),columns=['id','ticks','sourceSHA256','samplePhaseInTicks','fps'],tracks=tracks)
(out/'motion.json').write_text(json.dumps(m,separators=(',',':'))+'\n')
print(m['samples'],m['windows'],m['clips'])

"""Run inside a complete Cineosis Lab checkout. No network or decoder required."""
from pathlib import Path
from hashlib import sha256
import json,sys,collections
import numpy as np
p=Path(__file__).resolve().parent
lab=Path(sys.argv[1]) if len(sys.argv)>1 else p.parent
def read(path):return json.loads(path.read_bytes())
def digest(path):return sha256(path.read_bytes()).hexdigest()
m=read(p/'catalog.json');d=read(p/'records.json');motion=read(p/'motion.json')
assert digest(p/'records.json')==m['recordsSHA256']
ids=[s[0] for s in d['rows']]
assert m['revision']==motion['revision']==d['revision']==sha256('\n'.join(ids).encode()).hexdigest()
assert m['n']==len(ids)==len(set(ids))
assert set(ids)==set(read(lab/'aspect/video.json'))|{r['id'] for r in read(lab/'lab-data.json')['shots']}
for path,offset,count,h in m['matrices']:
    f=lab/path if 'supplement' not in path else p/'supplement.bin'
    assert digest(f)==h
    a=np.fromfile(f,dtype='i1').reshape(count,m['dimensions'])
    assert np.all(np.any(a!=0,axis=1))
    order=list(read(p/'supplement.json'))if 'supplement'in path else [r['id']for r in read(f.with_name('library.json'))['shots']]
    assert ids[offset:offset+count]==order
tracks=motion['tracks'];keys={r[0] for r in tracks}
assert len(keys)==len(tracks)==len({t[2]for t in tracks})==motion['clips']
assert keys.issubset(ids)
assert sum(t[1] for t in tracks)==motion['samples']
assert sum(t[1]-6 for t in tracks)==motion['windows']
assert digest(p/'motion.bin')==motion['sha256']
assert (p/'motion.bin').stat().st_size==motion['samples']*motion['channels']
mroot=p.parent/'match';rows=read(mroot/'index.json')['rows'];offsets=read(mroot/'offsets.json')
assert len(rows)==len(offsets)==m['match']
assert all(rows[s[9]]['id']==s[0] for s in d['rows']if s[9]>=0)
assert {s['id'] for s in rows}<=keys
pack=-1
for name,start,web,jpg in offsets:
    if name!=pack:
        if pack>=0:assert cursor==len(buf)
        buf=(mroot/'film'/f'{name}.bin').read_bytes();pack=name;cursor=0
    assert start==cursor and buf[start:start+4]==b'RIFF'and buf[start+web:start+web+2]==b'\xff\xd8'
    cursor+=web+jpg
assert cursor==len(buf)
assert read(mroot/'study.json')['sha256']==digest(mroot/'study.mp4')
for folder in 'HABC':
    dest=p.parent/'cut-lab'/folder
    idx=read(dest/'film.json')
    assert sum(f.stat().st_size for f in dest.glob('frames-*.bin'))==idx['index'][-1]
    assert sum(v['frames']for v in idx['events'])==idx['frames']
    assert len(idx['index'])==(sum(len(v['src']) for v in idx['events'])+7)//8+1
    chunks=sorted(dest.glob('frames-*.bin'),key=lambda x:int(x.stem[7:]))
    h=sha256()
    for f in chunks:h.update(f.read_bytes())
    assert h.hexdigest()==idx['proxy']
    assert digest(dest/'mix.wav')==idx['soundSHA256']
    assert all(a<b for a,b in zip(idx['index'],idx['index'][1:]))
valid=sum(bool(d['films'][s[1]][7]) for s in d['rows'])
print(json.dumps(dict(revision=m['revision'],shots=m['n'],sourceFolders=m['sources'],pictureVectors=len(ids),recordedLicense=valid,unlistedLicense=len(ids)-valid,motionTracks=len(keys),ticks=motion['samples'],windows=motion['windows'],matchStudies=len(rows),newTracks=len(keys)-len(rows),motionByGroup=dict(collections.Counter(m['groups'][r[8]]for r in d['rows']if r[0]in keys))),indent=2))

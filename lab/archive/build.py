"""Build Cineosis records from the public Lab, Markov, Odyssey and Aspect ledgers.
python archive/build.py --lab .   # run from lab/ with numpy installed
Retains public shot IDs. Check the binary row contract in catalog.json before shipping.
"""
import argparse, json, hashlib
from pathlib import Path
from collections import Counter
import numpy as np
def load(path):
    return json.loads(path.read_bytes())
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def write(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--lab',type=Path,default=Path(__file__).resolve().parent.parent)
    parser.add_argument('--dest',type=Path,default=Path(__file__).resolve().parent)
    p=parser.parse_args()
    root,out=p.lab,p.dest
    films=load(root/'aspect/sources.json')
    fmt=load(root/'aspect/wall.json')
    att=load(root/'attrib/sources.json')
    aspect=load(root/'aspect/video.json')
    full=load(root/'lab-data.json')
    core={s['id']:s for s in full['shots']}
    extras=load(out/'supplement.json')
    match={s['id']:i for i,s in enumerate(load(out.parent/'match/index.json')['rows'])}
    records=[];ids=set();sources=[];srcidx={};prefixes=[];prefixidx={};matrices=[];tv=[]
    cdn='https://pub-075ff01374c04555b51c9bc50f258b42.r2.dev/sources/'
    def append(s,kind):
        i=s['id']; assert i not in ids,i
        ids.add(i)
        lab=core.get(i,{})
        year=s.get('year')
        frame=fmt.get(i,[])
        if kind==4:
            folder=prefix='wg_';stem='';slug='wargames-1983';title='WarGames';key=folder
        else:
            url=s['video']; assert url.startswith(cdn)
            prefix,stem=url[len(cdn):].split('/clips/')
            folder=prefix.split('/')[0];slug=s.get('src');title=s['title']
            key=(folder,slug,title,year,frame[0] if frame else '')
            if prefix not in prefixidx:
                prefixidx[prefix]=len(prefixes);prefixes.append(prefix)
            if stem==i+'.mp4':stem=''
            elif stem==i+'/source-clip.mp4':stem='*'
            else:assert stem.endswith('.mp4');stem=stem[:-4]
        if key not in srcidx:
            a=att.get(folder,{})
            srcidx[key]=len(sources)
            sources.append([folder,title,year,slug,frame[0]if frame else '',frame[5]if len(frame)>5 else None,a.get('creator'),a.get('license'),a.get('url'),a.get('conf'),a.get('found'),a.get('found_year')])
        t=lab.get('thumb','')
        local=bool(t and t=='thumbs/'+i+'.jpg')
        clip=lab.get('clip')=='clips/'+i+'.mp4'
        if lab.get('clip') and not clip:print('nonstandard clip',i,lab['clip'])
        flags=int(local)+int(clip)*2+4*int(bool(lab.get('wygwyl')))+8*int(bool(lab.get('signs')))
        tags=' '.join(v['label'] for v in (lab.get('subjects')or[])[:2])
        detail=lab.get('title','')if kind==4 else tags
        records.append([i,srcidx[key],s.get('st'),s.get('dur'),s.get('in'),prefixidx.get(prefix,-1),stem,flags,kind,match.get(i,-1),detail])
        if kind!=4:
            thumb=url.replace('/source-clip.mp4','/clip-thumbnail.jpg')if url.endswith('/source-clip.mp4')else url.replace('/clips/','/thumbnails/').replace('.mp4','.jpg')
            if s.get('thumb','').startswith('https:') and s['thumb']!=thumb:
                tv.append([len(records)-1,s['thumb']])
    vectors=[]
    for d in ('markov','odyssey/all'):
        j=load(root/d/'library.json'); data=root/d/'emb.bin'
        assert j['model']=='ViT-B-32 openai' and j['dim']==512
        assert j['n']==len(j['shots'])==data.stat().st_size//512
        matrices.append([d+'/emb.bin',len(records),j['n'],sha(data)])
        for s in j['shots']:append(s,2 if d.startswith('odyssey')else int(s['kind']=='presence'))
        vectors.append(np.fromfile(data,dtype='i1').reshape(-1,512))
    matrices.append(['archive/supplement.bin',len(records),len(extras),sha(out/'supplement.bin')])
    vectors.append(np.fromfile(out/'supplement.bin',dtype='i1').reshape(-1,512))
    for i in extras:
        if i in core:
            s=core[i];append(dict(id=i,st=s['start'],dur=round(s['end']-s['start'],4),year=s['year']),4)
        else:
            rel,moment=aspect[i];a=films[rel.split('/')[1]]
            append(dict(id=i,video=cdn+rel[len('sources/'):],title=a['title'],year=a.get('year'),**{'in':moment}),3)
    assert set(core)|set(aspect)==ids and match.keys()<=ids
    assert len(records)==sum(len(x)for x in vectors)
    v=np.concatenate(vectors).astype('f')
    norm=np.linalg.norm(v,axis=1);assert np.all(norm>0)
    v/=norm[:,None]
    # Give new points positions relative to the existing map, preserving every old coordinate.
    anchors=np.array([k for k,s in enumerate(records)if s[0]in core and core[s[0]].get('xy') and s[8]!=4])
    targets=np.array([k for k,s in enumerate(records)if s[0]not in core])
    rng=np.random.default_rng(22)
    take=rng.choice(anchors,min(len(anchors),4096),replace=False)
    px=np.array([core[records[k][0]]['xy']for k in take])
    for start in range(0,len(targets),400):
        g=targets[start:start+400]; z=v[g]@v[take].T
        top=np.argpartition(-z,3,axis=1)[:,:3]
        zz=np.take_along_axis(z,top,axis=1);w=np.exp(50*(zz-zz.max(axis=1,keepdims=True)));w/=w.sum(axis=1,keepdims=True)
        pred=np.sum(px[top]*w[...,None],axis=1)+rng.uniform(-.003,.003,(len(g),2))
        for k,xy in zip(g,pred):records[k].append([round(float(a),4)for a in np.clip(xy,0,1)])
    counts=Counter(r[8]for r in records)
    meta=dict(schema=1,model='OpenAI CLIP ViT-B/32',dimensions=512,cdn=cdn,n=len(records),sources=len(set(s[0]for s in sources)),groups=['Cineosis','Presence','Odyssey','Aspect','WarGames'],counts=[counts[i]for i in range(5)],matrices=matrices,match=len(match),revision=hashlib.sha256('\n'.join(r[0]for r in records).encode()).hexdigest(),sourceFields='folder title year slug genre director creator license attribution confidence found foundYear'.split(),fields='id source start duration moment prefix file flags collection match terms mapXY'.split())
    body=dict(schema=1,revision=meta['revision'],prefixes=prefixes,films=sources,rows=records,thumbs=tv)
    write(out/'records.json',body)
    meta['recordsSHA256']=sha(out/'records.json')
    write(out/'catalog.json',meta)
    print(meta['counts'],meta['n'],meta['sources'],'thumbnail exceptions',len(tv),'norm range',float(norm.min()),float(norm.max()))
if __name__=='__main__':main()

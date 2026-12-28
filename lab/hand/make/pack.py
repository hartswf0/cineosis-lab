import json,numpy as np,base64,os,glob,sys
SZ=int(sys.argv[1]) if len(sys.argv)>1 else 6
J=json.load(open('site/shots.json'));P=np.array([s['path'] for s in J]);Q=P-P.mean(1,keepdims=True);Q/=np.sqrt((Q**2).sum(2).mean(1))[:,None,None];V=np.diff(Q,axis=1)
D=np.linalg.norm(Q[:,None]-Q[None],axis=3).mean(2)+1.1*np.linalg.norm(V[:,None]-V[None],axis=3).mean(2);left=set(range(len(J)));k=0;os.makedirs('site/p',exist_ok=True)
for f in glob.glob('site/p/*.json'):os.remove(f)
ix={s['id']:n for n,s in enumerate(J)};groups=[]
while left:
    seed=max(left,key=lambda a:np.sort(D[a])[8]);g=[seed];left.remove(seed)
    for j in np.argsort(D[seed]):
        if j in left and len(g)<SZ:g.append(int(j));left.remove(j)
    groups.append(g)
for k,g in enumerate(groups):
    for j in g:J[j]['pack']=k
    json.dump({J[j]['id']:base64.b64encode(open(f"clips/{J[j]['id']}.mp4",'rb').read()).decode() for j in g},open(f'site/p/{k:02d}.json','w'))
open('site/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in J)+'\n]')
z=[os.path.getsize(f) for f in glob.glob('site/p/*')];print(len(groups),'packs, biggest',max(z)//1000,'KB, all',sum(z)//10**6,'MB')

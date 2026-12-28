# opening: one line, three unlike things
import json,numpy as np
J=json.load(open('site/shots.json'));P=np.array([s['path'] for s in J]);Q=P-P.mean(1,keepdims=True);Q/=np.sqrt((Q**2).sum(2).mean(1))[:,None,None];V=np.diff(Q,axis=1)
ix={s['id']:k for k,s in enumerate(J)}
for s in J:s.pop('first',None)
for seed in(0,28,38,15,411,223,302):
    if seed not in ix:continue
    k=ix[seed];d=np.linalg.norm(Q-Q[k],axis=2).mean(1)+1.1*np.linalg.norm(V-V[k],axis=2).mean(1);o=[seed];fs={J[k]['film']}
    for j in np.argsort(d):
        if J[j]['film'] in fs:continue
        fs.add(J[j]['film']);o.append(J[j]['id']);print(seed,J[j]['id'],round(d[j],2),J[j]['title'][:40])
        if len(o)==4:break
    if sorted(d[[ix[a] for a in o]])[-1]<.8:J[k]['first']=o
open('site/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in J)+'\n]');print([s['first'] for s in J if 'first' in s])

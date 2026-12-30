import json,collections,numpy as np,re
O=json.load(open('order.json'));C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'));R=[json.load(open(f'rev_{k}.json')) for k in 'ABCD']
for r in R:print(len(r['sheets']),r['sheets'][0],r['sheets'][-1],len(r['drop']),len(r['wrong']),len(r['add']))
drop={int(k) for r in R for k in r['drop']};wrong={int(k) for r in R for k in r['wrong']};add={int(k):v for r in R for k,v in r['add'].items()}
print(collections.Counter(re.split(r'[,;(]',str(v).lower())[0][:22] for r in R for v in r['drop'].values()).most_common(14))
z=[np.load(f'te{k}.npz') for k in range(4)];E={str(i):e for q in z for i,e in zip(q['I'],q['E'])}
lab={};L=[];gr=0
for n,o in enumerate(O):
    if n in drop:continue
    y=o[3] or 0
    if re.search(r'graduat|commencement|high school|Belmont Historical|yearbook|class of',o[2] or '',re.I) and (y>=1980 or not y):gr+=1;continue
    w=add.get(n) or (None if n in wrong or o[1]=='OTHER' else o[1]);lab[o[0]]=w;L.append(n)
print('left',len(L),'graduation',gr)
V=np.array([E[O[n][0]] for n in L]);S=V@V.T;np.fill_diagonal(S,0);per=collections.Counter(C[O[n][0]]['sourceSlug'] for n in L);alive=np.ones(len(L),bool);NEED=3618
# take out the ones most like another, least useful first, never a film's last shot
s=lambda k:C[O[L[k]][0]]['sourceSlug']
while alive.sum()>NEED:
    m=S[:,alive].max(1)+.03*np.array([0 if lab[O[n][0]] else 1 for n in L]);m[~alive]=-9;m[[k for k in range(len(L)) if per[s(k)]<2]]=-9;c=0
    for k in np.argsort(-m):
        if c>=15 or m[k]<0 or alive.sum()<=NEED:break
        if per[s(k)]>1:alive[k]=False;per[s(k)]-=1;c+=1
F=[O[n] for k,n in enumerate(L) if alive[k]];json.dump([[f[0],lab[f[0]],f[2],f[3]] for f in F],open('final.json','w'))
print(len(F),'films',len({C[f[0]]['sourceSlug'] for f in F}),collections.Counter(lab[f[0]] for f in F).most_common(50))

import json,collections,numpy as np,re
O=json.load(open('order.json'));C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'));R=[json.load(open(f'rev_{k}.json')) for k in 'ABCDEF']
print([(len(r['sheets']),len(r['drop']),len(r['wrong']),len(r['add'])) for r in R]);sh=sorted(int(re.sub(r'\D','',str(x))) for r in R for x in r['sheets']);assert sh==list(range(76)),sh
drop={int(k) for r in R for k in r['drop']};wrong={int(k) for r in R for k in r['wrong']};add={int(k):v for r in R for k,v in r['add'].items()}
# titles the reviewers asked to have out everywhere
T=re.compile(r"Belmont High School Gr|graduat|commencement|THE PHOTOGRAPHER|Who's Out There|Under Western Stars",re.I)
z=[np.load(f'te{k}.npz') for k in range(4)];E={str(i):e for q in z for i,e in zip(q['I'],q['E'])};L=[];cut=collections.Counter()
for n,o in enumerate(O):
    if n in drop:cut['reviewer']+=1;continue
    if T.search(o[2] or '') and (o[3] or 2000)>=1935 :cut['title']+=1;continue
    w=add.get(n) or (None if n in wrong or o[1]=='OTHER' else o[1]);L.append([n,w])
L.sort(key=lambda q:q[1] is None);keep=[];V=np.zeros((len(L),512),np.float32);k=0
for n,w in L:
    e=E[O[n][0]]
    if k and (V[:k]@e).max()>.93:cut['twin']+=1;continue
    V[k]=e;k+=1;keep.append([O[n][0],w,O[n][2],O[n][3]])
json.dump(keep,open('final.json','w'));print(len(keep),cut,'films',len({C[x[0]]['sourceSlug'] for x in keep}),collections.Counter(x[1] for x in keep).most_common(50))

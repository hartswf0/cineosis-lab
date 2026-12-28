import json,re
R=re.compile(r"JFK EXHIBIT|crematorium|Joodsche invalide|^Cancer|^World Trade Center|^All My Babies")
J=json.load(open('site/shots.json'));K=[s for s in J if not R.search(s['title'])];ids={s['id'] for s in K};gone=[s['id'] for s in J if s['id'] not in ids]
print(len(J),'->',len(K),'films',len({s['film'] for s in K}),'gone',gone);print('first refs broken',[ (s['id'],s['first']) for s in K if s.get('first') and str(s['first'])!='None' and any(str(g) in re.findall(r'\d+',str(s['first'])) for g in gone)][:4])
for d in('site','three'):open(d+'/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in K)+'\n]')
for d in('site','three'):
    for i in range(61):
        p=f'{d}/p/{i:02d}.json';o=json.load(open(p));n={k:v for k,v in o.items() if int(k) in ids}
        if len(n)!=len(o):json.dump(n,open(p,'w'))

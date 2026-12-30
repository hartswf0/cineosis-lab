import json,re,collections,numpy as np,sys,gzip,onnxruntime as ort,os
os.chdir('/tmp/claude-0/s/267548595198/scratchpad/br');S='../';L='/home/user/cineosis-lab/lab/'
C=json.load(open(L+'cache/corpus.json'));A=json.load(open(L+'cache/analysis.json'));E=np.load(L+'cache/emb.npy');I=json.load(open(L+'cache/emb_ids.json'));at={i:k for k,i in enumerate(I)}
t=np.load('t.npz');T,N=t['T'],list(t['N']);G=np.load('e.npz')['E'];ids=json.load(open(S+'game/ids.json'))
src=open('words.py').read();src=src[:src.index("V='''")];ns={};exec(src,ns);tok=ns['tok']
BADW='a dead body|blood and an injury|a surgery operation|a naked person|a nazi swastika flag|a hanging or execution|people in blackface|a person being beaten|a mushroom cloud|a blank grey screen|a black screen|a countdown film leader|a blurry smeared picture|text and credits on screen|a politician giving a speech|a news conference|scratched damaged film'.split('|')
if not os.path.exists('bad.npy'):
    s=ort.InferenceSession('../clip.onnx');B=[]
    for q in BADW:
        e=0
        for f in('a photo of %s','an old film of %s'):
            k=tok(f%q);r=s.run(['text_embeds'],{'pixel_values':np.zeros((1,3,224,224),np.float32),'input_ids':np.array([k]),'attention_mask':np.ones((1,len(k)),np.int64)})[0][0];e=e+r/np.linalg.norm(r)
        B.append(e/np.linalg.norm(e))
    np.save('bad.npy',np.array(B))
B=np.load('bad.npy');Q=E@T.T;QB=E@B.T
print('check words',[(N[Q[at[i]].argmax()],C[i]['sourceTitle'][:30]) for i in I[::1500]])
if 'look' in sys.argv:
    for j,w in enumerate(BADW):print(w,np.percentile(QB[:,j],[50,95,99,99.8]).round(3),[C[I[k]]['sourceTitle'][:28] for k in np.argsort(-QB[:,j])[:5]])
AS=re.compile(r"JFK|kennedy|assassin|crematori|invalide|cancer|World Trade Center|All My Babies|\biraq|afghan|holocaust|concentration|atroc|nazi|hitler|nurember|execut|autops|suicid|lynch|\bdead\b|death|war crime|hiroshima|nagasaki|atomic|nuclear (test|weapon)|h-bomb|surgery|surgical|childbirth|birth of|abortion|venereal|syphilis|\brape|slaughter|casualt|wound|epileps|mental hosp|leper|leprosy|9/11|september 11|vietnam|ku klux|minstrel|blackface|refugee|famine|massacre|president|reagan|nixon|\bbush\b|clinton|obama|trump|biden|congress|hearing|press conference|briefing|secretary|senat|inaugur|governor|interview|oral history|address to|speech|remarks|testimony|terror|combat|battle|killed|prison|relocation|internment|segregat|riot|eugenic|electrocut|abuse|drug|narcotic|sex\b|sexual|nude|nudis|burlesque|striptease|wargames|disaster|crash|accident|earthquake|victim|bodies|burial|funeral",re.I)
stop=collections.Counter();c=[]
fam=collections.defaultdict(list)
for i in ids:
    if i in C:fam[C[i]['sourceSlug']].append(C[i]['startSeconds'])
FO={x['id']:x for v in json.load(open(S+'work/forage.json')).values() for x in v}
for i in ids:
    if i not in C and i in FO:fam[FO[i]['sourceSlug']].append(FO[i]['startSeconds'])
top=Q.argmax(1);have=set(ids);old=set(fam)
for i,x in C.items():
    k=at[i];a=A[i];y=x['sourceYear'] or 0;d=x['endSeconds']-x['startSeconds'];w=N[top[k]]
    why='have' if i in have else 'topic' if AS.search((x['sourceTitle'] or '')+' '+x['sourceSlug'].replace('-',' ')) else 'short' if d<2.6 else 'dark' if a['lum']<.07 or a['lum']>.93 else 'title' if w=='LETTERS' or QB[k,13]>.29 else 'speaker' if w in('PODIUM','INTERVIEW') or QB[k,14:16].max()>.27 and (y>1955 or not y) else 'near' if any(abs(s-x['startSeconds'])<12 for s in fam[x['sourceSlug']]) else ''
    if not why:
        for j,h in ((0,.275),(1,.27),(2,.275),(3,.275),(4,.27),(5,.265),(6,.27),(7,.27),(8,.28),(9,.275),(10,.27),(11,.28),(12,.28)):
            if QB[k,j]>h:why='pic:'+BADW[j];break
    stop[why or 'ok']+=1
    if not why:c.append(i)
print(stop,'films ok',len({C[i]['sourceSlug'] for i in c}))
# order: how plainly it shows one thing, colour, faces, animals, the years we lack
K=np.array([at[i] for i in c]);Z=(Q[K]-Q.mean(0))/Q.std(0);best=Z.max(1);wb=Z.argmax(1);want={'FACE':.8,'BABY':.5,'KIDS':.4,'DOG':.7,'CAT':.8,'HORSE':.6,'COW':.4,'BIRD':.6,'BEAR':.6,'SHEEP':.5,'PIG':.6,'FISH':.6,'CAR':.3,'TRAIN':.4,'PLANE':.3,'BOAT':.3,'PHONE':.5,'CLOCK':.6,'DANCE':.5,'COUPLE':.6,'FLOWERS':.5,'EYE':.8,'HANDS':.4,'BRIDGE':.4,'CHART':-1.2,'MAP':-1,'SIGN':-.5,'CROWD':-.2,'DOCTOR':-.2,'SOLDIERS':-.6,'GUN':-1.2,'INTERVIEW':-2,'PODIUM':-2,'LETTERS':-2}
sc=np.array([best[n]*.5+want.get(N[wb[n]],0)+min(A[i]['sat'],.5)*1.2+(.5 if 1970<=(C[i]['sourceYear'] or 0)<1990 else 0)+(.3 if A[i]['lum']>.2 else 0) for n,i in enumerate(c)])
V=E[K]/np.linalg.norm(E[K],axis=1,keepdims=True);gm=(V@G.T).max(1);PER=collections.Counter();pick=[];P=np.zeros((0,512),np.float32);times=collections.defaultdict(list,{k:list(v) for k,v in fam.items()})
order=np.argsort(-sc);want_n=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 4300;taken=np.zeros(len(c),bool);buf=np.zeros((want_n+50,512),np.float32);n=0
for cap in(1,2,3,4,5,6,8):
    for new in(True,False):
        for q in order:
            if n>=want_n:break
            x=C[c[q]];s=x['sourceSlug']
            if taken[q] or (s not in old)!=new or PER[s]>=cap or gm[q]>.93 or any(abs(u-x['startSeconds'])<15 for u in times[s]):continue
            if n and (buf[:n]@V[q]).max()>.92:continue
            taken[q]=True;buf[n]=V[q];n+=1;PER[s]+=1;times[s].append(x['startSeconds']);pick.append(c[q])
    print('cap',cap,n,len(PER))
json.dump(pick,open('../grow/pick.json','w'));print('new films',sum(s not in old for s in PER),'words',collections.Counter(N[Q[at[i]].argmax()] for i in pick).most_common(30));print('thumb here',sum(os.path.exists(L+'thumbs/'+i+'.jpg') for i in pick))
print(sorted(collections.Counter((C[i]['sourceYear'] or 0)//10*10 for i in pick).items()))

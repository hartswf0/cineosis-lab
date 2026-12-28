import json,os,subprocess,urllib.request,re,time,sys
from concurrent.futures import ThreadPoolExecutor
SP='/tmp/claude-0/s/267548595198/scratchpad/'
s=open(SP+'more/get.py').read();AS=re.compile(re.search(r'AS=re.compile\(r"(.*?)",re.I\)',s).group(1)+'|exhibit 1',re.I)
D=json.load(open('ask.json'));R=json.load(open(SP+'work/rights.json'));have={x[0] for x in json.load(open(SP+'any2/order.json'))}|{c['id'] for c in json.load(open(SP+'more/picked.json'))}|{c['id'] for c in json.load(open(SP+'love/picked.json'))}
def rights(s):
    try:t=urllib.request.urlopen(urllib.request.Request('https://www.movingimagearchive.com/sources/'+s,headers={'user-agent':'archive-study'}),timeout=60).read().decode('utf8','replace').replace('\\"','"')
    except Exception:return {}
    i=t.rfind('"metadata":{"');m={}
    if i>0:
        for k,v in re.findall(r'"(\w+)":"((?:[^"\\]|\\.)*)"',t[i:i+4000]):m.setdefault(k,v)
    return m
C={}
for q,r in D.items():
    for c in (r or {}).get('clips',[]):
        if c['id'] not in have and not AS.search(c['sourceTitle'] or c['sourceSlug']) and c['durationSeconds']>1.5:C.setdefault(c['id'],{**c,'q':q})
nr=[s for s in {c['sourceSlug'] for c in C.values()} if s not in R]
with ThreadPoolExecutor(4) as e:
    for s,m in zip(nr,e.map(rights,nr)):R[s]=m
json.dump(R,open(SP+'work/rights.json','w'))
P=[c for c in C.values() if R.get(c['sourceSlug'],{}).get('public_domain_status')=='public_domain'];json.dump(P,open('picked.json','w'));print(len(C),'new;',len(nr),'rights looked up;',len(P),'public domain',flush=True)
def g(c):
    i=c['id'];o=f'v/{i}.mp4'
    if os.path.exists(o):return 1
    off=max(0,min((c.get('matchTimestampSeconds') or c['startSeconds'])-c['startSeconds']-2.5,c['durationSeconds']-6))
    for t in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(c['videoUrl'],headers={'user-agent':'archive-study'}),timeout=60) as r,open('raw/'+i,'wb') as f:
                while (b:=r.read(1<<20)):f.write(b)
            subprocess.run(['ffmpeg','-v','error','-y','-ss',str(off),'-t','6.5','-i','raw/'+i,'-an','-vf',"scale=-2:'min(480,ih)',format=yuv420p",'-fpsmax','25','-c:v','libx264','-preset','veryfast','-crf','20','-threads','1','-f','mp4',f'raw/{i}.t'],check=True,timeout=120);os.rename(f'raw/{i}.t',o);os.remove('raw/'+i);return 1
        except Exception as e:time.sleep(2);er=repr(e)[:80]
    print('fail',i,er,flush=True);return 0
t=time.time();n=0
with ThreadPoolExecutor(6) as e:
    for k,r in enumerate(e.map(g,P)):
        n+=r
        if k%40==0:print(k,n,round(time.time()-t),flush=True)
print('done',n)

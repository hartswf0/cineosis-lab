"""Up to two more shots a film, public domain only. Keep a short 480-line working copy, then drop the download."""
import json,os,subprocess,urllib.request,re,time,collections
from concurrent.futures import ThreadPoolExecutor
SP='/tmp/claude-0/s/267548595198/scratchpad/'
R=json.load(open(SP+'work/rights.json'));F=json.load(open(SP+'work/forage.json'));have=set(json.load(open(SP+'hand/ids.json')));C={}
AS=re.compile(r"JFK|assassin|crematori|invalide|cancer|World Trade Center|All My Babies|\biraq\b|holocaust|concentration|atroc|nazi|nurember|execut|autops|suicid|lynch|dead|death|war crime|hiroshima|nagasaki|atomic bomb|surgery|surgical|childbirth|abortion|venereal|syphilis|rape|slaughter|casualt|wound|epileps|mental hosp|leper|leprosy|9/11|september 11|vietnam|ku klux|minstrel|blackface|birth of|refugee|famine|massacre",re.I)
for v in F.values():
    for c in v:
        if c['id'] not in have and R.get(c['sourceSlug'],{}).get('public_domain_status')=='public_domain' and not AS.search(c['sourceTitle'] or c['sourceSlug']) and c['durationSeconds']>2.5:
            o=C.get(c['id']); 
            if not o or c['score']>o['score']:C[c['id']]=c
by=collections.defaultdict(list)
for c in C.values():by[c['sourceSlug']].append(c)
P=[]
for s,v in by.items():
    v.sort(key=lambda c:-c['score']);a=v[0];P.append(a);b=[c for c in v[1:] if abs(c['startSeconds']-a['startSeconds'])>40]
    if b:P.append(b[0])
json.dump(P,open('picked.json','w'));print(len(P),'shots',len(by),'films',flush=True)
def g(c):
    i=c['id'];o=f'v/{i}.mp4'
    if os.path.exists(o):return 1
    for t in range(3):
        try:
            q=urllib.request.Request(c['videoUrl'],headers={'user-agent':'archive-study'})
            with urllib.request.urlopen(q,timeout=60) as r,open(f'raw/{i}','wb') as f:
                while (b:=r.read(1<<20)):f.write(b)
            subprocess.run(['ffmpeg','-v','error','-y','-t','6.5','-i',f'raw/{i}','-an','-vf',"scale=-2:'min(480,ih)',format=yuv420p",'-fpsmax','25','-c:v','libx264','-preset','veryfast','-crf','20','-threads','1','-f','mp4',f'raw/{i}.t'],check=True,timeout=120);os.rename(f'raw/{i}.t',o);os.remove(f'raw/{i}');return 1
        except Exception as e:err=repr(e)[:90];time.sleep(2)
    print('fail',i,err,flush=True);return 0
if __name__=='__main__':
    t=time.time();n=0
    with ThreadPoolExecutor(8) as e:
        for k,r in enumerate(e.map(g,P)):
            n+=r
            if k%50==0:print(k,n,round(time.time()-t),flush=True)
    print('done',n)

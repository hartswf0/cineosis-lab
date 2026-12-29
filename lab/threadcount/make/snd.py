"""The sound that belongs to each clip: same first seconds of the same shot. Mono mp3. Films that never had any stay without."""
import json,os,subprocess,re,glob
from concurrent.futures import ThreadPoolExecutor
import sys;SP=sys.argv[1]+'/'
def walk(x):
    if isinstance(x,dict):
        i=x.get('id') or x.get('clipId');v=next((q for k,q in x.items() if isinstance(q,str) and q.startswith('http') and q.endswith('.mp4')),None)
        if i and v:X.setdefault(i,v)
        for q in x.values():walk(q)
    elif isinstance(x,list):
        for q in x:walk(q)
for f in('work/j_all.json',):walk(json.load(open(SP+f)))
if len(X)<100:
    for m in re.finditer(r'https://[^"\s]+/([0-9a-f-]{36})\.mp4',open('/home/user/cineosis-lab/lab/lab-data.json').read()):X.setdefault(m[1],m[0])
LAB=re.search(r"LAB\s*=\s*(.+)",open(SP+'any/track.py').read())
def has(f):return 'audio' in subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type','-of','csv=p=0',f],capture_output=True,text=True,timeout=40).stdout
def one(n):
    o=f'snd/{n}.mp3'
    if os.path.exists(o) or os.path.exists(o+'.no'):return
    i=ids[n];c=[f for f in(SP+'media/'+i+'.mp4',) if os.path.exists(f)]+[u for u in(U[n] or X.get(i),) if u]
    D=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','-'],input=open(f'site/v/{n}.bin','rb').read(),capture_output=True).stdout or 5.6)
    why='no source'
    for s in c:
        for k in range(3):
            try:
                if not has(s):why='silent';break
                r=subprocess.run(['ffmpeg','-v','error','-y','-t',f'{min(D+.1,9):.2f}','-i',s,'-vn','-ac','1','-ar','32000','-b:a','40k','-map_metadata','-1','-f','mp3',o+'.t'],capture_output=True,text=True,timeout=60)
                if r.returncode==0 and os.path.getsize(o+'.t')>2000:os.rename(o+'.t',o);return
                why='err '+r.stderr[:80]
            except Exception as e:why='err '+repr(e)[:80]
        
    open(o+('.no' if why=='silent' else '.err'),'w').write(why)
import time;T=time.time()
with ThreadPoolExecutor(12) as e:list(e.map(one,range(len(ids))))
print('done',len(glob.glob('snd/*.mp3')),'sound',len(glob.glob('snd/*.no')),'none',len(glob.glob('snd/*.err')),'errors',time.time()-T)

"""Each picked shot: its first 6.5 seconds at 480 lines with sound, small working copy. Polite: 5 at a time, waits when told to."""
import json,os,subprocess,time,threading,sys
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/grow/';C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'));P=[o[0] for o in json.load(open(S+'final.json'))];os.makedirs(S+'raw',exist_ok=True);bad={};n=0;t0=time.time()
def g(i):
    global n
    o=S+'raw/'+i+'.mp4'
    if os.path.exists(o) or os.path.exists(S+'out/'+i+'.pkl'):n+=1;return
    if os.statvfs(S).f_bavail*4096<5e8:bad[i]='disk';return
    d=C[i]['endSeconds']-C[i]['startSeconds'];ss=max(0,min(d/2-2,d-6.3))
    for k in range(4):
        r=subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-user_agent','archive-study','-ss',f'{ss:.2f}','-t','6.5','-i',C[i]['videoUrl'],'-map','0:v:0','-map','0:a:0?','-vf',"scale=-2:'min(480,ih)',format=yuv420p",'-fpsmax','25','-c:v','libx264','-preset','veryfast','-crf','23','-threads','1','-c:a','aac','-b:a','64k','-ac','1','-f','mp4',o+'.t'],capture_output=True,text=True,timeout=150)
        if r.returncode==0 and os.path.getsize(o+'.t')>4000:os.rename(o+'.t',o);n+=1;break
        bad[i]=r.stderr[-120:];time.sleep(5*(k+1)+(20 if '429' in r.stderr else 0))
    else:return
    bad.pop(i,None)
def f(i):
    try:g(i)
    except Exception as e:bad[i]=repr(e)[:90]
    if n%200==0:print(n,len(bad),round(time.time()-t0),flush=True)
with ThreadPoolExecutor(6) as e:list(e.map(f,P))
json.dump(bad,open(S+'bad.json','w'));print('done',n,len(bad),round(time.time()-t0),list(bad.items())[:3])

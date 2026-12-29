import json,subprocess,numpy as np,os
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';F=json.load(open(S+'game/site/films.json'))['films'];R=json.load(open(S+'game/res.json'));L=json.load(open(S+'ad/same.json'));os.makedirs(S+'ad/fix',exist_ok=True)
def fr(src,data=None,T=6):
    r=subprocess.run(['ffmpeg']+(['-nostdin'] if data is None else [])+['-v','error','-t',str(T),'-i',src,'-vf','fps=10,scale=32:24,format=gray','-f','rawvideo','-'],input=data,capture_output=True,timeout=280);a=np.frombuffer(r.stdout,np.uint8).reshape(-1,768).astype(np.float32);a=a-a.mean(1,keepdims=True);return a/(np.linalg.norm(a,axis=1,keepdims=True)+20)
def f(n):
    try:
        r=R[str(n)];a=fr('pipe:0',open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]),4)[::2];b=fr(r[4],None,400)
        s=[(float((a[:min(len(a),(len(b)-o+1)//2)]*b[o:o+2*len(a):2][:len(a)]).sum(1).mean()),o) for o in range(0,max(1,len(b)-10))];q,o=max(s);D=len(open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0])) and 5.7
        out=S+f'ad/fix/{n}.mp3';subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',f'{o/10:.1f}','-t','5.7','-i',r[4],'-vn','-ac','1','-ar','32000','-b:a','40k','-map_metadata','-1',out],timeout=100);return n,round(q,3),o/10,round(s[0][0],3)
    except Exception as e:return n,-1,repr(e)[:60],0
bad=[x[0] for x in L if len(x)>2 and x[1] is not None and not(x[1]>=.9)]
with ThreadPoolExecutor(5) as e:Q=list(e.map(f,bad))
json.dump(Q,open(S+'ad/offs.json','w'));print(len(bad),'found',sum(q[1]>.85 for q in Q),'weak',[q for q in Q if q[1]<=.85])

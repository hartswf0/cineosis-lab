import json,subprocess,numpy as np,cv2,os
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';F=json.load(open(S+'game/site/films.json'))['films'];R=json.load(open(S+'game/res.json'))
def fr(src,data=None):
    r=subprocess.run(['ffmpeg','-nostdin' if data is None else '-hide_banner','-v','error','-t','6','-i',src,'-vf','fps=2,scale=32:24,format=gray','-frames:v','10','-f','rawvideo','-'],input=data,capture_output=True,timeout=60);return np.frombuffer(r.stdout,np.uint8).reshape(-1,768).astype(float)
def f(n):
    try:
        r=R.get(str(n))
        if not r:return n,None
        a=fr('pipe:0',open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]));b=fr(r[4]);k=min(len(a),len(b));return n,float(np.median([np.corrcoef(a[i],b[i])[0,1] for i in range(k)])),len(a)
    except Exception as e:return n,None
with ThreadPoolExecutor(20) as e:L=list(e.map(f,range(len(F))))
json.dump(L,open(S+'ad/same.json','w'));v=[x for x in L if x[1] is not None and x[1]==x[1]];bad=[x for x in v if x[1]<.6];print(len(v),'checked; mismatched',len(bad),bad[:20],'| none',len(L)-len(v))

"""One raw shot -> clip (288 lines, 5.6 s), one still, its edges and tones, its sound, its faces. Same settings as the shots already in the game."""
import sys,os,json,subprocess,pickle,time,numpy as np,cv2
S='/tmp/claude-0/s/267548595198/scratchpad/';sys.path[:0]=['/home/user/cineosis-lab/lab/find/make']
from concurrent.futures import ProcessPoolExecutor
import types;tr=types.ModuleType('track');tr.path=lambda i:S+'grow/raw/'+i+'.mp4';sys.modules['track']=tr
from edges import cells,box
import faces2
O=S+'grow/out/';os.makedirs(O,exist_ok=True)
def webp(g):return cv2.imencode('.webp',cv2.resize(g,(int(round(g.shape[1]*180/g.shape[0])),180),interpolation=3),[cv2.IMWRITE_WEBP_QUALITY,46])[1].tobytes()
def init():faces2.init();faces2.M=S
def one(i):
    o=O+i+'.pkl'
    if os.path.exists(o):return 1
    p=S+'grow/raw/'+i+'.mp4'
    if not os.path.exists(p):return 0
    try:
        c=cv2.VideoCapture(p);f=c.get(5) or 25;n=int(c.get(7));L=min(n/f,5.6);R=[];th=cv2.imread(S+'grow/th/'+i+'.jpg')
        def small(x):
            z=cv2.resize(cv2.cvtColor(x,6),(32,24),interpolation=3).astype(float).ravel();z-=z.mean();return z/(np.linalg.norm(z)+1e-6)
        t0=small(th)
        for t in np.arange(.4,max(.5,L-.4),.4):
            c.set(1,int(t*f));ok,g=c.read()
            if not ok:break
            h,w=g.shape[:2];W=int(round(w*240/h));s=cv2.resize(g,(W,240),interpolation=3);q=cv2.cvtColor(s,6);B=box(q)
            if B is None or q.std()<16:continue
            M=np.zeros((60,W//4+1),np.uint8);a,b,x,y=B;a4,x4=-(-a//4),-(-x//4);m=cells(q[a4*4:b,x4*4:y]);m=m[:60-a4,:M.shape[1]-x4];M[a4:a4+m.shape[0],x4:x4+m.shape[1]]=m
            R.append((2*float(small(g)@t0)+.3*min((M>0).mean(),.25)+.0004*min(cv2.Laplacian(q,3).std(),60)*4,round(float(t),2),W/240,M,g))
        if not R:pickle.dump(None,open(o,'wb'));return 1
        s,t,ar,M,g=max(R,key=lambda r:r[0]);sim=float(small(g)@t0);cl=O+i+'.mp4'
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-t','5.6','-i',p,'-an','-vf','scale=-2:288,format=yuv420p','-fpsmax','25','-c:v','libx264','-profile:v','main','-preset','medium','-crf','32','-g','50','-threads','1','-movflags','+faststart','-map_metadata','-1',cl],check=True,timeout=100)
        a=O+i+'.mp3';r=subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-t','5.7','-i',p,'-vn','-ac','1','-ar','32000','-b:a','40k','-map_metadata','-1',a],capture_output=True);snd=open(a,'rb').read() if r.returncode==0 and os.path.exists(a) else b''
        if snd:
            v=subprocess.run(['ffmpeg','-nostdin','-v','info','-i',a,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr;k=v.find('max_volume: ');mx=float(v[k+12:].split()[0]) if k>0 else -99
            if mx<-50:snd=b''
        v=open(cl,'rb').read()
        for z in(a,cl):
            if os.path.exists(z):os.remove(z)
        d=cv2.VideoCapture(p);pickle.dump(dict(i=i,t=t,ar=ar,w=M.shape[1],cells=M.tobytes(),tone=cv2.resize(cv2.cvtColor(g,6),(16,12),interpolation=cv2.INTER_AREA).tobytes(),webp=webp(g),clip=v,snd=snd,faces=faces2.faces(g),sim=sim,L=L),open(o+'.t','wb'));os.rename(o+'.t',o);os.remove(p);return 1
    except Exception as e:print(i,repr(e)[:150],flush=True);return 0
if __name__=='__main__':
    cv2.setNumThreads(1);P=[x[0] for x in json.load(open(S+'grow/final.json'))]
    if len(sys.argv)>1:P=P[:int(sys.argv[1])]
    t=time.time()
    with ProcessPoolExecutor(4,initializer=init) as ex:
        while True:
            T=[i for i in P if not os.path.exists(O+i+'.pkl') and os.path.exists(S+'grow/raw/'+i+'.mp4')][:400];bad=0
            if T:bad=sum(1-r for r in ex.map(one,T,chunksize=4))
            print(len([f for f in os.listdir(O) if f.endswith('.pkl')]),'bad',bad,round(time.time()-t),flush=True)
            if len(sys.argv)>1 or (not T or bad==len(T)) and 'done' in open(S+'grow/get.log').read():break
            if not T:time.sleep(15)

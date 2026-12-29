
exec(open('/tmp/claude-0/s/267548595198/scratchpad/ad/scenes.py').read());import subprocess
from scipy.signal import butter,sosfilt,fftconvolve
sr=48000;N=30*sr;rng=np.random.default_rng(7)
def load(f,ss=0,t=None,ch=2):
    c=['ffmpeg','-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f,'-ac',str(ch),'-ar',str(sr),'-f','f32le','-'];return np.frombuffer(subprocess.run(c,capture_output=True).stdout,'<f4').reshape(-1,ch).copy()
K=load(S+'tunes/kuduro.ogg');o=1.38
mus=np.zeros((N,2));vox=np.zeros((N,2))
def fade(x,a=.004,z=.004):
    n=len(x);e=np.ones(n);a=min(int(a*sr),n//2);z=min(int(z*sr),n//2);e[:a]=np.linspace(0,1,a);e[n-z:]=np.linspace(1,0,z);return x*e[:,None]
def put_(dst,t,x):
    i=int(t*sr);x=x[:max(0,N-i)];dst[i:i+len(x)]+=x
seg=lambda a,z:K[int((o+a)*sr):int((o+z)*sr)]
put_(mus,0,fade(seg(0,20))*.74);put_(mus,20,fade(seg(68,69.72),.004,.12)*.95);put_(mus,22,fade(seg(72,78))*1.12)
hit=fade(seg(72,72.42),.002,.3);ir=rng.normal(0,1,(int(1.9*sr),2))*np.exp(-np.linspace(0,5.2,int(1.9*sr)))[:,None];wet=np.stack([fftconvolve(hit[:,c],ir[:,c]) for c in(0,1)],1);wet*=np.abs(hit).max()/np.abs(wet).max()*.8;put_(mus,28,hit*1.0);put_(mus,28,fade(wet,.002,.5))
_v={}
def voice(n):
    if n not in _v:
        f=S+f'game/snd/{n}.mp3';x=load(f,ch=1)[:,0] if os.path.exists(f) else np.zeros(0)
        if len(x):x=sosfilt(butter(2,110,'hp',fs=sr,output='sos'),x)
        _v[n]=x if len(x) and np.sqrt((x**2).mean())>.0025 else None
    return _v[n]
log=[]
def say(n,at,dur,src,lev=.13,pan=0,a=.006,z=.05,dst=None):
    x=voice(n)
    if x is None:return
    q=x[int(max(0,src)*sr):int((max(0,src)+dur)*sr)]
    if len(q)<.04*sr:return
    r=np.sqrt((q**2).mean());g=lev/max(r,.012);y=np.clip(q*g,-.75,.75);y=np.tanh(y*1.1)/1.1;put_(vox if dst is None else dst,at,fade(np.stack([y*np.sqrt(.5-.5*pan),y*np.sqrt(.5+.5*pan)],1)*1.3,a,z));log.append((round(at,2),n))
B=.5
for k,q in enumerate(FALL.L[:-1]):
    nx=FALL.L[k+1].A;d=(nx-q.A)*B;m=q.kind=='mouth'
    if q.n==937:continue
    say(q.n,q.A*B,d,q.t0,{0:.04}.get(k,.13 if m else .065),0,.01 if k else .3,.08)
for k,n in enumerate(HEADS):
    d=((ON[k+1] if k+1<len(ON) else 36)-ON[k])*B;say(n,ON[k]*B,d+.03,IDX[n]/info(n)[0],.10,np.clip((k/len(HEADS)-.5)*1.2,-.6,.6),.004,.03)
for r_,(ns,st) in enumerate(zip(REEL,STEP)):
    if r_==2:
        for j,n in enumerate(ns[:-1]):say(n,st[j]*B,(st[j+1]-st[j])*B,IDX[n]/info(n)[0],.11,0,.004,.03)
say(LOCK,40*B,1.7,.4,.06,0,.2,.3)
# the whole archive talking, more and more of it
crowd=np.zeros((N,2));av=[int(f[:-4]) for f in os.listdir(S+'game/snd') if f.endswith('.mp3')];rng.shuffle(av)
for j,n in enumerate(av[:150]):
    t=22+5.2*(rng.random()**.75);say(n,t,min(1.6,27.95-t),rng.random()*2.5,.017,rng.uniform(-.9,.9),.15,.25,crowd)
env=np.interp(np.arange(N)/sr,[0,22,24.5,26.9,27.0,30],[0,.5,.95,1.1,0,0]);crowd*=env[:,None]
e=np.sqrt(np.convolve((vox**2).mean(1),np.ones(2400)/2400,'same'));duck=1-.42*np.clip(e/.07,0,1);duck=np.convolve(duck,np.ones(1920)/1920,'same');t=np.arange(N)/sr;duck[(t>20)]=1
mix=mus*duck[:,None]+vox+crowd
sil=np.interp(t,[21.70,21.76,21.995,22.0],[1,0,0,1]);mix*=sil[:,None]
import wave
def wr(f,x):
    w=wave.open(f,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());w.close()
pk=np.abs(mix).max();wr(S+'ad/raw.wav',mix/pk*.9);print('voices',len(log),'peak',pk)

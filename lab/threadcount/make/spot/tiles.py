import json,numpy as np,cv2,os
from concurrent.futures import ProcessPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';F=json.load(open(S+'game/site/films.json'))['films'];K=8;cv2.setNumThreads(1);p=S+'ad/tiles.u8';sh=(len(F),K,120,160,3)
if __name__!='__main__' or True:
    def f(n):
        b=open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]);q=f'/dev/shm/t{n}.mp4';open(q,'wb').write(b);c=cv2.VideoCapture(q);N=int(c.get(7));T=np.memmap(p,np.uint8,'r+',shape=sh);want=[int(6+j*3.2) for j in range(K)];i=0;last=None
        for j,w in enumerate(want):
            while i<=min(w,N-1):
                ok,g=c.read();i+=1
                if ok:last=g
            h,w_=last.shape[:2];cw=min(w_,int(h*4/3));ch=min(h,int(w_*3/4));x,y=(w_-cw)//2,(h-ch)//2;T[n,j]=cv2.resize(last[y:y+ch,x:x+cw],(160,120),interpolation=cv2.INTER_AREA)
        os.remove(q)
if __name__=='__main__':
    np.memmap(p,np.uint8,'w+',shape=sh).flush()
    with ProcessPoolExecutor(3) as e:list(e.map(f,range(len(F)),chunksize=20))
    print('tiles',os.path.getsize(p)/1e6)

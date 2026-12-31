"""where does each clip leave the shot of its first still? -> cut time, for the 2.6 s after the still"""
import json,sys,cv2,numpy as np
me=int(sys.argv[1]);cv2.setNumThreads(1);F=[None]*4992+json.load(open('pack.json'))['films'];O={}
for n in range(4992+me,len(F),4):
    f=F[n];p=f'/dev/shm/d{me}.mp4';open(p,'wb').write(open(f'store/v/{n}.bin','rb').read(f[4][0]));v=cv2.VideoCapture(p);fps=v.get(5) or 24;t=f[5][0][0];k=0;P=None;D=[];T=[]
    while 1:
        ok=v.grab()
        if not ok or k/fps>t+2.7:break
        if k/fps>=t-.05:
            _,x=v.retrieve();h=x.shape[0];g=cv2.resize(x[h//10:h-h//10],(48,32),interpolation=cv2.INTER_AREA).astype(np.float32);H=cv2.calcHist([cv2.cvtColor(g.astype(np.uint8),40)],[0,2],None,[8,8],[0,180,0,256]).ravel()/1536;gg=g.mean(2)
            if P is not None:
                a,b=P;c=np.corrcoef(a.ravel(),gg.ravel())[0,1] if a.std()>2 and gg.std()>2 else 0;D.append((float(np.abs(a-gg).mean()),float(c),float(np.abs(H-b).sum())));T.append(k/fps-t)
            P=(gg,H)
        k+=1
    O[n]=[[round(q,3) for q in(tt,*d)] for tt,d in zip(T,D)]
json.dump(O,open(f'cut{me}.json','w'));print(me,'done')

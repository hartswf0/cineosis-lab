import json,subprocess,numpy as np,cv2,os
from concurrent.futures import ProcessPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';F=json.load(open(S+'game/site/films.json'))['films'];cv2.setNumThreads(1)
def f(n):
    b=open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]);p=f'/dev/shm/c{n}.mp4';open(p,'wb').write(b);c=cv2.VideoCapture(p);out=[];i=0
    while True:
        if not c.grab():break
        if i%30==5:
            ok,g=c.retrieve()
            if not ok:break
            y=cv2.GaussianBlur(cv2.cvtColor(g,cv2.COLOR_BGR2GRAY),(0,0),1.3);h,w=y.shape;q=cv2.HoughCircles(y,cv2.HOUGH_GRADIENT,1.5,30,param1=110,param2=55,minRadius=int(h*.11),maxRadius=int(h*.48))
            if q is not None:
                gx,gy=cv2.Sobel(y,cv2.CV_32F,1,0),cv2.Sobel(y,cv2.CV_32F,0,1);a=np.linspace(0,2*np.pi,180,False)
                for x0,y0,r in q[0][:4]:
                    X,Y=x0+r*np.cos(a),y0+r*np.sin(a);ok=(X>1)&(X<w-2)&(Y>1)&(Y<h-2)
                    if ok.mean()<.9:continue
                    best=np.zeros(180)
                    for d in(-2,-1,0,1,2):
                        xx=np.clip(x0+(r+d)*np.cos(a),0,w-1).astype(int);yy=np.clip(y0+(r+d)*np.sin(a),0,h-1).astype(int);u,v=gx[yy,xx],gy[yy,xx];m=np.hypot(u,v);al=np.abs(u*np.cos(a)+v*np.sin(a))/(m+1);best=np.maximum(best,(m>45)*(al>.85))
                    out.append((float(best[ok].mean()),n,i/25,float(x0/h),float(y0/h),float(r/h)))
        i+=1
    os.remove(p);return max(out) if out else None
if __name__=='__main__':
    with ProcessPoolExecutor(3) as e:R=sorted([r for r in e.map(f,range(len(F)),chunksize=8) if r],reverse=True)
    json.dump(R,open(S+'ad/circ.json','w'));print(len(R),[round(R[i][0],2) for i in(0,20,60,100)])
    T=[]
    for s,n,t,x,y,r in R[:96]:
        b=open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]);p='/dev/shm/z.mp4';open(p,'wb').write(b);c=cv2.VideoCapture(p);c.set(1,int(t*25));ok,g=c.read()
        if not ok:continue
        h,w=g.shape[:2];cv2.circle(g,(int(x*h),int(y*h)),int(r*h),(0,220,255),2);g=cv2.resize(g,(200,150));cv2.putText(g,f'{n}@{t:.1f}',(3,145),0,.45,(255,255,255),2);cv2.putText(g,f'{n}@{t:.1f}',(3,145),0,.45,(0,0,255),1);T.append(g)
    while len(T)%12:T.append(T[0]*0)
    cv2.imwrite(S+'ad/circ.jpg',np.vstack([np.hstack(T[i:i+12]) for i in range(0,len(T),12)]))

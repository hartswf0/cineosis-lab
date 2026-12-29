"""one good still of every person with known eyes, for the glasses run"""
import numpy as np,cv2,json,glob,os,sys
from multiprocessing import Pool
S='/tmp/claude-0/s/267548595198/scratchpad/';SKIP={1093,472,535,365,103,411,196,229}
def one(f):
    n=int(os.path.basename(f)[:-4])
    if n in SKIP:return
    q=np.load(f);v=S+f'ad/src/{n}.mp4'
    if not os.path.exists(v) or not np.isfinite(q[:,0,0]).any():return
    c=cv2.VideoCapture(v);w,h=c.get(3),c.get(4);a,b=q[:,468],q[:,473];e=(a+b)/2;d=np.linalg.norm(b-a,axis=1);fh=np.linalg.norm(q[:,152]-e,axis=1)
    op=(np.linalg.norm(q[:,159]-q[:,145],axis=1)/np.linalg.norm(q[:,33]-q[:,133],axis=1)+np.linalg.norm(q[:,386]-q[:,374],axis=1)/np.linalg.norm(q[:,263]-q[:,362],axis=1))/2
    nose=(q[:,1]-e);x=(b-a)/np.maximum(d,1)[:,None];yaw=(nose*x).sum(1)/np.maximum(fh,1);jump=np.r_[0,np.linalg.norm(np.diff(e,axis=0),axis=1)]/np.maximum(fh,1)
    sc=np.minimum(op,.38)*3-np.abs(yaw)*1.2-jump*3+np.minimum(fh/h,.45);sc[~np.isfinite(sc)]=-9
    i=int(sc.argmax())
    if sc[i]<-5 or d[i]/fh[i]<.4 or fh[i]/h<.12:return
    c.set(1,i);ok,g=c.read()
    if not ok:return
    return n,i,a[i].tolist(),b[i].tolist(),q[i,152].tolist(),float(yaw[i]),float(op[i]),float(fh[i]),g
if __name__=='__main__':
    R=[r for r in Pool(4).map(one,sorted(glob.glob(S+'ad/lm/*.npy'))) if r];R.sort(key=lambda r:r[5]);import pickle;pickle.dump(R,open(S+'ad/people.pkl','wb'));T=[]
    for r in R:
        n,i,a,b,ch,y,o,fh,g=r;a,b=np.array(a),np.array(b);e=(a+b)/2;an=np.arctan2(*(b-a)[::-1]);k=88/fh;M=cv2.getRotationMatrix2D(tuple(e),np.degrees(an),k);M[:,2]+=np.array([90,80])-e;t=cv2.warpAffine(g,M,(180,220));dd=np.linalg.norm(b-a)*k
        for s in(-1,1):cv2.circle(t,(int(90+s*dd/2),80),int(dd*.4),(0,212,255),2,cv2.LINE_AA)
        cv2.putText(t,str(n),(4,214),0,.6,(0,255,0),2);T.append(t)
    while len(T)%16:T.append(np.zeros_like(T[0]))
    print(len(R));cv2.imwrite(S+'ad/people.jpg',np.vstack([np.hstack(T[i:i+16]) for i in range(0,len(T),16)]))

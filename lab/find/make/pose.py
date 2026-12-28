"""Every still -> every body in it: 17 joints, in picture heights."""
import cv2,numpy as np,pickle,sys,os,time
import onnxruntime as ort
from concurrent.futures import ProcessPoolExecutor
from track import path
M='/tmp/claude-0/s/267548595198/scratchpad/ext/rtmo/m.onnx'
def init():
    global S;cv2.setNumThreads(1);o=ort.SessionOptions();o.intra_op_num_threads=1;S=ort.InferenceSession(M,o,providers=['CPUExecutionProvider'])
def bodies(g):
    h,w=g.shape[:2];k=640/max(h,w);r=cv2.resize(g,(round(w*k),round(h*k)));I=np.full((640,640,3),114,np.uint8);I[:r.shape[0],:r.shape[1]]=r
    d,p=S.run(None,{'input':I.transpose(2,0,1)[None].astype(np.float32)});d,p=d[0],p[0];keep=[]
    for i in np.argsort(-d[:,4]):
        if d[i,4]<.35 or len(keep)>=10:break
        a=d[i,:4];ok=True
        for j in keep:  # same body twice: joints on top of each other
            s=max(1,np.sqrt((d[j,2]-d[j,0])*(d[j,3]-d[j,1])));v=(p[i,:,2]>.3)&(p[j,:,2]>.3)
            if v.sum() and np.linalg.norm(p[i,v,:2]-p[j,v,:2],axis=1).mean()<.07*s:ok=False;break
        if ok:keep.append(i)
    return [dict(s=float(d[i,4]),k=np.concatenate([p[i,:,:2]/k/h,p[i,:,2:3]],1).astype(np.float32)) for i in keep]
def run(a):
    i,ts=a;c=cv2.VideoCapture(path(i));f=c.get(5) or 25;o=[]
    if not ts:return i,o
    def at(t):c.set(1,int(t*f));k,g=c.read();return bodies(g) if k else []
    m=ts[len(ts)//2];B=at(m)   # one look; if two people are there, look at the rest
    if len(B)<2 and not os.environ.get('ALL'):return i,[(m,B)]
    return i,[(t,B if t==m else at(t)) for t in ts]
if __name__=='__main__':
    src,dst=sys.argv[1:3];E=pickle.load(open(src,'rb'));T=[(i,[x[0] for x in v if x[0]<=7]) for i,v in E.items()];done=pickle.load(open(dst,'rb')) if os.path.exists(dst) else {};T=[t for t in T if t[0] not in done];t0=time.time()
    with ProcessPoolExecutor(int(os.environ.get('N','4')),initializer=init) as ex:
        for a in range(0,len(T),80):
            done.update(ex.map(run,T[a:a+80],chunksize=2));pickle.dump(done,open(dst,'wb'));print(len(done),len(E),round(time.time()-t0),flush=True)

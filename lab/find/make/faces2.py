"""Every still -> every face in it -> where it is, how big, which way the head is turned. Small faces are cut out and enlarged first."""
import cv2,numpy as np,pickle,sys,os,json,time
os.environ['GLOG_minloglevel']='3'
from concurrent.futures import ProcessPoolExecutor
from track import path
M='/tmp/claude-0/s/267548595198/scratchpad/'
def init():
    global D,L,mp
    cv2.setNumThreads(1);import mediapipe as mp
    from mediapipe.tasks.python import vision,BaseOptions
    D=cv2.FaceDetectorYN.create(M+'ext/facem/yunet.onnx','',(320,320),.72,.3,40)
    L=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=M+'any2/face.task'),output_facial_transformation_matrixes=True,output_face_blendshapes=True,num_faces=1,min_face_detection_confidence=.4,min_face_presence_confidence=.4))
def faces(g):
    h,w=g.shape[:2];k=480/h;s=cv2.resize(g,(int(w*k),480));D.setInputSize((s.shape[1],480));_,F=D.detect(s);o=[]
    for f in (F if F is not None else [])[:6]:
        x,y,bw,bh=f[:4]/480
        if bh<.075:continue
        r=max(bw,bh)*1.0;cx,cy=x+bw/2,y+bh/2;S=320;A=np.float32([[S/(2*r*h),0,S/2-cx*h*S/(2*r*h)],[0,S/(2*r*h),S/2-cy*h*S/(2*r*h)]]);c=cv2.warpAffine(g,A,(S,S),flags=cv2.INTER_AREA if r*h*2>S else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        q=L.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(c[:,:,::-1])))
        if not q.face_landmarks:continue
        P=np.array([[p.x,p.y,p.z] for p in q.face_landmarks[0]]);T=np.array(q.facial_transformation_matrixes[0])[:3,:3];u,_,v=np.linalg.svd(T);R=u@v
        xy=(P[:,:2]-.5)*2*r+[cx,cy];b0,b1=xy.min(0),xy.max(0)
        o.append(dict(c=[float(a) for a in xy.mean(0)],h=float(np.linalg.norm(xy[10]-xy[152])),box=[*map(float,b0),*map(float,b1)],R=R.astype(np.float32),s=float(f[14]),b=np.array([c.score for c in q.face_blendshapes[0]],np.float32),P=(P*[1,1,1]).astype(np.float32)))
    return o
def run(a):
    i,ts=a;c=cv2.VideoCapture(path(i));f=c.get(5) or 25;o=[]
    for t in ts:
        c.set(1,int(t*f));k,g=c.read();o.append((t,faces(g) if k else []))
    return i,o
if __name__=='__main__':
    src,dst=sys.argv[1:3];E=pickle.load(open(src,'rb'));T=[(i,[x[0] for x in v if x[0]<=7]) for i,v in E.items()];done=pickle.load(open(dst,'rb')) if os.path.exists(dst) else {};T=[t for t in T if t[0] not in done];t0=time.time()
    with ProcessPoolExecutor(4,initializer=init) as ex:
        for a in range(0,len(T),120):
            done.update(ex.map(run,T[a:a+120],chunksize=4));pickle.dump(done,open(dst,'wb'));print(len(done),sum(len(f) for v in done.values() for _,f in v),'faces',round(time.time()-t0),flush=True)

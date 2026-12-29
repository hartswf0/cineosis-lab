import sys,json,os,glob,numpy as np,cv2,time
import mediapipe as mp
from mediapipe.tasks import python as P
from mediapipe.tasks.python import vision as V
S='/tmp/claude-0/s/267548595198/scratchpad/';k,K=int(sys.argv[1]),int(sys.argv[2]);T=time.time()
os.makedirs(S+'ad/f',exist_ok=True)
while time.time()-T<float(sys.argv[3]):
    L=[f for f in sorted(glob.glob(S+'ad/src/*.mp4')) if int(os.path.basename(f)[:-4])%K==k and not os.path.exists(S+'ad/f/'+os.path.basename(f)[:-4]+'.npy') and time.time()-os.path.getmtime(f)>4]
    if not L:
        if 'got' in open(S+'ad/logs/get.log').read():break
        time.sleep(2);continue
    f=L[0];n=os.path.basename(f)[:-4];m=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path=S+'any2/face.task'),running_mode=V.RunningMode.VIDEO,num_faces=1,output_facial_transformation_matrixes=True,min_face_detection_confidence=.4))
    c=cv2.VideoCapture(f);fps=c.get(5) or 25;R=[];i=0
    while True:
        ok,g=c.read()
        if not ok:break
        h,w=g.shape[:2]
        if h<480:g=cv2.resize(g,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
        r=m.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(g,cv2.COLOR_BGR2RGB)),int(i*1000/fps));row=[i,fps]+[np.nan]*21
        if r.face_landmarks:
            q=np.array([[p.x*w,p.y*h] for p in r.face_landmarks[0]]);M=np.array(r.facial_transformation_matrixes[0])[:3,:3]
            a,b=q[468],q[473];ra=np.linalg.norm(q[469:473]-a,axis=1).mean();rb=np.linalg.norm(q[474:478]-b,axis=1).mean()
            op=lambda t,l,x,y:np.linalg.norm(q[t]-q[l])/np.linalg.norm(q[x]-q[y])
            row=[i,fps,*a,*b,ra,rb,op(159,145,33,133),op(386,374,263,362),*q[13],*q[152],*M.ravel()]
        R.append(row[:23]+[w,h]);i+=1
    np.save(S+f'ad/f/{n}.npy',np.array(R,float));m.close()

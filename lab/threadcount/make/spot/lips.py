import sys,json,os,numpy as np,cv2,mediapipe as mp
from mediapipe.tasks import python as P
from mediapipe.tasks.python import vision as V
S='/tmp/claude-0/s/267548595198/scratchpad/';k=int(sys.argv[1]);os.makedirs(S+'ad/lm',exist_ok=True)
L=[c[0] for c in json.load(open(S+'ad/heads.json')) if c[2]>42][k::4]
for n in L:
    o=S+f'ad/lm/{n}.npy'
    if os.path.exists(o):continue
    m=V.FaceLandmarker.create_from_options(V.FaceLandmarkerOptions(base_options=P.BaseOptions(model_asset_path=S+'any2/face.task'),running_mode=V.RunningMode.VIDEO,num_faces=1,output_facial_transformation_matrixes=True,min_face_detection_confidence=.4));c=cv2.VideoCapture(S+f'ad/src/{n}.mp4');fps=c.get(5);R=[];i=0
    while True:
        ok,g=c.read()
        if not ok:break
        h,w=g.shape[:2]
        if h<480:g=cv2.resize(g,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC)
        r=m.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(g,cv2.COLOR_BGR2RGB)),int(i*1000/fps));i+=1
        R.append(np.array([[p.x*w,p.y*h] for p in r.face_landmarks[0]],np.float32) if r.face_landmarks else np.full((478,2),np.nan,np.float32))
    np.save(o,np.array(R));m.close()
print('done')

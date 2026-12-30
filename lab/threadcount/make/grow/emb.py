import json,os,sys,numpy as np,cv2,onnxruntime as ort,time
S='/tmp/claude-0/s/267548595198/scratchpad/';me,of=int(sys.argv[1]),int(sys.argv[2]);P=[i for i in json.load(open(S+'grow/pick.json')) if os.path.exists(S+'grow/th/'+i+'.jpg')][me::of];cv2.setNumThreads(1)
o=ort.SessionOptions();o.intra_op_num_threads=1;s=ort.InferenceSession(S+'clip.onnx',o);M=np.array([.48145466,.4578275,.40821073],np.float32);D=np.array([.26862954,.26130258,.27577711],np.float32);E=[];X=[];t=time.time()
def crop(x):
    g=cv2.cvtColor(x,6);r=np.where(g.max(1)>30)[0];c=np.where(g.max(0)>30)[0];return x[r[0]:r[-1]+1,c[0]:c[-1]+1] if len(r)>40 and len(c)>40 else x
for a in range(0,len(P),16):
    B=[]
    for i in P[a:a+16]:
        x=crop(cv2.imread(S+'grow/th/'+i+'.jpg'));h,w=x.shape[:2];k=min(h,w);y=cv2.resize(x[(h-k)//2:(h+k)//2,(w-k)//2:(w+k)//2],(224,224),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32)/255;B.append(((y-M)/D).transpose(2,0,1))
        g=cv2.cvtColor(cv2.resize(x,(320,240)),6);lab=cv2.cvtColor(cv2.resize(x,(64,48),interpolation=3).astype(np.float32)/255,cv2.COLOR_BGR2LAB);X.append([g.mean(),g.std(),cv2.Laplacian(g,3).std(),(cv2.Canny(cv2.GaussianBlur(g,(5,5),0),40,100)>0).mean(),np.hypot(lab[...,1],lab[...,2]).mean()])
    E.append(s.run(['image_embeds'],{'pixel_values':np.stack(B).astype(np.float32),'input_ids':np.array([[49406,320,1125,49407]]),'attention_mask':np.ones((1,4),np.int64)})[0])
E=np.concatenate(E);E/=np.linalg.norm(E,axis=1,keepdims=True);np.savez(f'{S}grow/te{me}.npz',E=E,X=np.array(X),I=np.array(P));print(me,len(P),time.time()-t)

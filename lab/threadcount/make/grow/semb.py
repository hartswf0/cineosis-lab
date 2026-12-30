import json,os,sys,numpy as np,cv2,onnxruntime as ort,time
S='/tmp/claude-0/s/267548595198/scratchpad/';me,of=int(sys.argv[1]),int(sys.argv[2]);import pickle
Q=[(i,pickle.load(open(S+'grow/out/'+i+'.pkl','rb'))) for i in [x[0] for x in json.load(open(S+'grow/final.json')) if os.path.exists(S+'grow/out/'+x[0]+'.pkl')][me::of]];W={i:o['webp'] for i,o in Q if o};P=list(W);C=[];cv2.setNumThreads(1)
o=ort.SessionOptions();o.intra_op_num_threads=1;s=ort.InferenceSession(S+'clip.onnx',o);M=np.array([.48145466,.4578275,.40821073],np.float32);D=np.array([.26862954,.26130258,.27577711],np.float32);E=[];X=[];t=time.time()
def crop(x):
    g=cv2.cvtColor(x,6);r=np.where(g.max(1)>30)[0];c=np.where(g.max(0)>30)[0];return x[r[0]:r[-1]+1,c[0]:c[-1]+1] if len(r)>40 and len(c)>40 else x
for a in range(0,len(P),16):
    B=[]
    for i in P[a:a+16]:
        x=(cv2.imdecode(np.frombuffer(W[i],np.uint8),1));h,w=x.shape[:2];k=min(h,w);y=cv2.resize(x[(h-k)//2:(h+k)//2,(w-k)//2:(w+k)//2],(224,224),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32)/255;B.append(((y-M)/D).transpose(2,0,1))
        lab=cv2.cvtColor(cv2.resize(x,(64,48),interpolation=cv2.INTER_AREA).astype(np.float32)/255,cv2.COLOR_BGR2LAB);a_=lab.reshape(-1,3);H_,_=np.histogramdd(a_,bins=(5,9,9),range=((0,100),(-60,60),(-60,60)));C.append(np.concatenate([lab[r*16:r*16+16,c*16:c*16+16].reshape(-1,3).mean(0) for r in range(3) for c in range(4)]+[H_.ravel()/len(a_)]));X.append(np.hypot(a_[:,1],a_[:,2]).mean())
    E.append(s.run(['image_embeds'],{'pixel_values':np.stack(B).astype(np.float32),'input_ids':np.array([[49406,320,1125,49407]]),'attention_mask':np.ones((1,4),np.int64)})[0])
E=np.concatenate(E);E/=np.linalg.norm(E,axis=1,keepdims=True);np.savez(f'{S}grow/se{me}.npz',E=E,C=np.array(C),X=np.array(X),I=np.array(P));print(me,len(P),time.time()-t)

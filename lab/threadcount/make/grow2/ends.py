import json,sys,os,numpy as np,cv2,onnxruntime as ort
S='/tmp/claude-0/s/267548595198/scratchpad/';me=int(sys.argv[1]);cv2.setNumThreads(1);PK=json.load(open(S+'grow2/pack.json'));F=[None]*4992+PK['films'];o=ort.SessionOptions();o.intra_op_num_threads=1;s=ort.InferenceSession(S+'clip.onnx',o);M=np.array([.48145466,.4578275,.40821073],np.float32);D=np.array([.26862954,.26130258,.27577711],np.float32);E=[];I=[];B=[]
def go():
    global B
    if B:E.append(s.run(['image_embeds'],{'pixel_values':np.stack(B).astype(np.float32),'input_ids':np.array([[49406,320,1125,49407]]),'attention_mask':np.ones((1,4),np.int64)})[0]);B=[]
for n in range(4992+me,len(F),4):
    v=cv2.VideoCapture(f'{S}grow/out_v/{n}.mp4') if 0 else None
    p=f'/dev/shm/e{me}.mp4';b=open(f'{S}grow2/store/v/{n}.bin','rb').read();open(p,'wb').write(b[:F[n][4][0]]);v=cv2.VideoCapture(p);fr=[]
    while 1:
        k,x=v.read()
        if not k:break
        fr.append(x)
    if len(fr)<20:print('SHORT',n,len(fr));continue
    for k in(4,len(fr)-5):
        x=fr[k];h,w=x.shape[:2];q=min(h,w);y=cv2.resize(x[(h-q)//2:(h+q)//2,(w-q)//2:(w+q)//2],(224,224),interpolation=cv2.INTER_AREA)[:,:,::-1].astype(np.float32)/255;B.append(((y-M)/D).transpose(2,0,1));I.append([n,k])
    if len(B)>=16:go()
go();E=np.concatenate(E);E/=np.linalg.norm(E,axis=1,keepdims=True);np.savez(f'{S}grow2/en{me}.npz',E=E,I=np.array(I));print(me,'done',len(I))

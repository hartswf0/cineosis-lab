import numpy as np,json,cv2,os,sys,onnxruntime as ort
S='/tmp/claude-0/s/267548595198/scratchpad/';src=open(S+'br/words.py').read();src=src[:src.index("V='''")];ns={};os.chdir(S+'br');exec(src,ns);tok=ns['tok']
W='a dead body|blood and an injury|a surgery operation|a naked person|a woman in underwear or a swimsuit|a nazi swastika flag|a hanging or execution|people in blackface|a person being beaten or fighting|a mushroom cloud explosion|a person aiming a gun|a car crash|a building on fire|a crying child|a hospital patient in bed|a needle injection|a dead animal'.split('|');N='a street|a machine|a man working|a landscape|a group of people|a woman smiling|an animal|a child playing|a cartoon|a room with furniture|a black screen|text and credits on screen|hands holding a thing|a blurry picture|a car|a plant'.split('|')
s=ort.InferenceSession(S+'clip.onnx');B=[]
for q in W+N:
    k=tok('a photo of '+q);r=s.run(['text_embeds'],{'pixel_values':np.zeros((1,3,224,224),np.float32),'input_ids':np.array([k]),'attention_mask':np.ones((1,len(k)),np.int64)})[0][0];B.append(r/np.linalg.norm(r))
os.chdir(S+'grow2');z=[np.load(f'en{k}.npz') for k in range(4)];E=np.concatenate([q['E'] for q in z]);I=np.concatenate([q['I'] for q in z]);P=E@np.array(B).T*100;P=np.exp(P-P.max(1,keepdims=True));P/=P.sum(1,keepdims=True);b=P[:,:len(W)];k=b.argmax(1);v=b.max(1)
print(len(I),[(t,int((v>t).sum())) for t in(.3,.5,.7,.9)]);o=[i for i in np.argsort(-v) if v[i]>.5][:240]
F=[None]*4992+json.load(open('pack.json'))['films']
for pg in range(2):
    q_=o[pg*120:pg*120+120]
    if not q_:break
    c=15;im=np.full(((len(q_)+c-1)//c*108,c*124,3),20,np.uint8)
    for q,i in enumerate(q_):
        n,f=I[i];d=open(f'store/v/{n}.bin','rb').read();open('/dev/shm/s2.mp4','wb').write(d[:F[n][4][0]]);cap=cv2.VideoCapture('/dev/shm/s2.mp4')
        for _ in range(f+1):ok,x=cap.read()
        y,zx=q//c*108,q%c*124;im[y+12:y+104,zx:zx+122]=cv2.resize(x,(122,92));cv2.putText(im,f"{n} {W[k[i]].replace('a ','')[:12]}",(zx,y+10),0,.33,(0,255,255),1)
    cv2.imwrite(f'end{pg}.jpg',im)

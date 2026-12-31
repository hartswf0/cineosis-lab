import numpy as np,json,cv2,os
P=json.load(open('pack.json'));F=[None]*4992+P['films'];A=np.load('all.npz')['E'];z=[np.load(f'en{k}.npz') for k in range(4)];E=np.concatenate([q['E'] for q in z]);I=np.concatenate([q['I'] for q in z]);S=(E*A[I[:,0]]).sum(1)
print(np.percentile(S,[1,5,10,25,50]),[(t,int((S<t).sum()),len(set(I[S<t][:,0]))) for t in(.5,.6,.65,.7,.75,.8)])
T=.72;o=[i for i in np.lexsort((I[:,1],I[:,0])) if S[i]<T];os.makedirs('es',exist_ok=True)
c=12
for pg in range((len(o)+107)//108):
    q_=o[pg*108:pg*108+108];im=np.full(((len(q_)+c-1)//c*132,c*164,3),20,np.uint8)
    for q,i in enumerate(q_):
        n,f=I[i];d=open(f'store/v/{n}.bin','rb').read();open('/dev/shm/s2.mp4','wb').write(d[:F[n][4][0]]);cap=cv2.VideoCapture('/dev/shm/s2.mp4')
        for _ in range(f+1):ok,x=cap.read()
        y,zx=q//c*132,q%c*164;im[y+12:y+130,zx:zx+162]=cv2.resize(x,(162,118));cv2.putText(im,f"{n}{'a' if f<9 else 'z'}",(zx,y+10),0,.38,(0,255,255),1)
    cv2.imwrite(f'es/{pg:02d}.jpg',im)
print(len(o),'on',pg+1)

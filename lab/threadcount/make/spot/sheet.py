"""best still frame per head: big, sharp, eyes open; sheet aligned on the eyes"""
import numpy as np,cv2,glob,os,json
S='/tmp/claude-0/s/267548595198/scratchpad/';C=[]
for f in glob.glob(S+'ad/f/*.npy'):
    n=int(os.path.basename(f)[:-4]);R=np.load(f)
    if not len(R):continue
    d=np.hypot(R[:,4]-R[:,2],R[:,5]-R[:,3]);ok=np.isfinite(d);R0=R
    if ok.sum()<14:continue
    # columns: 14..22 = rotation; yaw/pitch from its third column
    yaw=np.degrees(np.arctan2(R[:,16],R[:,22]));pit=np.degrees(np.arcsin(np.clip(-R[:,19],-1,1)));fh=np.hypot(R[:,12]-(R[:,2]+R[:,4])/2,R[:,13]-(R[:,3]+R[:,5])/2)
    op=np.minimum(R[:,8],R[:,9]);i=int(np.nanargmax(np.where(ok,fh*np.minimum(op,.22),np.nan)));C.append((n,i,float(fh[i]),float(yaw[i]),float(pit[i]),float(op[i]),float(np.nanmin(yaw)),float(np.nanmax(yaw)),int(ok.sum()),len(R),float(R[i,24]),float(np.nanmax((R[:,6]+R[:,7])/2))))
C.sort(key=lambda c:-c[2]);json.dump(C,open(S+'ad/heads.json','w'));print(len(C),'fh px',[round(C[i][2]) for i in range(0,len(C),20)]);print('yaw hist',np.histogram([c[3] for c in C if c[2]>45],bins=[-90,-60,-45,-30,-20,-10,0,10,20,30,45,60,90]))
T=[]
for c in C[:112]:
    v=cv2.VideoCapture(S+f'ad/src/{c[0]}.mp4');v.set(1,c[1]);ok,g=v.read();R=np.load(S+f'ad/f/{c[0]}.npy')[c[1]];m=((R[2]+R[4])/2,(R[3]+R[5])/2);k=52/c[2];M=np.float32([[k,0,80-m[0]*k],[0,k,68-m[1]*k]]);t=cv2.warpAffine(g,M,(160,160),flags=cv2.INTER_AREA);cv2.putText(t,f'{c[0]} y{c[3]:.0f} {c[2]:.0f}',(3,156),0,.4,(0,0,0),3);cv2.putText(t,f'{c[0]} y{c[3]:.0f} {c[2]:.0f}',(3,156),0,.4,(0,255,255),1);T.append(t)
while len(T)%14:T.append(T[0]*0)
cv2.imwrite(S+'ad/heads.jpg',np.vstack([np.hstack(T[i:i+14]) for i in range(0,len(T),14)]))

import numpy as np,cv2,json,os,glob
S='/tmp/claude-0/s/267548595198/scratchpad/';F=json.load(open(S+'game/site/films.json'))['films'];IN=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]
M=[];Y=[]
for f in glob.glob(S+'ad/lm/*.npy'):
    n=int(os.path.basename(f)[:-4]);q=np.load(f);R=np.load(S+f'ad/f/{n}.npy')[:len(q)];yr=F[n][1]
    if np.isfinite(q[:,0,0]).sum()<12:continue
    e=(q[:,468]+q[:,473])/2;fh=np.linalg.norm(q[:,152]-e,axis=1);p=q[:,IN];A=np.array([abs(cv2.contourArea(np.nan_to_num(x).astype(np.float32))) for x in p]);o=np.sqrt(A)/fh;o[~np.isfinite(o)]=0;i=int(o.argmax())
    if not yr or int(yr)<=1985:
        M.append((float(o[i]),n,i))
        yaw=np.degrees(np.arctan2(R[:,16],R[:,22]));op=np.minimum(R[:,8],R[:,9]);g=np.where(np.isfinite(yaw)&(op>.12),1,0);
        if g.sum()>10:j=int(np.nanargmax(np.where(g,fh,np.nan)));Y.append((float(yaw[j]),n,j,float(fh[j])))
M.sort(reverse=True);Y.sort();json.dump([M,Y],open(S+'ad/pick.json','w'))
def tile(n,i,txt,k0=62):
    v=cv2.VideoCapture(S+f'ad/src/{n}.mp4');v.set(1,i);g=v.read()[1];q=np.load(S+f'ad/lm/{n}.npy')[i];e=(q[468]+q[473])/2;d=q[473]-q[468];an=np.degrees(np.arctan2(d[1],d[0]));k=k0/np.linalg.norm(q[152]-e);A=cv2.getRotationMatrix2D((float(e[0]),float(e[1])),an,k);A[:,2]+=np.array([85,65])-e;t=cv2.warpAffine(g,A,(170,170),flags=cv2.INTER_AREA);cv2.putText(t,txt,(2,165),0,.4,(0,0,0),3);cv2.putText(t,txt,(2,165),0,.4,(0,255,255),1);return t
T=[tile(n,i,f'{n}@{i} {o:.2f}') for o,n,i in M[:26]];Z=[tile(n,j,f'{n} y{y:.0f} {F[n][1] or ""}') for y,n,j,h in Y]
def G(T,c=13):
    while len(T)%c:T.append(T[0]*0)
    return np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)])
cv2.imwrite(S+'ad/pick.jpg',np.vstack([G(T),np.full((14,170*13,3),255,np.uint8),G(Z)]));print(len(M),len(Y))

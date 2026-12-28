# curation sheets: only wanted kinds, mirror agrees, big enough; one best still per shot
import pickle,sys,cv2,numpy as np,json,os
from facing import crop,KEEP,CARS,BEASTS
D=pickle.load(open('facing.pkl','rb'));S=pickle.load(open('seen.pkl','rb')) if os.path.exists('seen.pkl') else []
B={}
for (i,t,o),v in D.items():
    if o[0] not in KEEP or v[4]>30 or o[4]*o[5]<.05 or o[5]<.2 or i in {k[0] for k in S}:continue
    s=o[1]+.5*min(v[3],v[7])+.4*o[5]-v[4]/60
    if i not in B or s>B[i][0]:B[i]=(s,(i,t,o),v)
L=sorted(B.values(),key=lambda z:(z[1][2][0] in BEASTS,z[1][2][0]));I=[]
for q,(s,k,v) in enumerate(L):
    g=crop(*k);h,w=g.shape[:2];s=150/max(h,w);p=np.full((150,150,3),40,np.uint8);r=cv2.resize(g,(max(1,int(w*s)),max(1,int(h*s))));p[(150-r.shape[0])//2:(150-r.shape[0])//2+r.shape[0],(150-r.shape[1])//2:(150-r.shape[1])//2+r.shape[1]]=r;t=np.radians(v[5])
    for col,wd in(((0,0,0),5),((40,200,255),2)):cv2.arrowedLine(p,(75,105),(int(75-44*np.sin(t)),int(105+28*np.cos(t))),col,wd,tipLength=.35)
    for col,wd in(((0,0,0),4),((80,255,80),1)):cv2.putText(p,f'{len(S)+q}',(2,14),0,.5,col,wd)
    I.append(p)
S+=[k for _,k,_ in L];pickle.dump(S,open('seen.pkl','wb'));I+=[I[0]*0]*(-len(I)%12);print(len(L));cv2.imwrite(sys.argv[1],np.vstack([np.hstack(I[a:a+12]) for a in range(0,len(I),12)]))

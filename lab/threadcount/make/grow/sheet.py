import json,numpy as np,cv2,collections,os,shutil
S='/tmp/claude-0/s/267548595198/scratchpad/';C=json.load(open('/home/user/cineosis-lab/lab/cache/corpus.json'))
z=[np.load(f'{S}grow/te{k}.npz') for k in range(4)];E=np.concatenate([q['E'] for q in z]);X=np.concatenate([q['X'] for q in z]);I=[str(i) for q in z for i in q['I']]
t=np.load(S+'br/t.npz');T=t['T'];N=[str(n) for n in t['N']];B=np.load(S+'br/bad.npy');Q=E@T.T;QB=E@B.T;G=np.load(S+'br/e.npz')['E']
top=Q.argsort(1)[:,::-1];why=collections.Counter();keep=[]
D=cv2.FaceDetectorYN.create(S+'ext/facem/yunet.onnx','',(320,240),.75,.3,40);face=np.zeros((len(I),3))
for n,i in enumerate(I):
    x=cv2.imread(S+'grow/th/'+i+'.jpg');h,w=x.shape[:2];D.setInputSize((w,h));_,f=D.detect(x)
    if f is not None and len(f):b=max(f,key=lambda f:f[3]);face[n]=[b[3]/h,b[14],len(f)]
gm=(E@G.T).max(1)
for n,i in enumerate(I):
    w=N[top[n,0]];m,sd,lp,ed,ch=X[n];y=C[i]['sourceYear'] or 0
    r='flat' if sd<22 or m<14 or m>240 else 'empty' if ed<.012 else 'blur' if lp<4.5 else 'title' if w=='LETTERS' or QB[n,13]>.27 else 'speaker' if (w in('PODIUM','INTERVIEW')) or (QB[n,14]>.27 or QB[n,15]>.265) else 'have' if gm[n]>.955 else 'gun' if w=='GUN' else ''
    why[r or 'ok']+=1
    if not r:keep.append(n)
print(why,np.percentile(X,[1,5,50,95],axis=0).round(3))
OKW=[l.split()[0] for l in open(S+'br/ok.txt') if l.strip()];print(len(OKW),OKW)
MP={'TAPE':'REELS','STREET':'CITY','SWIMMING':'WATER','SEA':'WATER','RIVER':'WATER','SHIP':'BOAT','PLANET':'SPACE','ROCKET':'SPACE','FACTORY':'MACHINE','SAW':'MACHINE','WHEELS':'MACHINE','FRUIT':'FOOD','CLASS':'KIDS','FIELD':'TREES','RADIO':'RECORD','BUFFALO':'ANIMAL','CHICKEN':'ANIMAL','FISH':'ANIMAL','INSECT':'ANIMAL','BUTTERFLY':'ANIMAL','PARADE':'CROWD','FIRE TRUCK':'TRUCK'}
g={}
for n in keep:
    w=N[top[n,0]];w=MP.get(w,w);g[n]='FACE' if face[n,0]>.3 and w not in OKW else w if w in OKW else 'OTHER'
order=sorted(keep,key=lambda n:(g[n]=='OTHER',g[n],-Q[n].max()));print(collections.Counter(g.values()))
shutil.rmtree(S+'grow/sh',ignore_errors=True);os.makedirs(S+'grow/sh');W,H,NC,NR=158,118,12,8;pg=NC*NR;L=[]
for a in range(0,len(order),pg):
    im=np.full((NR*(H+16),NC*W,3),20,np.uint8)
    for k,n in enumerate(order[a:a+pg]):
        x=cv2.imread(S+'grow/th/'+I[n]+'.jpg');h,w=x.shape[:2];s=min((W-4)/w,H/h);x=cv2.resize(x,(int(w*s),int(h*s)),interpolation=3);r,c=divmod(k,NC);im[r*(H+16)+16:r*(H+16)+16+x.shape[0],c*W+2:c*W+2+x.shape[1]]=x;cv2.putText(im,f'{a+k} {g[n]}',(c*W+3,r*(H+16)+12),0,.42,(0,255,255),1,cv2.LINE_AA)
    cv2.imwrite(f'{S}grow/sh/{a//pg:02d}.jpg',im,[1,86])
json.dump([[I[n],g[n],C[I[n]]['sourceTitle'],C[I[n]]['sourceYear'],[N[q] for q in top[n,:3]],round(float(face[n,0]),2)] for n in order],open(S+'grow/order.json','w'));print(len(order),'on',-(-len(order)//pg),'sheets')

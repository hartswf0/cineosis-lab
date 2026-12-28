import sys,glob,cv2,numpy as np
tag,a,b,step,cols=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
F=[f for f in sorted(glob.glob(f'fr_{tag}/*')) if a<=float(f.split('_')[-1][:-4])<=b][::step]
I=[]
for f in F[:cols*3]:
    i=cv2.imread(f);cv2.putText(i,f.split('_')[-1][:-4],(150,40),0,.7,(0,0,255),2);I.append(i)
while len(I)%cols:I.append(np.zeros_like(I[0]))
o=np.vstack([np.hstack(I[k:k+cols]) for k in range(0,len(I),cols)]);cv2.imwrite('fs.jpg',cv2.resize(o,None,fx=min(1,2400/o.shape[1]),fy=min(1,2400/o.shape[1]),interpolation=3));print(len(F),o.shape)

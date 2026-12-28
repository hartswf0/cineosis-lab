import sys,glob,cv2,json,numpy as np
tag,step,cols,rows,off=sys.argv[1],*map(int,sys.argv[2:6]);b=[int(v) for v in json.load(open(f'lp_{tag}/box.json'))];F=sorted(glob.glob(f'lp_{tag}/*.jpg'));I=[cv2.imread(f)[b[1]:b[1]+b[3]+36,b[0]:b[0]+b[2]] for f in F]
D=[np.abs(I[i].astype(int)-I[i-1]).mean() for i in range(1,len(I))];top=np.argsort(D)[::-1][:8];print(tag,'biggest jumps',[(int(i)+1,round(float(D[i]),1)) for i in top],'median',np.median(D))
J=I[off::step][:cols*rows]
for k,i in enumerate(J):cv2.putText(i,str(off+k*step),(4,16),0,.5,(0,0,255),1)
while len(J)<cols*rows:J.append(np.zeros_like(I[0]))
cv2.imwrite(f'lp_{tag}.jpg',np.vstack([np.hstack(J[k:k+cols]) for k in range(0,len(J),cols)]))

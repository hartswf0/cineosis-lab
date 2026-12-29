# who.json: for every still, is there a face (1), a pair (2), a thing with a front (4); for every shot, is it black and white (8, on every still)
import json,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
F=json.load(open('site/films.json'))['films'];w=json.load(open('site/ways.json'));B=[[0]*len(f[5]) for f in F]
for k,b in(('heads',1),('pairs',2),('things',4)):
    for q in w[k]: B[q[0]][q[1]]|=b
def grey(n):
    c=F[n][4];d=open(f'site/v/{n}.bin','rb').read();o=c[0];s=[]
    for l in c[1:]:
        i=cv2.imdecode(np.frombuffer(d[o:o+l],np.uint8),1);o+=l
        q=cv2.cvtColor(cv2.resize(i,(80,60),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2LAB).astype(float).reshape(-1,3);l_=q[:,0]/255;X=np.stack([l_**0,l_,l_**2,l_**3],1);a=q[:,1:]-X@np.linalg.lstsq(X,q[:,1:],rcond=None)[0];s.append(np.hypot(*(a.std(0))))
    return float(np.median(s))
with ThreadPoolExecutor(4) as e: S=list(e.map(grey,range(len(F))))
S=np.array(S);print(np.percentile(S,[5,25,40,50,75,95]).round(2),np.histogram(S,[0,.5,1,1.5,2,2.5,3,4,6,10,99])[0])
json.dump([round(x,2) for x in S],open('sat.json','w'));m=S<2
yr=np.array([f[1] or 0 for f in F]);print('mono before 1950',m[(yr>0)&(yr<1950)].mean(),'after 1970',m[yr>1970].mean())
json.dump([''.join(chr(48+(b|(8 if m[n] else 0))) for b in q) for n,q in enumerate(B)],open('site/who.json','w'),separators=(',',':'))

import json,cv2,numpy as np,os,subprocess,sys
from concurrent.futures import ThreadPoolExecutor as T
A='../any2/site/';S=json.load(open(A+'shots.json'));mv=json.load(open('rank.json'))['mv'];os.makedirs('clip',exist_ok=True)
ids=[26,28,1422,824,822,1200,669,1117,1497,741,1588,1484,1348,1539,1525,1523,703,827,1820,429,431,551,1265,985,853,854,1157,121,123,1491,1493,1401,1402,439,118,1631,1262,352,1318,1540,1443,107,331,319,190,708,637,1510,1574,1813,889,1302,1732,1734,1309,767,746,967,1053,538,1743,629,1139,173,1119,405,1654,1040,1439,884,805,684,1715,804,341,1215,1278,1268,1027,231,982,1079,850,1721,1371,1077,505,910,477,1730,1703,1408,184,196,1595,1693,1129,486,1720,408,1519,253,716,468,1424,191,1534,1537,1235,771,502,254,96,1099,1818,974,1290,1481,226,513]
ext=os.listdir(A+'v')[0].split('.')[-1]
def one(i):
    v=mv[i];s=S[v['n']];f=f"clip/{v['n']}.mp4"
    if not os.path.exists(f):
        o,l=s['at']
        with open(A+f"v/{s['pack']:03d}.{ext}",'rb') as h:h.seek(o);open(f,'wb').write(h.read(l))
    c=cv2.VideoCapture(f);fps=c.get(5) or 12;H,W=112,150;out=[]
    for u in(0,.5,1):
        c.set(1,min(c.get(7)-1,round((v['t']+u*v['d'])*fps)));ok,g=c.read();z=np.zeros((H+2,W+1,3),np.uint8)
        if ok:
            g=cv2.resize(g,(int(H*s['ar']),H));p=np.array(v['p'])*H;cv2.polylines(g,[np.int32(p)],False,(40,220,255),1,16);q=p[round(u*15)];cv2.circle(g,(int(q[0]),int(q[1])),5,(60,60,255),2,16);g=g[:,:W];z[:H,:g.shape[1]]=g
        out.append(z)
    r=np.hstack(out+[np.full((H+2,6,3),90,np.uint8)]);cv2.putText(r,str(i),(4,15),0,.5,(80,255,80),2);return r
if __name__=='__main__':
    with T(4) as e:R=list(e.map(one,ids))
    R+=[R[0]*0]*(-len(R)%4);n=60
    for a in range(0,len(R),n):cv2.imwrite(f't{a//n}.jpg',np.vstack([np.hstack(R[k:k+4]) for k in range(a,min(a+n,len(R)),4)]))
    print(len(R))

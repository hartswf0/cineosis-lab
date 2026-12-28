"""Everything in things.pkl with a true front -> which way it faces."""
import pickle,cv2,numpy as np,os,time,torch,sys;torch.set_num_threads(4)
from orient import *;from track import path
CARS='Car|SUV|Sports Car|Van|Bus|Truck|Pickup Truck|Heavy Truck|Fire Truck|Ambulance|Machinery Vehicle|Tricycle|Formula 1|Carriage|Airplane|Helicopter|Train|Ship|Boat|Motorcycle|Scooter'.split('|')
BEASTS='Horse|Dog|Cow|Cat|Pig|Sheep|Duck|Goose|Chicken|Elephant|Lion|Bear|Camel|Deer|Donkey|Zebra|Giraffe|Monkey|Rabbit|Seal|Penguin|Swan|Wild Bird|Pigeon|Parrot|Antelope|Yak|Stuffed Toy'.split('|')
OTHER='Chair|Camera|Telephone'.split('|');KEEP=set(CARS+BEASTS+OTHER)
def crop(i,t,o,m=.05):
    c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));k,g=c.read();h,w=g.shape[:2];_,_,cx,cy,bw,bh=o;return g[int(max(0,cy-bh*(.5+m))*h):int(min(1,cy+bh*(.5+m))*h),int(max(0,cx-bw*(.5+m))*w):int(min(1,cx+bw*(.5+m))*w)]
if __name__=='__main__':
    R=pickle.load(open('things.pkl','rb'));F='facing.pkl';D=pickle.load(open(F,'rb')) if os.path.exists(F) else {};T=[(i,t,o) for i,v in R.items() for t,q in v for o in q[:3] if o[0] in KEEP and o[1]>.55 and o[5]>.2 and o[4]*o[5]>.05 and (i,t,o) not in D and not(o[0]=='Chair' and any(p[0]=='Person' for p in q))];print(len(T),flush=True);n=load('large.pt',1024,'dino_large.json');t0=time.time()
    for a in range(0,len(T),12):
        B=T[a:a+12];G=[crop(*x) for x in B];A=read(n,G+[g[:,::-1] for g in G])  # and its mirror image, which must face the other way
        for x,p,q in zip(B,A[:len(B)],A[len(B):]):
            d=(p[0]+q[0]+180)%360-180;D[x]=(*[float(v) for v in p],float(abs(d)),float((p[0]-d/2)%360),float((p[1]+q[1])/2),float(q[3]))
        if a%48==0:pickle.dump(D,open(F,'wb'));print(len(D),round(time.time()-t0),flush=True)
    pickle.dump(D,open(F,'wb'));print('done',len(D))

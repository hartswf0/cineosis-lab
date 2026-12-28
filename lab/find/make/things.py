"""One look per shot for things that have a front."""
import cv2,numpy as np,json,os,time,pickle,sys
import onnxruntime as ort
from concurrent.futures import ProcessPoolExecutor
from track import path
X='/tmp/claude-0/s/267548595198/scratchpad/ext/dfine/';L=json.load(open(X+'o365.json'))['id2label']
FRONT=set('Car|SUV|Sports Car|Van|Bus|Truck|Pickup Truck|Heavy Truck|Fire Truck|Ambulance|Machinery Vehicle|Tricycle|Formula 1|Carriage|Horse|Dog|Cow|Cat|Pig|Sheep|Duck|Goose|Chicken|Elephant|Lion|Bear|Camel|Deer|Donkey|Zebra|Giraffe|Monkey|Rabbit|Seal|Penguin|Swan|Wild Bird|Pigeon|Parrot|Antelope|Yak|Airplane|Helicopter|Train|Ship|Boat|Sailboat|Motorcycle|Scooter|Bicycle|Stroller|Wheelchair|Chair|Couch|Bench|Bed|Piano|Camera|Projector|Telephone|Monitor/TV|Stuffed Toy|Toilet|Leather Shoes|High Heels|Boots|Sneakers|Hat|Helmet|Mask|Gun|Computer Box|Refrigerator|Oven|Gas stove|Washing Machine/Drying Machine|Printer|Surveillance Camera|Speaker|Fan|Microphone|Megaphone|Binoculars|Clock|Radiator|Laptop|Swing|Crane|Butterfly|Other Fish|Dolphin|Tea pot'.split('|'));assert FRONT<=set(L.values()),FRONT-set(L.values())
def init():
    global D;cv2.setNumThreads(1);o=ort.SessionOptions();o.intra_op_num_threads=1;o.enable_cpu_mem_arena=False;D=ort.InferenceSession(X+'o365.onnx',o,providers=['CPUExecutionProvider'])
def see(g):
    h,w=g.shape[:2];x=cv2.resize(g,(640,640))[:,:,::-1].astype(np.float32)/255;l,b=D.run(None,{'pixel_values':x.transpose(2,0,1)[None]});p=1/(1+np.exp(-l[0]));o=[]
    for i in np.argsort(-p.max(1))[:40]:
        s=float(p[i].max());n=L[str(p[i].argmax())]
        if s<.42:break
        if n in FRONT:
            cx,cy,bw,bh=[float(v) for v in b[0][i]]
            if bh>.13 and bw*bh>.018 and not any(abs(cx-q[2])<.05 and abs(cy-q[3])<.05 for q in o):o.append((n,s,cx,cy,bw,bh))
    return o[:5]
def run(a):
    i,ts=a;c=cv2.VideoCapture(path(i));f=c.get(5) or 25;o=[]
    for t in ts:
        c.set(1,int(t*f));k,g=c.read();o.append((t,see(g) if k else []))
    return i,o
def stills():  # n -> times of its stills, as the page has them
    O=[x[0] for x in json.load(open('order.json'))];T={}
    for k in range(24):
        for s in json.load(open(f'site/a/{k:02d}.json'))['stills']:T.setdefault(O[s['n']],{})[s['j']]=s['t']
    return {i:[v[j] for j in sorted(v)] for i,v in T.items()}
if __name__=='__main__':
    T=[(i,[v[len(v)//2]]) for i,v in {**({i:[x[0] for x in v if x[0]<=7] for i,v in pickle.load(open('e_thing.pkl','rb')).items() if v} if os.path.exists('e_thing.pkl') else {}),**stills()}.items() if v];F='things.pkl';R=pickle.load(open(F,'rb')) if os.path.exists(F) else {};T=[t for t in T if t[0] not in R];t0=time.time()
    with ProcessPoolExecutor(int(os.environ.get('N','2')),initializer=init) as ex:
        for a in range(0,len(T),100):
            R.update(ex.map(run,T[a:a+100],chunksize=4));pickle.dump(R,open(F,'wb'));print(len(R),len(T),round(time.time()-t0),flush=True)

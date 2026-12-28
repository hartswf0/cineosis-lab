"""Whole-person boxes for every still used in Love."""
import things as T,json,cv2,pickle,numpy as np
from concurrent.futures import ProcessPoolExecutor
from track import path
def run(a):
    c=cv2.VideoCapture(path(a[0]));c.set(1,int(a[1]*(c.get(5) or 25)));_,g=c.read();return a,T.see(g)
def init():T.FRONT.clear();T.FRONT.add('Person');T.init()
if __name__=='__main__':
    O=[x[0] for x in json.load(open('order.json'))];J=[(O[r[0]],r[2]) for r in json.load(open('site/pairs.json'))]
    with ProcessPoolExecutor(3,initializer=init) as ex:D=dict(ex.map(run,J,chunksize=4))
    pickle.dump(D,open('people.pkl','wb'));print(len(D),np.mean([len(v) for v in D.values()]))

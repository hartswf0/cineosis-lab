"""What each expression does to the average head, learned from the faces themselves: fit the shape of every clear front-facing face to its eight numbers."""
import pickle,json,numpy as np,os
from scipy.spatial import cKDTree
from expr import *
A=[f for p in('g_old.pkl','g_new.pkl','g_love.pkl') if os.path.exists(p) for v in pickle.load(open(p,'rb')).values() for _,fs in v for f in fs if f['R'][2,2]>.8 and f['R'][1,1]>.8 and f['h']>.11 and f['s']>.8]
X=[];Y=[]
up=[168,6,197,195,5,4,1,33,263,133,362,10,234,454,127,356]  # parts that do not move: line every face up on these
H=json.load(open('site/head.json'));V=np.array(H['v']);F=H['face'];M=V[:F]
for a in A:
    p=(a['P'][:468]*[1,-1,-1]);p=(p-p[up].mean(0))@a['R'];q=M[up]-M[up].mean(0);s=(p[up]*q).sum()/(p[up]**2).sum();Y.append(p*s-(M-M[up].mean(0)));X.append(code(a['b']))
X=np.array(X);Y=np.array(Y).reshape(len(A),-1);mu=X.mean(0);W=np.linalg.solve((X-mu).T@(X-mu)+1.2*np.eye(8),(X-mu).T@(Y-Y.mean(0))).reshape(8,468,3)
mir=cKDTree(M).query(M*[-1,1,1])[1];W=(W+W[:,mir]*[-1,1,1])/2
W[:,:,2]*=.8;W[:,up]*=[1,1,1]
print(len(A),{k:round(float(np.linalg.norm(w,axis=1).max()),3) for k,w in zip(KEYS,W)})
nb={}
for t in H['t']:
    if max(t)<F:
        for a in t:nb.setdefault(a,set()).update(set(t)-{a})
json.dump(dict(keys=KEYS,w=[[[round(float(x),4) for x in p] for p in w] for w in W]),open('site/moods.json','w'),separators=(',',':'))

import pickle,json,sys,numpy as np,cv2
from expr import *;from track import path
G=pickle.load(open('g_love.pkl','rb'));S={}
SC={'smile':lambda c:c[0]-c[1]*.6,'laugh':lambda c:min(c[0],c[1]*2.2+.1)+c[0]*.2,'open':lambda c:c[1]*1.5-c[0],'scowl':lambda c:c[3]+c[6]*.5-c[0]*1.2,'shut':lambda c:c[4]-c[0]*.3,'brows':lambda c:(c[2]+c[7])/2-c[0]*.3,'sad':lambda c:c[6]*1.5+c[7]*.3+c[5]*.0-c[0]}
rows=[];ids={}
for n,sc in SC.items():
    L={}
    for i,v in G.items():
        for t,fs in v:
            for f in fs:
                if f['h']<.12 or f['R'][2,2]<.6 or f['R'][1,1]<.5 or f['s']<.76:continue
                q=float(sc(code(f['b'])))
                if i not in L or q>L[i][0]:L[i]=(q,t,f)
    T=sorted(L.items(),key=lambda z:-z[1][0])[:26];ids[n]=[z[0] for z in T];O=[]
    for k,(i,(q,t,f)) in enumerate(T):
        c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));_,g=c.read();h=g.shape[0];s=138/(1.9*f['h']*h);x,y=f['c'];a=cv2.warpAffine(g,np.float32([[s,0,69-x*h*s],[0,s,69-y*h*s]]),(138,138))
        cv2.putText(a,f'{n}{k} {q:.2f}',(2,12),0,.4,(0,0,0),3);cv2.putText(a,f'{n}{k} {q:.2f}',(2,12),0,.4,(80,255,255),1);O.append(a)
    O+=[O[0]*0]*(26-len(O));rows+=[np.hstack(O[:13]),np.hstack(O[13:])]
cv2.imwrite('zm.jpg',np.vstack(rows));json.dump(ids,open('zm.json','w'))

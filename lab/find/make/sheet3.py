"""every face each expression brings, and the closest pairs, in the page's own order"""
import json,cv2,numpy as np
from track import path
O=[x[0] for x in json.load(open('order.json'))];H=json.load(open('site/heads.json'));P=json.load(open('site/pairs.json'))
SC=[(lambda c:c[0]-c[1]*.6,.3),(lambda c:min(c[0],c[1]*2.2+.1)+c[0]*.2,.4),(lambda c:c[1]*1.5-c[0],.22),(lambda c:c[3]+c[6]*.5-c[0]*1.2,.45),(lambda c:c[4]-c[0]*.3,.54),(lambda c:(c[2]+c[7])/2-c[0]*.3,.4)]
def grab(n,t):
    c=cv2.VideoCapture(path(O[n]));c.set(1,int(t*(c.get(5) or 25)));return c.read()[1]
rows=[]
for sc,least in SC:
    B={}
    for f in H:
        c=f[17:];m=sc(c)
        if m<least or f[6]<.1 or f[16]<.6:continue
        s=m*60+75*min(.45,f[6])
        if f[0] not in B or s>B[f[0]][0]:B[f[0]]=(s,f)
    I=[]
    for s,f in sorted(B.values(),key=lambda z:-z[0])[:36]:
        g=grab(f[0],f[3]);h=g.shape[0];k=100/(1.6*f[6]*h);a=cv2.warpAffine(g,np.float32([[k,0,50-f[4]*h*k],[0,k,50-f[5]*h*k]]),(100,100));cv2.putText(a,f'{f[0]}.{f[1]}',(1,10),0,.35,(0,0,0),3);cv2.putText(a,f'{f[0]}.{f[1]}',(1,10),0,.35,(80,255,255),1);I.append(a)
    I+=[I[0]*0]*(36-len(I));rows+=[np.hstack(I[:18]),np.hstack(I[18:])]
cv2.imwrite('zf.jpg',np.vstack(rows))
B={};x,y=.62,.1;near=max(0,1-np.hypot(x,y)/1.9)
for f in P:
    e=min(np.hypot(x-f[3],y-f[4]),np.hypot(x-f[3],y+f[4])+.1);s=-e+near*(.55*f[5]+.5*f[6])+(1-near)*.4*f[6]
    if f[0] not in B or s>B[f[0]][0]:B[f[0]]=(s,f)
I=[]
for s,f in sorted(B.values(),key=lambda z:-z[0])[:80]:
    g=grab(f[0],f[2]);h=g.shape[0]
    for k in f[7]:cv2.circle(g,(int(k[17][0]*h),int(k[17][1]*h)),int(k[17][2]*h),(0,220,255),max(2,h//120))
    g=cv2.resize(g,(180,135),interpolation=3);cv2.putText(g,f'{f[0]}.{f[1]}',(2,12),0,.42,(0,0,0),3);cv2.putText(g,f'{f[0]}.{f[1]}',(2,12),0,.42,(80,255,80),1);I.append(g)
cv2.imwrite('zp.jpg',np.vstack([np.hstack(I[a:a+10]) for a in range(0,80,10)]))

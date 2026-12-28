import json,sys,cv2,numpy as np
A='../any2/site/';S=json.load(open(A+'shots.json'));P=json.load(open(A+'pics.json'));D=json.load(open('rank.json'));mv=D['mv'];B={}
def pic(i,h=150,W=200):
    v=mv[i];n=v['n'];b=n//15
    if b not in B:B[b]=open(A+f's/{b:03d}.webp','rb').read()
    o,l=P[n][1][v['j']];g=cv2.imdecode(np.frombuffer(B[b][o:o+l],np.uint8),1);g=cv2.resize(g,(int(h*S[n]['ar']),h));p=np.int32(np.array(v['p'])*h);cv2.polylines(g,[p],False,(0,0,0),5,16);cv2.polylines(g,[p],False,(40,220,255),3,16);cv2.circle(g,tuple(map(int,p[-1])),6,(40,220,255),-1,16)
    c=np.zeros((h+2,W+2,3),np.uint8);g=g[:,:W];c[:h,:g.shape[1]]=g;return c
if __name__=='__main__':
    a,b=int(sys.argv[1]),int(sys.argv[2]);R=[]
    for q in D['keep'][a:b]:
        r=[pic(q['i'])]+[pic(x[0]) for x in q['t'][:6]];cv2.putText(r[0],str(q['i']),(5,18),0,.6,(80,255,80),2);R.append(np.hstack(r))
    cv2.imwrite(sys.argv[3],np.vstack(R))

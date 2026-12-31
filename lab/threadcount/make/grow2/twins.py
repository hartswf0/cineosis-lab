import json,cv2,numpy as np
D='/tmp/claude-0/s/267548595198/scratchpad/';E=np.load('all.npz')['E'].astype(np.float32);P=json.load(open('pack.json'));F=json.load(open(D+'game/dev/films.json'))['films']+P['films'];N=len(F);R='/home/user/threadcount-films/v/'
def im(n):
    if n<4992:p=f'{D}game/dev/v/{n}.bin'
    else:p=f'store/v/{n}.bin'
    try:d=open(p,'rb').read()
    except OSError:return None
    f=F[n];o=f[4][0];return cv2.imdecode(np.frombuffer(d[o:o+f[4][1]],np.uint8),1)
def sm(n):
    x=im(n)
    if x is None:return None
    g=cv2.cvtColor(x,6);r=np.where(g.max(1)>30)[0];c=np.where(g.max(0)>30)[0]
    if len(r)>40 and len(c)>40:g=g[r[0]:r[-1]+1,c[0]:c[-1]+1]
    z=cv2.GaussianBlur(cv2.resize(g,(32,24),interpolation=3),(0,0),1).astype(np.float32).ravel();z-=z.mean();return z/(np.linalg.norm(z)+1e-6)
T=np.zeros((N,768),np.float32)
for n in range(N):
    z=sm(n)
    if z is not None:T[n]=z
L=[]
for a in range(0,N,1000):
    e=E[a:a+1000]@E.T;t=T[a:a+1000]@T.T
    for i,j in zip(*np.where((e>.86)&(t>.85)|(e>.93)&(t>.6)|(t>.965)&(e>.75))):
        if a+i<j:L.append([int(a+i),int(j),round(float(e[i,j]),3),round(float(t[i,j]),3),F[a+i][6]==F[j][6]])
json.dump(L,open('twins.json','w'));print(len(L),'same film',sum(l[4] for l in L))
known=[(1751,6535),(2079,9462),(1568,6744),(2578,8914),(3749,5955),(1741,8702),(2562,6703),(3426,6589),(2217,7816),(1688,9978),(2683,8123),(3978,8123),(6418,9836),(1411,5953),(3271,9425),(2549,8351),(4275,10326),(4035,5983),(2612,7878),(3446,9531),(2287,5640),(4051,5372),(4827,7147),(2874,8282),(1646,7570),(1548,9211),(3896,8028)]
S={(l[0],l[1]) for l in L};print('missed',[(k,round(float(E[k[0]]@E[k[1]]),2),round(float(T[k[0]]@T[k[1]]),2)) for k in known if k not in S])
X=[l for l in L if not l[4]];X.sort(key=lambda l:l[2]+l[3]);print('other film',len(X));c=9
for pg in range(min(2,(len(X)+80)//81)):
    q_=X[pg*81:pg*81+81];g=np.full((9*100,c*206,3),20,np.uint8)
    for q,(a,b,e,t,_) in enumerate(q_):
        y,z=q//c*100,q%c*206
        for k,n in enumerate((a,b)):g[y+12:y+98,z+k*101:z+k*101+100]=cv2.resize(im(n),(100,86))
        cv2.putText(g,f"{a} {b} {e:.2f} {t:.2f}",(z,y+10),0,.36,(0,255,255),1)
    cv2.imwrite(f'tw{pg}.jpg',g)

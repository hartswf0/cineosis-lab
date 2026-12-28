"""Two bodies in one picture -> how they stand to each other: gap between heads, who is higher, whether they face each other, whether a hand is on the other."""
import pickle,json,numpy as np,os,glob
def size(k):
    c=k[:,2]>.35;s=[]
    if c[5]and c[6]:s.append(np.linalg.norm(k[5,:2]-k[6,:2]))
    n=(k[5,:2]+k[6,:2])/2
    if c[11]and c[12]:s.append(.62*np.linalg.norm(n-(k[11,:2]+k[12,:2])/2))
    h=c[:5]
    if h.sum()>1:s.append(1.5*np.linalg.norm(k[:5,:2][h].mean(0)-n))
    return max(s) if s else 0
def seg(p,a,b):
    t=np.clip(((p-a)@(b-a))/(((b-a)**2).sum()+1e-9),0,1);return np.linalg.norm(p-a-t*(b-a))
def pair(A,B):
    a,b=A['k'],B['k'];sa,sb=size(a),size(b)
    if min(sa,sb)<.07 or (a[:5,2]>.35).sum()<2 or (b[:5,2]>.35).sum()<2 or a[5:7,2].max()<.4 or b[5:7,2].max()<.4:return None
    ha,hb=[k[:5,:2][k[:5,2]>.35].mean(0) for k in(a,b)];s=max(sa,sb);d=(hb-ha)/s
    if np.linalg.norm(d)<.25:return None
    def hand(k,m):  # a wrist on the other's body, and on the far side of it is an arm around
        r=9
        n=(m[5,:2]+m[6,:2])/2;hp=(m[11,:2]+m[12,:2])/2;hd=m[:5,:2][m[:5,2]>.3].mean(0)
        for w in(9,10):
            if k[w,2]>.4:r=min(r,seg(k[w,:2],n,hp),seg(k[w,:2],m[5,:2],m[6,:2]),np.linalg.norm(k[w,:2]-hd)*.8)
        return r/s
    t=min(hand(a,b),hand(b,a));ww=min([np.linalg.norm(a[i,:2]-b[j,:2]) for i in(9,10) for j in(9,10) if a[i,2]>.4 and b[j,2]>.4] or [9])/s
    def look(k,to):
        e=[k[i,:2] for i in(3,4) if k[i,2]>.3]
        if not e:return 0
        v=k[0,:2]-np.mean(e,0);return float(np.clip((v@to)/(np.linalg.norm(to)*size(k)*.3+1e-9),-1,1))
    return dict(d=d,gap=float(np.linalg.norm(d)),r=min(sa,sb)/s,t=float(t),ww=float(ww),f=(look(a,hb-ha),look(b,ha-hb)),s=float(s),a=A,b=B,q=min(A['s'],B['s']))
def best(o):  # how much it looks like holding, 0..
    return 1.3*max(0,1-o['gap']/1.7)+.9*max(0,1-o['t']/.6)+.35*max(0,1-o['ww']/.4)+.3*sum(o['f'])/2+.3*min(o['s'],.5)+.4*(o['q']-.6)
def load():
    R=[]
    for p in('p_old.pkl','p_new.pkl','p_love.pkl'):
        if not os.path.exists(p):continue
        for i,v in pickle.load(open(p,'rb')).items():
            for t,B in v:
                for x in range(len(B)):
                    for y in range(x+1,len(B)):
                        o=pair(B[x],B[y])
                        if o:o.update(i=i,t=t,src=p[2:5],v=best(o));R.append(o)
    return R

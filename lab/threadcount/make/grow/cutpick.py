import json,numpy as np
D={}
for k in range(4):D.update(json.load(open(f'cut{k}.json')))
def cut(d):
    if len(d)<3:return None
    a=np.array(d);m=np.median(a[:,1])
    for t,x,c,h in a:
        if t>1.35:return None
        if t>.02 and (x>8 and c<.55 and x>3*m or x>22 and c<.75 and x>3*m or x>5 and c<.35 and h>.6 or h>1.1 and x>8 and c<.7 or h>.55 and x>16 and x>4*m or x>6 and x>12*max(m,.5) or h>.9 and x>8 and x>2.5*m):return round(float(t),2)
    # a slow change: is the picture after a second still the same one? (dissolves are left to motion)
C={int(n):c for n,d in D.items() if (c:=cut(d)) is not None}
C.update({n:min(C.get(n,9),.1) for n in(2119,3611,3650,2594,4624)}) # slow changes, found by eye
if __name__=='__main__':
    print(len(C),'of',len(D),'old',sum(n<1382 for n in C))
    for n in(3778,3614,2119,3611,1754,3650,2594,2202,4938,3898,1941,4574,2115,4624):
        a=sorted(D[str(n)],key=lambda q:-q[1] if q[0]<1.35 else 0)[0];print(n,C.get(n),a,'med',round(np.median([q[1] for q in D[str(n)]]),1))
    json.dump(C,open('cuts.json','w'))

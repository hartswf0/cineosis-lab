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
if __name__=='__main__':
    print(len(C),'of',len(D))
    json.dump(C,open('cuts.json','w'))

"""Films and their stills together in small files, so one fetch brings a whole match. The shots with hand-checked movements come first, in the smallest files."""
import json,cv2,os,glob
A='../any2/site/';S=json.load(open(A+'shots.json'));P=json.load(open(A+'pics.json'));pool=json.load(open('pool.json'));rest=json.load(open('rest.json'))
for f in glob.glob('site/v/*'):os.remove(f)
c=cv2.VideoCapture('clip/tree.mp4');c.set(1,int(3.2*25));_,g=c.read();tree=cv2.imencode('.webp',cv2.resize(g,(320,240)),[64,70])[1].tobytes()
first=list(dict.fromkeys(v['n'] for v in pool));order=first+[n for n in range(len(S)) if n not in set(first)];B={};out=[None]*len(S);pk=[-1,None,0]
def book(p):
    if p not in B:B[p]=open(p,'rb').read()
    return B[p]
def new():
    if pk[1]:pk[1].close()
    pk[0]+=1;pk[1]=open(f'site/v/{pk[0]:03d}.mp4','wb');pk[2]=0
new()
for q,n in enumerate(order):
    s=S[n];o,l=s['at'];v=book(A+f"v/{s['pack']:03d}.mp4")[o:o+l];b=book(A+f's/{n//15:03d}.webp')
    parts=[v]+[b[x:x+y] for x,y in P[n][0]]+[b[x:x+y] for x,y in P[n][1]]+([tree] if n==107 else []);T=sum(map(len,parts))
    if q==len(first) or pk[2] and pk[2]+T>(650e3 if q<len(first) else 1.6e6):new()
    at=[]
    for x in parts:at.append([pk[2],len(x)]);pk[1].write(x);pk[2]+=len(x)
    a=len(P[n][0]);out[n]=[s['film'],s['title'],s['year'],s['src'],s['ar'],pk[0],at[0],at[1:1+a],at[1+a:]]
pk[1].close()
for v in pool:
    if v['w']=='tree':v['j']=len(P[107][1])
json.dump(out,open('site/shots.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump([[v['n'],v['j'],v['t'],v['d'],v['p'],v.get('w',0)] for v in pool+rest],open('site/moves.json','w'),separators=(',',':'))
os.system(f'cp {A}a/*.json site/a/; cp {A}find.js {A}moves.js match.js site/')
z=[os.path.getsize(f) for f in glob.glob('site/v/*')];print(len(z),max(z)/1e6,sum(z)/1e6);print(sum(os.path.getsize(f) for f in glob.glob('site/a/*'))/1e6)

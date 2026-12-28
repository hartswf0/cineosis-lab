import json,cv2,numpy as np,base64,glob
R=json.load(open('cres.json'));B={}
for f in glob.glob('site/s/*.json'):B.update(json.load(open(f)))
RJ=json.load(open('raw.json'));rows=[]
def pic(i):
    n,j,t,w=RJ[i];return cv2.resize(cv2.imdecode(np.frombuffer(base64.b64decode(B[str(n)]['s'][j]),np.uint8),1),(216,150))
for r in R:
    q=cv2.resize(cv2.imread(r['q']),(216,150)) if 'q' in r else pic(r['i']);row=[cv2.copyMakeBorder(q[4:-4,4:-4],4,4,4,4,0,value=(0,210,255))]
    for i,s in r['r']:
        a=pic(i).copy();cv2.putText(a,f'{s:.2f}',(4,14),0,.45,(80,255,80),1);row.append(a)
    rows.append(np.hstack(row))
cv2.imwrite('c.jpg',np.vstack(rows),[1,82])

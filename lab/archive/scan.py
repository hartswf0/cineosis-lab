"""Scan the pool with public-domain labels. python scan.py 1800 working_directory
Only decoded pixels and file digests feed the search index. Requires curl, OpenCV, NumPy.
"""
import os,sys
os.environ['OPENBLAS_NUM_THREADS']='1'
import json,collections,subprocess,time,concurrent.futures as cf
from pathlib import Path
import numpy as np

from signals import scan
base=Path(__file__).resolve().parent.parent
out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
sources=json.load(open(base/'attrib/sources.json'))
shots=json.load(open(base/'odyssey/all/library.json'))['shots']+json.load(open(base/'markov/library.json'))['shots']
old={s['id'] for s in json.load(open(base/'match/index.json'))['rows']}
by=collections.defaultdict(list)
for s in shots:
 k=s['video'].split('/')[4]
 v=sources.get(k,{})
 if s['id'] not in old and 'publicdomain' in (v.get('license')or'') and (v.get('conf') or 0)>=1 and 3.3<=s['dur']<=9 and v.get('url'):
  by[k].append(s)
for v in by.values():v.sort(key=lambda v:abs(4-v['dur']))
sel=[v[i]for i in range(8)for v in by.values()if i<len(v)]
print('pool',len(sel),len(by),flush=True)
import cv2,tempfile,hashlib
t=time.time()
def one(s):
 try:
  f=out/(s['id']+'.npz')
  if f.is_file() and 'sha' in np.load(f):return 1
  body=subprocess.run(["curl","-fsSL","--max-time","22","--max-filesize","3600000",s["video"]],capture_output=True)
  if body.returncode:return "http"+str(body.returncode)
  with tempfile.NamedTemporaryFile(suffix='.mp4') as h:
   h.write(body.stdout);h.flush()
   cap=cv2.VideoCapture(h.name,cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,1])
   fps=cap.get(cv2.CAP_PROP_FPS)
   if not (1<fps<121):return 'invalid'
   images=[];j=0
   while cap.grab() and j<fps*9.2:
    if j>=round((len(images)+.5)*fps/6):
     ok,frm=cap.retrieve()
     if not ok:break
     images.append(cv2.cvtColor(cv2.resize(frm,(64,48),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY))
    j+=1
   cap.release()
   g=np.asarray(images)
  if len(g)<18 or abs(len(g)/6-s['dur'])>.32:return 'len'
  a=scan(g)
  np.savez(f,features=a,sha=hashlib.sha256(body.stdout).hexdigest(),fps=fps)
  return 1
 except Exception as e:return str(e)[:45]
with cf.ThreadPoolExecutor(7) as pool:
 res=collections.Counter()
 for i,k in enumerate(pool.map(one,sel[:int(sys.argv[1])])):
  res[k]+=1
  if (i+1)%20==0:print(i+1,res,round(time.time()-t,2),flush=True)
 print(res,round(time.time()-t,2),flush=True)

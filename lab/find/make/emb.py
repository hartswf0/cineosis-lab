"""Read every still once with SAM 2.1 and keep the reading, so any prompt can be tried again in an instant."""
import sam2 as S,torch,json,pickle,cv2,os,sys,time
from track import path
torch.set_num_threads(4);J=json.load(open('recut.json'));me=int(sys.argv[1]);S.load();torch.set_num_threads(4);t0=time.time();os.makedirs('emb',exist_ok=True)
for q,(i,t) in enumerate(J):
    f=f'emb/{i}_{t}.pt'
    if os.path.exists(f):continue
    c=cv2.VideoCapture(path(i));c.set(1,int(t*(c.get(5) or 25)));_,g=c.read()
    with torch.autocast("cpu",torch.bfloat16):e=S.embed(g)
    torch.save([x.half() for x in e],f+'.x');os.rename(f+'.x',f)
    if q%20==me:print(q,len(J),round(time.time()-t0),flush=True)
print('done',flush=True)

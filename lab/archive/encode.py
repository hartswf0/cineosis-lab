"""CPU-only OpenAI CLIP B/32, frozen weights, no model-hub client at runtime."""
"""Re-encode the 696 verified study thumbnails with the frozen CLIP image tower.
python encode.py checkpoint.bin thumbnail_directory output.bin
Requires PyTorch, NumPy, Pillow. Each thumbnail is named <id>.jpg.
"""
from pathlib import Path
import hashlib,time,os,json,sys
os.environ.update(OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',MKL_NUM_THREADS='1',OMP_WAIT_POLICY='PASSIVE',HF_HUB_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1')
import numpy as np,torch
from torch.nn import functional as F
home=Path(__file__).resolve().parent
torch.set_num_threads(1);torch.set_num_interop_threads(1)
model=Path(sys.argv[1]);sha='a63082132ba4f97a80bea76823f544493bffa8082296d62d71581a4feff1576f'
with open(model,'rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==sha
a=torch.load(model,map_location='cpu',weights_only=True)

sd={k[13:]:v.contiguous() for k,v in a.items() if k.startswith('vision_model.')}
proj=a['visual_projection.weight']
del a
def ln(x,n):
 return F.layer_norm(x,(768,),sd[n+'.weight'],sd[n+'.bias'],1e-5)
def lin(x,n):return F.linear(x,sd[n+'.weight'],sd[n+'.bias'])
for j in range(12):
 stem='encoder.layers.%d.self_attn.'%j
 for p in ['weight','bias']:
  sd[stem+'qkv.'+p]=torch.cat([sd.pop(stem+q+'_proj.'+p) for q in 'qkv'],0)
@torch.inference_mode()
def image(x):
 b=len(x)
 x=F.conv2d(x,sd['embeddings.patch_embedding.weight'],stride=32).flatten(2).transpose(1,2)
 x=torch.cat([sd['embeddings.class_embedding'][None,None,:].expand(b,-1,-1),x],dim=1)
 x=ln(x+sd['embeddings.position_embedding.weight'],'pre_layrnorm')
 for j in range(12):
  p='encoder.layers.%d.'%j
  r=ln(x,p+'layer_norm1')
  q,k,v=lin(r,p+'self_attn.qkv').reshape(b,50,3,12,64).permute(2,0,3,1,4).unbind(0)
  h=F.scaled_dot_product_attention(q,k,v).transpose(1,2).reshape(b,50,768)
  x=x+lin(h,p+'self_attn.out_proj')
  y=lin(ln(x,p+'layer_norm2'),p+'mlp.fc1')
  x=x+lin(y*torch.sigmoid(1.702*y),p+'mlp.fc2')
 return F.normalize(F.linear(ln(x[:,0],'post_layernorm'),proj),dim=-1)
mean=torch.tensor([.48145466,.4578275,.40821073]).view(1,3,1,1)
std=torch.tensor([.26862954,.26130258,.27577711]).view(1,3,1,1)
def embed(x):
 t=torch.from_numpy(x).permute(0,3,1,2).contiguous().float()
 return image((t/255-mean)/std).numpy()

from PIL import Image
def crop(p):
 with Image.open(p) as im:
  w,h=im.size;scale=224/min(w,h)
  iw,ih=int(scale*w+.0001),int(scale*h+.0001)
  x,y=round((iw-224)/2),round((ih-224)/2)
  return np.asarray(im.convert('RGB').resize((iw,ih),Image.Resampling.BICUBIC).crop((x,y,x+224,y+224)))

records=json.loads((home/'supplement.json').read_bytes())
images=[]
for name,expected in records.items():
 p=Path(sys.argv[2])/(name+'.jpg')
 if hashlib.sha256(p.read_bytes()).hexdigest()!=expected:raise ValueError(name+' has changed')
 images.append(crop(p))
out=np.concatenate([embed(np.stack(images[i:i+16]))for i in range(0,len(images),16)])
assert np.allclose(np.linalg.norm(out,axis=1),1,atol=1e-5)
np.clip(np.rint(out*150),-127,127).astype('i1').tofile(sys.argv[3])
print(hashlib.sha256(Path(sys.argv[3]).read_bytes()).hexdigest())

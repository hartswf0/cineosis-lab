"""Which way does this thing face? Orient-Anything on a crop -> azimuth (0 = towards us), height of the camera, roll, and how sure."""
import torch,numpy as np,cv2,json,sys
from transformers import Dinov2Config,Dinov2Model
X='/tmp/claude-0/s/267548595198/scratchpad/ext/orient/'
class Net(torch.nn.Module):
    def __init__(s,dim,cfg):
        super().__init__();s.dinov2=Dinov2Model(Dinov2Config(**{k:v for k,v in json.load(open(X+cfg)).items() if k not in('architectures','torch_dtype','transformers_version','model_type')}))
        class M(torch.nn.Module):
            def __init__(q):
                super().__init__();n=900 if False else OUT;q.net1=torch.nn.Sequential(torch.nn.Linear(dim,n),torch.nn.BatchNorm1d(n),torch.nn.ReLU());q.net2=torch.nn.Sequential(torch.nn.Linear(n,n),torch.nn.BatchNorm1d(n))
            def forward(q,x):return q.net2(q.net1(x))
        s.down_sampler=M()
    def forward(s,x):return s.down_sampler(s.dinov2(pixel_values=x).last_hidden_state[:,0])
def load(f,dim,cfg):
    global OUT;W=torch.load(X+f,map_location='cpu',weights_only=True);OUT=W['down_sampler.net2.0.weight'].shape[0];n=Net(dim,cfg);W={k.replace('attention.attention.query','attention.q_proj').replace('attention.attention.key','attention.k_proj').replace('attention.attention.value','attention.v_proj').replace('attention.output.dense','attention.o_proj'):v for k,v in W.items()};r=n.load_state_dict(W,strict=False);assert not r.missing_keys and not r.unexpected_keys,(r.missing_keys[:3],r.unexpected_keys[:3]);return n.eval()
def prep(g):  # square, padded with white as in training views
    h,w=g.shape[:2];m=max(h,w);q=np.full((m,m,3),127,np.uint8);q[(m-h)//2:(m-h)//2+h,(m-w)//2:(m-w)//2+w]=g;q=cv2.resize(q,(224,224),interpolation=cv2.INTER_AREA)[:,:,::-1]/255.
    return torch.from_numpy(((q-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1).astype(np.float32))
def read(n,G):
    with torch.no_grad():p=n(torch.stack([prep(g) for g in G])).numpy()
    a=p[:,:360].argmax(1);l=p[:,360:540].argmax(1)-90;ro=p[:,540:-2].argmax(1)-(p.shape[1]-542)//2;c=np.exp(p[:,-2:]);return np.stack([a,l,ro,c[:,0]/c.sum(1)],1)

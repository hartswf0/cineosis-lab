"""SAM 2.1 large, asked properly: a box round the whole person, points on head, chest and hips, and 'not this' on the other person's face."""
import torch,cv2,numpy as np,time;torch.set_num_threads(4)
from transformers import Sam2Model
X='/tmp/claude-0/s/267548595198/scratchpad/ext/sam2'
def load():
    global N;N=Sam2Model.from_pretrained(X).eval()
M,SD=torch.tensor([.485,.456,.406])[:,None,None],torch.tensor([.229,.224,.225])[:,None,None]
def embed(g):
    r=cv2.resize(g,(1024,1024),interpolation=cv2.INTER_LINEAR)[:,:,::-1].copy();x=(torch.from_numpy(r).permute(2,0,1).float()/255-M)/SD
    with torch.inference_mode():return N.get_image_embeddings(x[None])
def ask(e,box=None,pos=(),neg=(),multi=False):  # all in 0-1 of the frame; -> logits 256x256, score
    k=dict(image_embeddings=e,multimask_output=multi)
    if box is not None:k['input_boxes']=torch.tensor([[box]],dtype=torch.float32)*1024
    P=[*pos,*neg]
    if P:k['input_points']=torch.tensor([[P]],dtype=torch.float32)*1024;k['input_labels']=torch.tensor([[[1]*len(pos)+[0]*len(neg)]])
    with torch.inference_mode():o=N(**k)
    m,s=o.pred_masks[0,0],o.iou_scores[0,0];j=int(s.argmax());return m[j].float().numpy(),float(s[j])
if __name__=='__main__':
    t=time.time();load();print('load',time.time()-t);g=np.zeros((480,640,3),np.uint8)
    for _ in range(3):t=time.time();e=embed(g);a=time.time();m,s=ask(e,[.2,.2,.8,.8],[(.5,.5)],[(.1,.1)]);print('embed',round(a-t,1),'ask',round(time.time()-a,2),m.shape)

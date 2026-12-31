# tiny pictures of all shots, 1024 to a sheet, for the wall. python3 thumbs.py dev|store
import json,io,sys
from PIL import Image,ImageEnhance
from concurrent.futures import ProcessPoolExecutor
G='/tmp/claude-0/s/267548595198/scratchpad/game/dev/'
W,H,PER,COL=40,30,1024,64
def one(a):
    n,path,cut,ar=a
    try:
        b=open(path,'rb').read();im=Image.open(io.BytesIO(b[cut[0]:cut[0]+cut[1]])).convert('RGB')
        w,h=im.size;k=.965 # no black edge
        cw,ch=(h*k*4/3,h*k) if w/h>4/3 else (w*k,w*k*.75)
        t=im.crop(((w-cw)/2,(h-ch)/2,(w+cw)/2,(h+ch)/2)).resize((W,H),Image.LANCZOS)
        return ImageEnhance.Color(ImageEnhance.Contrast(t).enhance(1.25)).enhance(1.35)
    except Exception as e: return None
def sheets(films,root,out,first):
    with ProcessPoolExecutor(4) as P: T=list(P.map(one,[(i,f'{root}v/{first+i}.bin',f[4],f[3]) for i,f in enumerate(films)],chunksize=64))
    print('missing',sum(t is None for t in T))
    tot=0
    for s in range(0,len(T),PER):
        L=T[s:s+PER];o=Image.new('RGB',(COL*W,-(-len(L)//COL)*H))
        for i,t in enumerate(L):
            if t:o.paste(t,(i%COL*W,i//COL*H))
        b=io.BytesIO();o.save(b,'WEBP',quality=52,method=6);open(f'{out}t{s//PER}.webp','wb').write(b.getvalue());tot+=len(b.getvalue())
    print(len(T),'shots',tot)
d=json.load(open(G+'films.json'));m=json.load(open(G+'more/more.json'))
sheets(d['films'],G,G,0);sheets(m['films'],G+'more/',G+'more/',m['from'])

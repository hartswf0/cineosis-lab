import json,struct,io,sys
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
F=json.load(open('site/films.json'))['films']
def one(n):
    c=F[n][4]; b=open(f'site/v/{n}.bin','rb').read(); s=b[c[0]:c[0]+c[1]]
    im=Image.open(io.BytesIO(s)).convert('RGB'); h=72; w=round(h*F[n][3]); im=im.resize((w,h),Image.LANCZOS); o=io.BytesIO(); im.save(o,'WEBP',quality=46,method=6); return o.getvalue()
with ThreadPoolExecutor(4) as x: L=list(x.map(one,range(len(F))))
open('site/thumbs.bin','wb').write(struct.pack('<H',len(L))+b''.join(struct.pack('<H',len(q)) for q in L)+b''.join(L))
print(len(L),sum(map(len,L)))

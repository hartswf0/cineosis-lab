import sys,glob
from PIL import Image,ImageDraw
d,a,b,st=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]);cols=int(sys.argv[5]) if len(sys.argv)>5 else 8;F=[f'{d}/{i:04d}.jpg' for i in range(a,b,st)]
import os
F=[f for f in F if os.path.exists(f)];I=[Image.open(f) for f in F];w,h=I[0].size;s=min(1,2000/(cols*w));w2,h2=int(w*s),int(h*s);o=Image.new('RGB',(cols*w2,-(-len(I)//cols)*h2))
for i,x in enumerate(I):
  x=x.resize((w2,h2));ImageDraw.Draw(x).text((4,h2-14),F[i][-8:-4],fill='red');o.paste(x,(i%cols*w2,i//cols*h2))
o.save('strip.png');print(o.size)

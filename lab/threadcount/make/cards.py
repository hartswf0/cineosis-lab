import json,io
from PIL import Image,ImageDraw
F=json.load(open('site/films.json'))['films'];O=json.load(open('cards_raw.json'));W,H=200,150
im=Image.new('RGB',(12*W,7*H))
for r,k in enumerate(O):
  for i,c in enumerate(O[k][:12]):
    L=F[c['n']][4];b=open(f"site/v/{c['n']}.bin",'rb').read();a=sum(L[:1+c['j']]);s=Image.open(io.BytesIO(b[a:a+L[1+c['j']]])).convert('RGB').resize((int(H*c['ar']),H));d=ImageDraw.Draw(s);d.line([(p[0]*H,p[1]*H) for p in c['p']],fill='#ffd400',width=5);d.text((4,4),f"{k}{i} {c['n']}",fill='red');im.paste(s.crop((0,0,W,H)),(i*W,r*H))
im.save('cards.jpg',quality=85)

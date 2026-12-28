"""Pack thumbnail previews already in the Lab, and the three ICARO visual search views.
Run after constellations.py. This makes preview textures only. It never changes a shot or score."""
import json,os,hashlib,io
from PIL import Image, ImageOps
from pathlib import Path
a=Path(__file__).resolve().parent
lab=a.parent
match=lab/'match'
covers=json.loads((a/'groups.json').read_bytes())['covers']
rows=json.loads((a/'records.json').read_bytes())['rows']
meta=json.loads((a/'catalog.json').read_bytes())
q=next(k for k,r in enumerate(rows) if r[9]==0)
near=(a/'near.bin').read_bytes()
seeds=[q]+[int.from_bytes(near[q*64+t:q*64+t+2],'little') for t in range(0,64,2)]
start=[k for k in seeds if rows[k][7]&1]
keys=list(dict.fromkeys(covers+start))
ids=[rows[k][0] for k in keys]
sheet=Image.new('RGB',(12*144,108*((len(keys)+11)//12)))
for j,k in enumerate(keys):
    p=lab/'thumbs'/(ids[j]+'.jpg')
    if not p.exists() and os.environ.get('FROM_CACHE'):p=Path(os.environ['FROM_CACHE'])/(str(k)+'.jpg')
    im=Image.open(p).convert('RGB')
    sheet.paste(ImageOps.fit(im,(144,108),method=Image.Resampling.LANCZOS),(j%12*144,j//12*108))
sheet.save(a/'covers.webp',quality=78,method=5)
sets=[Image.new('RGB',(36*80,30*60)) for i in range(3)]
offset=json.loads((match/'offsets.json').read_bytes())
for i,(pack,st,n,b) in enumerate(offset):
    with open(match/'film'/(str(pack)+'.bin'),'rb')as f:
        f.seek(st+n)
        im=Image.open(io.BytesIO(f.read(b))).convert('RGB')
    for j,d in enumerate(sets):
        tile=im.crop((160*(j+1),0,160*(j+2),120))
        d.paste(tile.resize((80,60),Image.Resampling.LANCZOS),(i%36*80,i//36*60))
for d,name in zip(sets,['flow','heat','shape']):
    d.save(a/(name+'.webp'),quality=82,method=4)
header={'revision':meta['revision'],'tiles':keys,'opening':seeds,'seed':q,'cover':covers,'groupSizes':list(map(len,json.loads((a/'groups.json').read_bytes())['groups'])),'icaroSHA':hashlib.sha256((match/'tune.bin').read_bytes()).hexdigest()}
(a/'preview.json').write_text(json.dumps(header,separators=(',',':'))+'\n')
print(len(keys),sum(f.stat().st_size for f in a.glob('*.webp')))

import json,subprocess,os
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';R=json.load(open(S+'game/res.json'));w=json.load(open(S+'game/site/ways.json'))
H={}
for h in w['heads']:
    if h[6]>=.16:H[h[0]]=max(H.get(h[0],0),h[6])
print(len(H))
def f(n):
    o=S+f'ad/src/{n}.mp4'
    if os.path.exists(o):return
    r=R.get(str(n))
    if not r:
        c=json.load(open(S+'game/site/films.json'))['films'][n][4][0];open(o,'wb').write(open(S+f'game/site/v/{n}.bin','rb').read(c));return
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-t','9','-i',r[4],'-an','-vf',"scale='min(1440,iw)':-2",'-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',o],timeout=100)
with ThreadPoolExecutor(8) as e:list(e.map(f,sorted(H,key=lambda n:-H[n])))
print('got',len(os.listdir(S+'ad/src')))

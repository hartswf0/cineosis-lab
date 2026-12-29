import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/';R=json.load(open(S+'game/res.json'));F=json.load(open(S+'game/site/films.json'))['films']
def f(n):
    o=S+f'ad/src/{n}.mp4';r=R.get(str(n))
    if not os.path.exists(o):
        if r:subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-t','9','-i',r[4],'-an','-vf',"scale='min(1440,iw)':-2",'-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',o],timeout=80)
        else:open(o,'wb').write(open(S+f'game/site/v/{n}.bin','rb').read(F[n][4][0]))
    return n,r and r[:4],F[n][1],F[n][0][:40]
with ThreadPoolExecutor(6) as e:
    for r in e.map(f,map(int,sys.argv[1:])):print(*r)

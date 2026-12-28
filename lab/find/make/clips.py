import json,os,subprocess
from concurrent.futures import ThreadPoolExecutor
from track import path
os.makedirs('v',exist_ok=True)
def cut(i):
    f=f'v/{i}.mp4'
    if os.path.exists(f):return
    subprocess.run(['ffmpeg','-v','error','-y','-t','5.6','-i',path(i),'-an','-vf','scale=-2:288,format=yuv420p','-fpsmax','25','-c:v','libx264','-profile:v','main','-preset','medium','-crf','32','-g','50','-threads','1','-movflags','+faststart','t_'+i+'.mp4'],check=True);os.rename('t_'+i+'.mp4',f)
with ThreadPoolExecutor(4) as e:list(e.map(cut,[c['id'] for c in json.load(open('../more/picked.json')) if path(c['id'])]))
print('clips MB',sum(os.path.getsize('v/'+f) for f in os.listdir('v'))/1e6)

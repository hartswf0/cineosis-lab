import pickle,json,os,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor
from track import path
BAD={2,5,6,8,43,67,60,87,88,91,95,96,97,157,156,162,168,130,360,185,193,203,205,206,207,250,251,417,257,326,285,311,293,308,320,325,329,341,352,354,357,384,395,407,393,340,348,183,192,337,338,339,25,57,116,277,367,392,364}
K=pickle.load(open('cand.pkl','rb'));L='/home/user/cineosis-lab/lab/';SP='/tmp/claude-0/s/267548595198/scratchpad/'
R=json.load(open(L+'turn/index/rights.json'));S={s['id']:s for s in json.load(open(L+'lab-data.json'))['shots']};S.update({k:v for k,v in json.load(open(SP+'work/extra.json')).items() if k not in S})
os.makedirs('clips',exist_ok=True);o=[]
def cut(n):
    q,i,s,l,u,v,c,fr,ar,cu,ext=K[n];f=f'clips/{n}.mp4'
    if not os.path.exists(f):subprocess.run(['ffmpeg','-v','error','-y','-ss',f'{s/12:.3f}','-i',path(i),'-t',f'{l/12+.04:.3f}','-an','-vf',"scale=-2:'min(432,ih)',format=yuv420p",'-fpsmax','30','-c:v','libx264','-profile:v','main','-preset','slow','-crf','27','-g','30','-threads','1','-movflags','+faststart',f],check=True)
    a=S[i];r=R[a['slug']];assert r['public_domain_status']=='public_domain'
    return dict(id=n,shot=i,film=a['slug'],title=a['title'] or a['slug'],year=a.get('year'),by=r.get('creator'),src=r.get('source_url'),dur=round(l/12,3),ar=round(float(ar),4),body=int(fr<.55),path=[[round(float(x),4),round(float(y),4)] for x,y in u])
with ThreadPoolExecutor(4) as e:o=list(e.map(cut,[n for n in range(len(K)) if n not in BAD]))
open('site/shots.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in o)+'\n]')
print(len(o),'phrases',len({x['shot'] for x in o}),'shots',len({x['film'] for x in o}),'films')

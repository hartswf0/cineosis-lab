import json,os,urllib.request,time,shutil,sys
from concurrent.futures import ThreadPoolExecutor
S='/tmp/claude-0/s/267548595198/scratchpad/grow/';L='/home/user/cineosis-lab/lab/'
C=json.load(open(L+'cache/corpus.json'));P=json.load(open(S+'pick.json'))
def g(i):
    o=S+'th/'+i+'.jpg'
    if os.path.exists(o):return 1
    if os.path.exists(L+'thumbs/'+i+'.jpg'):os.symlink(L+'thumbs/'+i+'.jpg',o);return 1
    for k in range(3):
        try:
            b=urllib.request.urlopen(urllib.request.Request(C[i]['thumbnailUrl'],headers={'user-agent':'archive-study'}),timeout=30).read();open(o+'.t','wb').write(b);os.rename(o+'.t',o);return 1
        except Exception as e:err=repr(e)[:80];time.sleep(4*(k+1))
    print(i,err);return 0
t=time.time()
with ThreadPoolExecutor(5) as e:R=list(e.map(g,P))
print(sum(R),len(R),time.time()-t)

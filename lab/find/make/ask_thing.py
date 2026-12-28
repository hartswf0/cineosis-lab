import json,time,urllib.request
Q='''car front view headlights|car driving toward camera|car parked side view|old automobile three quarter view|car rear view driving away|horse head close up|horse standing in profile|dog looking at camera|dog in profile|cat face|cow looking at camera|locomotive approaching|steam train side view|airplane on runway|propeller plane nose close up|jet flying|truck driving|tractor in field|bus arriving|ship bow|motorboat|bird close up|movie camera on tripod|empty chair|telephone on desk|fire engine|pig|sheep|motorcycle rider|helicopter|elephant zoo|lion|rocking horse toy|toy car|statue of a horse|goat'''.split('|')
o={}
for q in Q:
    for t in range(4):
        try:
            r=json.load(urllib.request.urlopen(urllib.request.Request('https://www.movingimagearchive.com/api/search',json.dumps(dict(query=q)).encode(),{'content-type':'application/json','user-agent':'archive-study'}),timeout=40));break
        except Exception as e:r=None;print(q,repr(e)[:80],flush=True);time.sleep(8)
    o[q]=r;json.dump(o,open('ask.json','w'));time.sleep(2.2)
print('done')

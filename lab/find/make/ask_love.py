import json,time,urllib.request
Q="""couple embracing|man and woman hugging|couple kissing|kiss on the cheek|mother holding baby|mother hugging child|father holding child|couple holding hands|couple dancing close together|slow dance|wedding couple|children hugging|family hugging reunion|soldier returning home embrace|arm around shoulder|friends arms around each other|resting head on shoulder|hand on cheek tender|looking into each other's eyes|couple in love romantic scene|child kissing mother|old couple together|hugging a dog|baby in arms|couple walking arm in arm|woman laughing close up|man laughing close up|child laughing|person crying tears|sad face close up|surprised face|shocked expression|angry man shouting|frightened face|worried expression|person smiling at camera|disgusted face|sleeping face eyes closed|baby crying|making funny faces|yawning|singing face close up|thinking frowning man|audience laughing|child sad""".split('|')
o={}
for q in Q:
    for t in range(4):
        try:
            r=json.load(urllib.request.urlopen(urllib.request.Request('https://www.movingimagearchive.com/api/search',json.dumps(dict(query=q)).encode(),{'content-type':'application/json','user-agent':'archive-study'}),timeout=40));break
        except Exception as e:r=None;print(q,repr(e)[:80],flush=True);time.sleep(8)
    o[q]=r;json.dump(o,open('ask.json','w'));time.sleep(2.5)
print('done')

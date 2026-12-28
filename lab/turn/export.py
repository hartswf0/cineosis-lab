"""SECOND HAND · page data, edit list and source ledger.   python3 export.py line.jsonl rights.json looksdir cut_in.json verify.json outdir"""
import json, sys, os, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from solve import Pool, Looks
lj, rj, lk, cf, vf, out = sys.argv[1:7]; P = Pool(lj, rj); K = Looks(P, lk); R = json.load(open(rj)); cut = json.load(open(cf)); V = json.load(open(vf)); os.makedirs(out, exist_ok=True)
lab = {s['id']: s for s in json.load(open(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/lab-data.json'))['shots']}; lab.update({k: v for k, v in P.shots.items() if k not in lab})
real = [s for s in cut['shots'] if s['film']]
for s in real:
    a = lab.get(s['id'], {}); r = R[s['film']]; s.update(title=a.get('title') or s['film'], year=a.get('year'), source=r.get('source_url'), creator=r.get('creator'), collection=r.get('original_collection'), rights=r.get('public_domain_status'), clip_start=a.get('start'), mirrored=False, rotated=False); s['o'] = [round(float(v), 4) for v in s['o']]
cut['tick']['file'] = os.path.basename(cut['tick']['file']); json.dump(cut, open(out+'/cut.json', 'w'), indent=0)
tc = lambda f, r=24: '%02d:%02d:%02d:%02d' % (f//(3600*r), f//(60*r) % 60, f//r % 60, f % r); E = ['TITLE: SECOND HAND', 'FCM: NON-DROP FRAME', '']
for n, s in enumerate(real, 1):
    i = round(((s['clip_start'] or 0)+s['src_in'])*24); E += [f"{n:03d}  AX       V     C        {tc(i)} {tc(i+s['dur'])} {tc(s['at'])} {tc(s['at']+s['dur'])}", f"* FROM CLIP NAME: {s['title']}", f"* SOURCE: {s['source']}  CLIP {s['id']}  CROP centre {s['o'][2]:.3f},{s['o'][3]:.3f} width {s['o'][8]:.3f}  LINE {s['phi']:.1f}", '']
open(out+'/second-hand.edl', 'w').write('\n'.join(E))
M = [f"# SECOND HAND · sources and rights", '', f"{len(real)} shots from {len({s['film'] for s in real})} films. {cut['seconds']} s, {cut['fps']} fps, picture {cut['size'][0]}x{cut['size'][1]}.", '',
     'Rights column: the status each film carries on its movingimagearchive.com page (`public_domain_status`), read on 2026-12-28. It is the archive\'s statement, not a legal clearance by us. Every film links to the archive.org item it came from.', '',
     'Transforms: crop only. No shot is mirrored, rotated, slowed, zoomed or retimed. Sources faster or slower than 24 fps are sampled to 24 at their own speed.', '', 'Larger originals: four shots (the noon clock, one pair of chimneys in the jam, the man, the sea) take their picture from the archive.org originals instead of the 320x240 clips, at the same moment and framing: BERLIN.AVI (512x384) and gov.archives.arc.45021.mpeg (720x480 interlaced; its 24 film frames a second were recovered from the 30 of the video). Their sound is unchanged.', '', f"Tick: {cut['tick']['source']} (https://freesound.org/s/170445/), used at 100 ms or less per tick.", '', 'Sound under the picture is each shot\'s own track, except: ' + '; '.join(b['why'] for b in cut['beds']) + '; the man\'s own track (voices) is left out.', '',
     '| # | time | frames | line | film | year | maker | collection | rights | source |', '|---|---|---|---|---|---|---|---|---|---|']
c = lambda x: str(x if x not in (None, '') else '–').replace('|', '/').replace('\n', ' ')[:90]
for n, s in enumerate(real, 1): M.append(f"| {n} | {s['at']/24:.2f} | {s['dur']} | {s['theta']}° | {c(s['title'])} | {c(s['year'])} | {c(s['creator'])} | {c(s['collection'])} | {c(s['rights'])} | [{c((s['source'] or '').split('/')[-1])}]({s['source']}) |")
open(out+'/LEDGER.md', 'w').write('\n'.join(M)+'\n')
# the wall: strongest crop of each shot, at most 1280 (one 4096 px texture)
q = K.q.copy(); q[~K.ok] = -9; seen, keep = set(), []; used = {s['id'] for s in real}
quota = {}; fc = {}
for k in np.argsort(-(q+.5*np.isin(K.ids, list(used)))):
    b = int(round(K.phi[k]/15)) % 12
    if q[k] < -1 or K.ids[k] in seen or quota.get(b, 0) >= 150 or fc.get(K.films[k], 0) >= 2: continue
    seen.add(K.ids[k]); fc[K.films[k]] = fc.get(K.films[k], 0)+1; quota[b] = quota.get(b, 0)+1; keep.append(int(k))
    if len(keep) == 1280: break
n, C = len(keep), 32; rows = -(-n//C); A = np.zeros((rows*96, C*128, 3), np.uint8)
for i, k in enumerate(keep): A[i//C*96:i//C*96+96, i % C*128:i % C*128+128] = cv2.resize(cv2.imread(f'{lk}/{k}.jpg'), (128, 96), interpolation=cv2.INTER_AREA)
cv2.imwrite(out+'/wall.jpg', A, [1, 80]); X = K.V[keep]; U, S, Vt = np.linalg.svd(X-X.mean(0), full_matrices=False); Y = X@Vt[:64].T; Y /= np.linalg.norm(Y, axis=1, keepdims=True); np.clip(np.round(Y*127), -127, 127).astype(np.int8).tofile(out+'/wall.bin')
f = lambda v: [round(float(x), 2) for x in v[keep]]
json.dump(dict(n=n, d=64, cols=C, rows=rows, phi=f(K.phi), bar=f(K.bar), dark=f((K.pol == -1)*K.bar2), lum=f(K.lum), live=f(K.live), looks=[[lab.get(K.ids[k], {}).get('title') or K.films[k], lab.get(K.ids[k], {}).get('year'), R[K.films[k]].get('source_url')] for k in keep]), open(out+'/wall.json', 'w'))
json.dump({k: v for k, v in V.items()}, open(out+'/verify.json', 'w')); print(n, 'on the wall', quota)

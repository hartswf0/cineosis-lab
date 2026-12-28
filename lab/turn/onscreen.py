"""SECOND HAND · second look, on what the viewer would actually see: the crop.
   python3 onscreen.py line.jsonl rights.json clip.onnx tokenizer.json outdir [per_angle]
For the strongest looks at each 15 deg: fetch the frame, then measure
  bar     a hand is a strip unlike BOTH its sides (pole, limb, road, gun), not just the edge of something; re-centres the crop on the strip
  meaning CLIP of the crop itself (LAION ViT-B/32), so repulsion acts on what is on screen
  text    zero-shot, to keep words out
writes outdir/looks.json, outdir/looks.npy, outdir/<k>.jpg"""
import json, os, sys, tempfile, urllib.request, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import line; from solve import Pool, ad; from verify import angle
cv2.setNumThreads(1)
LAB = ['person', 'human hands or arms', 'face', 'animal', 'machine', 'building or wall', 'landscape', 'vehicle', 'sky', 'text, title card or document', 'computer screen or diagram', 'object', 'tree or plant', 'water', 'weapon']
def bar(g, phi):
    """g: grey crop. returns (strength 0..1, offset px, width px): the strip through the centre that differs from both sides"""
    h, w = g.shape; R = int(h*.46); M = cv2.getRotationMatrix2D((w/2, h/2), phi, 1); r = cv2.warpAffine(g, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    c = r[h//2-R:h//2+R, w//2-R:w//2+R].astype(np.float32); P = c.reshape(8, -1, c.shape[1])[:, :, :].mean(1) if c.shape[0] % 8 == 0 else np.stack([q.mean(0) for q in np.array_split(c, 8)])
    I = np.cumsum(np.concatenate([np.zeros((8, 1)), P], 1), 1); m = lambda a, b: (I[:, b]-I[:, a])/(b-a); best = (0, 0, 0, 0); n = P.shape[1]
    for wd in (4, 6, 9, 13, 18, 25, 34):
        for off in range(-wd//2-3, wd//2+4):
            a = n//2+off-wd//2; b = a+wd; s = max(5, wd//2+2)
            if a-s < 0 or b+s > n: continue
            C, L, Q = m(a, b), m(a-s, a), m(b, b+s); d1, d2 = C-L, C-Q
            for sg in (1, -1):
                v = np.minimum(sg*d1, sg*d2); q = float(np.clip(v, 0, 45).mean()/45*(v > 5).mean())
                if q > best[0]*(1.0 if wd > best[2] else 1.0)+1e-6 or (q > best[0]*.92 and wd > best[2] and abs(off) <= abs(best[1])): best = (max(q, best[0]*.92), off, wd, sg)
    return best
def look(j):
    sid, url, local, L = j; tmp = None; O = []
    try:
        p = local
        if not (p and os.path.exists(p)):
            d = urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'archive-study'}), timeout=60).read(); fd, tmp = tempfile.mkstemp(suffix='.mp4'); os.write(fd, d); os.close(fd); p = tmp
        c = cv2.VideoCapture(p, cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1]); i = 0; W = {l['f']: l for l in L}; last = max(W)
        while i <= last and c.grab():
            if i in W:
                l = W[i]; ok, f = c.retrieve(); o = list(l['o']); g = cv2.cvtColor(line.crop(f, o, (256, 192)), cv2.COLOR_BGR2GRAY); b = bar(g, l['phi'])
                if b[0] > .12 and b[1]:                                   # put the strip, not its edge, on the centre
                    t = np.radians(l['phi']); dx, dy = np.cos(t)*b[1]/256*o[8], np.sin(t)*b[1]/256*o[8]*f.shape[1]/f.shape[0]
                    cw, ch = o[8], o[8]*.75*f.shape[1]/f.shape[0]; o[2] = float(np.clip(o[2]+dx, cw/2, 1-cw/2)); o[3] = float(np.clip(o[3]+dy, ch/2, 1-ch/2))
                k = line.crop(f, o, (256, 192)); G = cv2.cvtColor(k, cv2.COLOR_BGR2GRAY); b2 = bar(G, l['phi'])
                O.append((dict(id=sid, f=i, fps=l['fps'], n=l['n'], phi=l['phi'], s=l['s'], o=o, film=l['film'], url=url, w=l['w'], bar=round(max(b[0], b2[0]), 3), one=round(angle(cv2.GaussianBlur(G, (0, 0), 1.2))[1], 3), aerr=round(abs(ad(angle(cv2.GaussianBlur(G, (0, 0), 1.2))[0], l['phi'])), 1), width=b2[2], off=int(b2[1]), pol=int(b2[3]), bar2=round(b2[0], 3), lum=round(float(G.mean())/255, 3), con=round(float(G.std())/255, 3), sharp=round(float(cv2.Laplacian(G, cv2.CV_32F).std()), 2)), k))
            i += 1
    except Exception as e: print('miss', sid, repr(e)[:80])
    finally:
        if tmp: os.unlink(tmp)
    return O
if __name__ == '__main__':
    lj, rj, onnx, tk, out = sys.argv[1:6]; per = int(sys.argv[6]) if len(sys.argv) > 6 else 90; os.makedirs(out, exist_ok=True)
    P = Pool(lj, rj); want = {}
    for b in range(0, 180, 15):
        k = np.where(np.abs(ad(P.phi, b)) < 7)[0]; k = k[np.argsort(-(P.sc[k]-.02*np.abs(ad(P.phi[k], b))+.15*np.minimum(P.hold[k], 2)/2))]; seen = {}
        for j in k:
            i = P.C[j]['id']; f = P.C[j]['film']
            if seen.get(i, 0) >= 1 or seen.get(f, 0) >= 3: continue
            seen[i] = 1; seen[f] = seen.get(f, 0)+1; want.setdefault(i, {})[P.C[j]['f']] = P.C[j]
            if sum(1 for q in seen if q in P.shots) >= per*(4 if b == 0 else 1): break
    J = [(i, P.shots[i]['video'], os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), P.shots[i]['clip']) if P.shots[i]['clip'] else None, list(v.values())) for i, v in want.items()]; print(len(J), 'shots', flush=True)
    with ProcessPoolExecutor(6) as ex: A = [x for r in ex.map(look, J, chunksize=4) for x in r]
    import onnxruntime as ort; from tokenizers import Tokenizer
    S = ort.InferenceSession(onnx); T = Tokenizer.from_file(tk).compile(); mean, sd = np.array([.48145466, .4578275, .40821073]), np.array([.26862954, .26130258, .27577711])
    pad = lambda q: [x for x in T.encode(q).ids if x][:77]+[0]*(77-len([x for x in T.encode(q).ids if x][:77]))
    ti = np.array([pad('a film still of '+q) for q in LAB]); z = np.zeros((1, 3, 224, 224), np.float32)
    tv = S.run(['text_embeds'], {'input_ids': ti, 'attention_mask': (ti > 0).astype(np.int64), 'pixel_values': z})[0]; tv /= np.linalg.norm(tv, axis=1, keepdims=True); one = ti[:1]
    V = []
    for a in range(0, len(A), 16):
        B = np.stack([((cv2.resize(k, (224, 224))[..., ::-1]/255.-mean)/sd).transpose(2, 0, 1) for _, k in A[a:a+16]]).astype(np.float32)
        v = S.run(['image_embeds'], {'input_ids': one, 'attention_mask': (one > 0).astype(np.int64), 'pixel_values': B})[0]; V.append(v/np.linalg.norm(v, axis=1, keepdims=True))
    V = np.concatenate(V); Q = np.exp(100*V@tv.T); Q /= Q.sum(1, keepdims=True); R = []
    for n, (d, k) in enumerate(A): d['lab'] = {LAB[j]: round(float(Q[n, j]), 3) for j in Q[n].argsort()[::-1][:4]}; d['txt'] = round(float(Q[n, 9]+Q[n, 10]), 3); R.append(d); cv2.imwrite(f'{out}/{n}.jpg', k, [1, 86])
    json.dump(R, open(out+'/looks.json', 'w')); np.save(out+'/looks.npy', V.astype(np.float32)); print(len(R), 'looks')

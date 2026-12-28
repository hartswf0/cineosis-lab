"""TURN · organ 1+2: find physical rotation (any body, any noun) and peripheral / camera motion in every archive shot.

For each shot: decode to 160x120, dense optical flow (DIS) on adjacent native frames (every 2nd pair), averaged to a 40x30
field. For every centre and three radii, least squares splits the flow in the disc into translation + rotation + the rest.
A real turning thing: rotation explains the disc's flow, its centre does not travel, and the sign holds in time.
Writes one JSON line per shot (resumable).   python3 scan.py out.jsonl [workers]
"""
import json, os, sys, tempfile, urllib.request, numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor, as_completed
cv2.setNumThreads(1)
HERE = os.path.dirname(os.path.abspath(__file__)); LAB = os.path.dirname(HERE)
R = (4, 7, 11)                       # radii in cells of 4 px (of 160x120)
MAXS = 13.0                          # seconds read per shot
def kern(r):
    y, x = np.mgrid[-r:r+1, -r:r+1].astype(np.float32); m = (x*x+y*y <= r*r).astype(np.float32)
    return m, x*m, y*m, float((m*(x*x+y*y)).sum()), float(m.sum())
K = {r: kern(r) for r in R}
f2 = lambda a, k: cv2.filter2D(a, -1, k, borderType=cv2.BORDER_CONSTANT)   # correlation

def scan(path):
    cap = cv2.VideoCapture(path); fps = cap.get(5) or 25; W, H = cap.get(3), cap.get(4)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_ULTRAFAST)
    prev = None; i = 0; T = []; om = {r: [] for r in R}; ex = {r: [] for r in R}; per = []; cam = []; diff = []
    small = None
    while True:
        ok, f = cap.read()
        if not ok or i/fps > MAXS: break
        if i % 4 in (0, 1) or fps < 20:
            g = cv2.cvtColor(cv2.resize(f, (160, 120), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
            if (i % 4 == 1 or fps < 20) and prev is not None:
                fl = dis.calc(prev, g, None); q = cv2.resize(fl, (40, 30), interpolation=cv2.INTER_AREA)
                u, v = q[..., 0], q[..., 1]; T.append((i-.5)/fps)
                diff.append(float(cv2.absdiff(prev, g).mean()))
                e = u*u+v*v
                for r in R:
                    m, kx, ky, I, n = K[r]
                    mu, mv = f2(u, m)/n, f2(v, m)/n
                    tot = f2(e, m) - n*(mu*mu+mv*mv)                      # flow energy about the mean
                    w = (f2(v, kx) - f2(u, ky))/I                         # rad / frame, + = clockwise on screen
                    rot = w*w*I
                    # centre must stand still relative to the rim; the rest of the energy counts against it
                    ex[r].append((rot/(tot + n*(mu*mu+mv*mv) + n*.02)).astype(np.float16)); om[r].append(w.astype(np.float16))
                b = np.concatenate([q[:4].reshape(-1, 2), q[-4:].reshape(-1, 2), q[:, :4].reshape(-1, 2), q[:, -4:].reshape(-1, 2)])
                per.append(float(np.hypot(*b.T).mean())); mb = np.median(b, 0); cam.append([float(mb[0]), float(mb[1])])
            prev = g
        i += 1
    cap.release()
    if len(T) < 6: return None
    T = np.array(T); dt = np.median(np.diff(T)); n = max(5, int(round(.8/dt))); best = []
    for r in R:
        E_ = np.stack(ex[r]).astype(np.float32); O = np.stack(om[r]).astype(np.float32)
        sg = np.sign(O)*E_
        c = np.cumsum(np.concatenate([np.zeros_like(sg[:1]), sg]), 0); L = min(n, len(T))
        S = (c[L:]-c[:-L])/L                                              # signed, explained rotation over .8 s
        A = np.abs(S); A[:, :2] = A[:, -2:] = 0; A[:, :, :2] = A[:, :, -2:] = 0
        for _ in range(2):
            k = np.unravel_index(A.argmax(), A.shape); s = float(A[k])
            if s < .25: break
            t0, y, x = k; w = np.median(O[t0:t0+L, y, x])*fps
            # how long it lasts at that place
            ok = (sg[:, y, x]*np.sign(S[k]) > .3); a = b_ = t0+L//2
            while a > 0 and ok[max(0, a-3):a].any(): a -= 1
            while b_ < len(T)-1 and ok[b_+1:b_+4].any(): b_ += 1
            best.append([round(s, 3), r*4, round((x+.5)/40, 3), round((y+.5)/30, 3), round(float(w), 3), round(float(T[a]), 2), round(float(T[b_]), 2), round(float(T[t0]), 2)])
            A[max(0, t0-L):t0+L] = 0
    best.sort(key=lambda b: -b[0])
    cam = np.array(cam)
    return dict(fps=round(fps, 3), w=int(W), h=int(H), dur=round(i/fps, 2), rot=best[:4], per=round(float(np.mean(per)), 3), perv=round(float(np.std(per)), 3),
                cam=[round(float(x), 3) for x in (*cam.mean(0), *cam.std(0))], diff=round(float(np.mean(diff)), 2))

def job(s):
    sid, url, local = s; tmp = None
    try:
        if local and os.path.exists(local): p = local
        else:
            for k in range(3):
                try: data = urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'archive-study'}), timeout=60).read(); break
                except Exception:
                    if k == 2: raise
            fd, tmp = tempfile.mkstemp(suffix='.mp4'); os.write(fd, data); os.close(fd); p = tmp
        r = scan(p); return sid, r, None
    except Exception as e: return sid, None, repr(e)[:120]
    finally:
        if tmp: os.unlink(tmp)

if __name__ == '__main__':
    out = sys.argv[1]; done = {json.loads(l)['id'] for l in open(out)} if os.path.exists(out) else set()
    S = [s for s in json.load(open(os.path.join(LAB, 'lab-data.json')))['shots'] if s['video'].startswith('http') and s['id'] not in done]
    PRI = {l: 0 for l in ('machine','object','hands','vehicle','person','animal','pattern')}
    S.sort(key=lambda s: (PRI.get((s['subjects'] or [{'label': ''}])[0]['label'], 1), hash(s['id']) % 997))   # likely turners first; everything is scanned
    J = [(s['id'], s['video'], os.path.join(LAB, s['clip']) if s['clip'] else None) for s in S]
    if len(sys.argv) > 3: J = [j for j in map(tuple, json.load(open(sys.argv[3]))) if j[0] not in done]     # [[id, url, local|null], ...]
    with ProcessPoolExecutor(int(sys.argv[2]) if len(sys.argv) > 2 else 8) as ex_, open(out, 'a') as f:
        for k, fu in enumerate(as_completed([ex_.submit(job, j) for j in J])):
            sid, r, e = fu.result(); f.write(json.dumps(dict(id=sid, **(r or {}), **({'err': e} if e else {})))+'\n')
            if k % 50 == 0: f.flush(); print(k, len(J), flush=True)

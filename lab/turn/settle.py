"""SECOND HAND · build, re-measure every chosen shot on its own frames with a second, independent method, drop the ones that let go of
the line, build again, until nothing fails.   python3 settle.py line.jsonl rights.json looksdir tick cut.json mediadir [seed]"""
import sys, os, json, numpy as np, cv2, contextlib, io
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import build as B, render as R; from verify import angle; from solve import ad
def check(a):
    s, d = a; cv2.setNumThreads(1)
    try: F = R.frames(s, d, 24, (320, 240))
    except (SystemExit, Exception) as e: return 'unreadable or short'
    G = [cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (0, 0), 1.2) for f in F]; A = [angle(G[i]) for i in np.unique(np.linspace(0, len(G)-1, min(7, len(G))).astype(int))]
    e = [abs(ad(q[0], s['theta'])) for q in A]; lim = 6 if s['part'] == 'IV' else 11
    if np.median(e) > lim: return f'line measures {np.median(e):.0f} deg off'
    if max(e) > lim*2.2: return f'line lets go ({max(e):.0f} deg)'
    if s['part'] in ('III', 'IV') and np.mean([q[1] for q in A]) < .4: return 'line outvoted by the rest of the picture'
    if s['dur'] > 8:
        v = [float(np.abs(G[i].astype(int)-G[i-1]).mean()) for i in range(1, len(G))]
        if max(v) > max(14, 5*np.median(v)): return 'cut inside the shot'
if __name__ == '__main__':
    lj, rj, lk, tick, out, md = sys.argv[1:7]; seed = int(sys.argv[7]) if len(sys.argv) > 7 else 1; mem = out+'.checked.json'; M = json.load(open(mem)) if os.path.exists(mem) else {}
    base = list(B.X['ban']); os.makedirs(md, exist_ok=True); key = lambda s: f"{s['id']}@{s['src_in']}x{s['dur']}:{s['theta']}"
    with ProcessPoolExecutor(4) as ex:
        for it in range(25):
            B.X['ban'] = base+[k.split('@')[0] for k, v in M.items() if v]; b = io.StringIO()
            with contextlib.redirect_stdout(b): cut = B.build(lj, rj, lk, tick, out, seed)
            T = [s for s in cut['shots'] if s['film'] and s['part'] not in ('IV', 'V', 'VI') and s['id'] != B.X['fixed']['noon']['id'] and key(s) not in M]
            with ThreadPoolExecutor(8) as t: list(t.map(lambda s: R.media(s, md), T))
            r = list(ex.map(check, [(s, md) for s in T])); M.update({key(s): v for s, v in zip(T, r)}); json.dump(M, open(mem, 'w'), indent=0)
            n = sum(bool(v) for v in r); print(it, 'new', len(T), 'failed', n, b.getvalue().strip().split('\n')[-1], flush=True)
            if not n: break

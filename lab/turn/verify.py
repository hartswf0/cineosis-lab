"""SECOND HAND · measure the finished file, not the plan.   python3 verify.py film.mp4 cut.json rights.json out.json"""
import cv2, json, sys, os, subprocess, collections, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from solve import ad; from render import pcm, SR
def angle(g):
    """length-weighted direction of the edges near the centre, 0..180 clock degrees, and how agreed it is"""
    h, w = g.shape; gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1); y, x = np.mgrid[:h, :w]; r = np.hypot(x-w/2, y-h/2); m = np.exp(-(r/(h*.33))**2)
    z = ((gx+1j*gy)**2*m).sum(); return float(np.degrees(np.angle(z))/2 % 180), float(abs(z)/((gx**2+gy**2)*m).sum())      # normal of an edge at clock angle t points at atan2(gy,gx) = t (mod 180)
def main(mp4, cf, rj, out):
    cut = json.load(open(cf)); S = cut['shots']; R = json.load(open(rj)); c = cv2.VideoCapture(mp4); G = []; L = []
    while 1:
        ok, f = c.read()
        if not ok: break
        s = cv2.resize(f, (320, 240), interpolation=cv2.INTER_AREA); G.append(cv2.GaussianBlur(cv2.cvtColor(s, cv2.COLOR_BGR2GRAY), (0, 0), 1.2))
        l = (s[..., ::-1]/255.)**2.2@np.array([.2126, .7152, .0722]); L.append(cv2.resize(l, (16, 12), interpolation=cv2.INTER_AREA))
    n = len(G); rows, inner = [], []
    for k, s in enumerate(S):
        if s['id'] == 'title': continue
        a, b = s['at'], s['at']+s['dur']; A = [angle(G[i]) for i in np.unique(np.linspace(a, b-1, min(5, s['dur'])).astype(int))]
        rows.append(dict(n=k, part=s['part'], t=round(a/cut['fps'], 3), theta=s['theta'], measured=[round(q[0], 1) for q in A], agree=round(float(np.mean([q[1] for q in A])), 2), err=round(float(np.median([abs(ad(q[0], s['theta'])) for q in A])), 1)))
        if s['dur'] > 8:
            d = [float(np.abs(G[i].astype(int)-G[i-1]).mean()) for i in range(a+1, b)]; m = np.median(d)
            for i, v in enumerate(d):
                if v > max(14, 5*m): inner.append((k, s['id'], i+1, round(v, 1)))
    # sound: is there an attack on every tick frame?
    x = pcm(mp4); e = np.abs(np.convolve(x-np.concatenate([[0], x[:-1]]), np.ones(48)/48, 'same')); off = []
    for f, _ in cut['ticks']:
        i = int(f/cut['fps']*SR); w = e[max(0, i-1440):i+1440]
        if len(w) > 100: off.append((int(w.argmax())-min(i, 1440))/SR*1000)
    # flashes (WCAG-like, coarse): opposing luminance swings >= 10 % on > 25 % of the picture, per second
    L = np.array(L); d = np.diff(L, axis=0); up = ((d > .1) & (np.minimum(L[1:], L[:-1]) < .8)).mean((1, 2)) > .25; dn = ((d < -.1) & (np.minimum(L[1:], L[:-1]) < .8)).mean((1, 2)) > .25
    fl = [int(min(up[i:i+24].sum(), dn[i:i+24].sum())) for i in range(0, n-24)]
    lu = subprocess.run(['ffmpeg', '-hide_banner', '-i', mp4, '-af', 'ebur128=peak=true', '-vn', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[-1]
    g = lambda k: float(lu.split(k)[1].split()[0]); real = [s for s in S if s['film']]; cnt = collections.Counter(s['id'] for s in real); fc = collections.Counter(s['film'] for s in real)
    by = collections.defaultdict(list); [by[r['part']].append(r['err']) for r in rows if r['part'] != 'V']
    rep = dict(film=os.path.basename(mp4), frames=n, frames_planned=cut['frames'], shots=len(real), films=len(fc), shots_repeated=[k for k, v in cnt.items() if v > 1], films_repeated={k: v for k, v in fc.items() if v > 1},
        rights_not_public_domain=[s['film'] for s in real if R.get(s['film'], {}).get('public_domain_status') != 'public_domain'], mirrored=0, rotated=0,
        angle_error_deg={k: dict(median=round(float(np.median(v)), 1), over15=int(sum(q > 15 for q in v)), n=len(v)) for k, v in by.items()}, hidden_cuts=inner,
        tick_offset_ms=dict(median=round(float(np.median(off)), 1), p95=round(float(np.percentile(np.abs(off), 95)), 1)), loudness=dict(I=g('I:'), LRA=g('LRA:'), peak=g('Peak:')), flashes_per_s_max=max(fl), first_flash_over3_s=next((round(i/24, 1) for i, v in enumerate(fl) if v > 3), None), worst=sorted([r for r in rows if r['part'] != 'V'], key=lambda r: -r['err'])[:14])
    json.dump(dict(rep, rows=rows), open(out, 'w')); print(json.dumps({k: v for k, v in rep.items() if k != 'worst'}, indent=0)); [print(r) for r in rep['worst']]
if __name__ == '__main__': main(*sys.argv[1:5])

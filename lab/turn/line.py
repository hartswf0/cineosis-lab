"""SECOND HAND · the line organ: the one dominant line of a picture, whatever it is made of.

hand(img) -> best candidates [score, phi, cx, cy, scale, extent, dominance, contrast]
  phi    clock angle of the line in degrees, 0 = 12 o'clock, clockwise, modulo 180 (a line has no head)
  cx,cy  centre of the 4:3 crop (0..1 of the frame) that puts the line through the middle of the screen
  scale  crop width / largest 4:3 width that fits the live picture area
Nothing here rotates or mirrors a picture. It only looks for a crop in which the line already is a clock hand.
"""
import cv2, numpy as np
_lsd = None
def active(g):
    """live picture area without letterbox, pillarbox and rounded film-gate edges"""
    H, W = g.shape; c = g.max(0).astype(int); r = g.max(1).astype(int)
    c = np.percentile(g, 92, axis=0); r = np.percentile(g, 92, axis=1); th = 26
    xs = np.where(c > th)[0]; ys = np.where(r > th)[0]
    if len(xs) < W*.4 or len(ys) < H*.4: return None
    x0, x1, y0, y1 = xs[0], xs[-1]+1, ys[0], ys[-1]+1
    m = int(.03*W); return x0+m, y0+m, x1-m, y1-m
def hand(img, top=2):
    global _lsd
    if _lsd is None: _lsd = cv2.createLineSegmentDetector()
    h, w = img.shape[:2]; W = 320; H = int(round(h*W/w)); g = cv2.cvtColor(cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) if img.ndim == 3 else cv2.resize(img, (W, H))
    if g.std() < 14: return []
    A = active(g)
    if A is None: return []
    ax0, ay0, ax1, ay1 = A; aw, ah = ax1-ax0, ay1-ay0; fw = min(aw, ah*4/3)          # widest 4:3 crop
    if fw < 150: return []
    b = cv2.GaussianBlur(g, (0, 0), 1.2); L = _lsd.detect(b)[0]
    if L is None: return []
    L = L.reshape(-1, 4).astype(np.float64); d = L[:, 2:]-L[:, :2]; ln = np.hypot(*d.T); k = ln > 9; L, d, ln = L[k], d[k], ln[k]
    if not len(L): return []
    gx, gy = cv2.Sobel(b, cv2.CV_32F, 1, 0)/8, cv2.Sobel(b, cv2.CV_32F, 0, 1)/8; mag = np.hypot(gx, gy)
    M = (L[:, :2]+L[:, 2:])/2; phi = np.degrees(np.arctan2(d[:, 0], -d[:, 1])) % 180
    f_ = np.linspace(0, 1, 12); X = L[:, :1]+d[:, :1]*f_; Y = L[:, 1:2]+d[:, 1:]*f_
    con = mag[np.clip(Y, 0, H-1).astype(int), np.clip(X, 0, W-1).astype(int)].mean(1)
    out = []
    for i in np.argsort(-ln*np.minimum(con, 20))[:5]:
        a = np.radians(phi[i]); t = np.array([np.sin(a), -np.cos(a)]); n = np.array([-t[1], t[0]]); m = M[i]
        da = np.abs((phi-phi[i]+90) % 180-90)
        col = (da < 5) & (np.abs((M-m)@n) < 4+.02*ln)                                 # collinear pieces of the same line
        s0 = np.minimum((L[col][:, :2]-m)@t, (L[col][:, 2:]-m)@t); s1 = np.maximum((L[col][:, :2]-m)@t, (L[col][:, 2:]-m)@t)
        # length-weighted direction of the whole line
        q = np.exp(2j*np.radians(phi[col])); ph = np.degrees(np.angle((q*ln[col]).sum()))/2 % 180
        for sc in (1., .82, .66):
            cw = fw*sc; ch = cw*.75
            for u in np.linspace(s0.min(), s1.max(), 7):
                c = m+t*u
                if not (ax0+cw/2-1 <= c[0] <= ax1-cw/2+1 and ay0+ch/2-1 <= c[1] <= ay1-ch/2+1): continue
                R = ch/2; rel = (s0-u, s1-u)                                          # a clock face: the inscribed circle
                cov = np.zeros(48, bool); g_ = np.linspace(-R, R, 48)
                for p, r in zip(*rel): cov |= (g_ >= p-1) & (g_ <= r+1)
                ext = cov.mean(); bal = min(cov[:24].mean(), cov[24:].mean())
                if ext < .55: continue
                dist = np.hypot(*(M-c).T); inn = np.exp(-(dist/(R*.9))**2); e = ln*con*inn
                dom = float(e[da < 7].sum()/e.sum()); ct = float(np.average(con[col], weights=ln[col]))
                out.append([round(float(ext*dom*min(ct/14, 1)*(.7+.3*bal)), 3), round(float(ph), 1), round(c[0]/W, 4), round(c[1]/H, 4), round(sc, 2), round(float(ext), 2), round(dom, 2), round(ct, 1), round(float(cw/W), 3)])
    out.sort(key=lambda o: -o[0]); keep = []
    for o in out:
        if all(abs((o[1]-k[1]+90) % 180-90) > 12 for k in keep): keep.append(o)
        if len(keep) == top: break
    return keep
def crop(img, o, size=(640, 480)):
    h, w = img.shape[:2]; cw = o[8]*w; ch = cw*.75; x = o[2]*w-cw/2; y = o[3]*h-ch/2; s = size[0]/cw
    return cv2.warpAffine(img, np.float32([[s, 0, -x*s], [0, s, -y*s]]), size, flags=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)

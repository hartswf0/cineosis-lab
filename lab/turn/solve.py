"""SECOND HAND · choose the shots. Signed forces: geometry attracts, meaning repels.
   score = line strength  - angle error  + SCHISM * (1 - likeness to the last shots)  - same stock  - same film (forbidden)"""
import json, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); LAB = os.path.dirname(HERE)
ad = lambda a, b: (a-b+90) % 180-90
class Pool:
    def __init__(s, line_jsonl, rights_json):
        s.shots = {x['id']: x for x in json.load(open(LAB+'/lab-data.json'))['shots']}
        x = os.path.join(os.path.dirname(line_jsonl), 'extra.json')            # shots foraged for this film, not in the lab's corpus
        if os.path.exists(x): s.shots.update({k: v for k, v in json.load(open(x)).items() if k not in s.shots})
        E = np.load(LAB+'/cache/emb.npy').astype(np.float64); ids = json.load(open(LAB+'/cache/emb_ids.json'))
        # meaning without film stock: regress brightness, saturation, black-and-white and decade out of the CLIP vectors
        X = np.array([[1, a.get('lum') or 0, a.get('sat') or 0, float(bool(a.get('bw'))), ((a.get('decade') or 1955)-1955)/40, a.get('decade') is None] for a in (s.shots[i] for i in ids)], float)
        E = E/np.linalg.norm(E, axis=1, keepdims=True); E = E - X@np.linalg.lstsq(X, E, rcond=None)[0]; E /= np.linalg.norm(E, axis=1, keepdims=True)
        s.E = {i: E[k] for k, i in enumerate(ids)}
        R = json.load(open(rights_json)); s.C = []
        for l in open(line_jsonl):
            d = json.loads(l)
            if d.get('err') or not d.get('h_'): continue
            a = s.shots[d['id']]
            if R.get(a['slug'], {}).get('public_domain_status') != 'public_domain': continue
            sb = {q['label']: q['p'] for q in a['subjects'] or []}
            if sum(sb.get(k, 0) for k in ('text', 'diagram', 'screen')) > .35: continue
            for h in d['h_']: s.C.append(dict(id=d['id'], fps=d['fps'], f=h[0], n=d['n'], s=h[1], phi=h[2], o=h[1:], film=a['slug'], w=d['w']))
        s.phi = np.array([c['phi'] for c in s.C]); s.sc = np.array([c['s'] for c in s.C]); s.V = np.stack([s.E.get(c['id'], np.zeros(512)) for c in s.C]).astype(np.float32)
        s.lum = np.array([s.shots[c['id']].get('lum') or .3 for c in s.C]); s.sat = np.array([s.shots[c['id']]['sat'] or 0 for c in s.C])
        s.films = np.array([c['film'] for c in s.C]); s.ids = np.array([c['id'] for c in s.C])
        s.used_f, s.used_i = set(), set()
        # stability: how long the line stays within 5 degrees around this look (seconds)
        by = {}
        for k, c in enumerate(s.C): by.setdefault(c['id'], []).append(k)
        s.hold = np.zeros(len(s.C))
        for v in by.values():
            for k in v:
                n = 1
                for q in v[v.index(k)+1:]:
                    if s.C[q]['f']-s.C[k]['f'] <= (n+.6)*s.C[k]['fps']/2 and abs(ad(s.phi[q], s.phi[k])) < 5: n += 1
                    else: break
                s.hold[k] = n/2
    def pick(s, theta, prev=(), tol=4, secs=0, schism=.9, mask=None, bonus=None, rng=None, minscore=.32):
        e = np.abs(ad(s.phi, theta)); ok = (e <= tol) & (s.sc >= minscore) & (s.hold >= secs)
        if mask is not None: ok &= mask
        ok &= ~np.isin(s.films, list(s.used_f)) & ~np.isin(s.ids, list(s.used_i)); k = np.where(ok)[0]
        if not len(k): return None
        q = s.sc[k]*1.0 - .05*e[k]
        for j, p in enumerate(prev[-4:][::-1]):
            q -= schism*(s.V[k]@s.V[p])*(1, .5, .35, .25)[j]
        if len(prev): q += .25*np.abs(s.lum[k]-s.lum[prev[-1]]) + .15*np.abs(s.sat[k]-s.sat[prev[-1]])
        if bonus is not None: q += bonus[k]
        if rng is not None: q += rng.normal(0, .03, len(k))
        b = int(k[q.argmax()]); s.used_f.add(s.C[b]['film']); s.used_i.add(s.C[b]['id']); return b

LIVE = ('person', 'human hands or arms', 'face', 'animal', 'weapon', 'vehicle')
class Looks:
    """the pool as the viewer would see it: one entry per crop, from onscreen.py"""
    def __init__(s, P, d):
        s.C = json.load(open(d+'/looks.json')); s.V = np.load(d+'/looks.npy').astype(np.float64); C = s.C; a = lambda k: np.array([c[k] for c in C])
        s.phi, s.lum, s.bar, s.line, s.con, s.txt = a('phi'), a('lum'), a('bar'), a('s'), a('con'), a('txt'); s.ids, s.films = a('id'), a('film'); s.pol, s.width, s.off, s.bar2 = a('pol'), a('width'), a('off'), a('bar2'); s.one, s.aerr = a('one'), a('aerr')
        s.live = np.array([sum(c['lab'].get(l, 0) for l in LIVE) for c in C]); s.top = [next(iter(c['lab'])) for c in C]
        X = np.c_[np.ones(len(C)), s.lum, s.con]                                           # exposure is not meaning
        bw = np.array([float(bool((P.shots[i] or {}).get('bw'))) for i in s.ids]); X = np.c_[X, bw]
        E = s.V - X@np.linalg.lstsq(X, s.V, rcond=None)[0]; s.V = E/np.linalg.norm(E, axis=1, keepdims=True)
        H = {(c['id'], c['f']): P.hold[k] for k, c in enumerate(P.C)}; s.hold = np.array([H.get((c['id'], c['f']), 0) for c in C])
        s.q = .45*s.line + .55*s.bar; s.ok = (s.txt < .3) & (s.lum > .1) & (s.lum < .93) & (s.con > .07); s.used_f, s.used_i = set(), set()
        s.order = {i: P.shots[i] for i in set(s.ids)}
    def left(s, k): c = s.C[k]; return (c['n']-c['f'])/c['fps']
    def pick(s, theta, prev=(), tol=4, secs=0, dur=2, schism=.9, live=0., bar=.1, rng=None, wide=None):
        e = np.abs(ad(s.phi, theta)); ok = s.ok & (e <= tol) & (s.hold >= secs) & (s.bar >= bar)
        ok &= ~np.isin(s.films, list(s.used_f)) & ~np.isin(s.ids, list(s.used_i)); k = np.where(ok)[0]; k = k[[s.left(j) > dur/24+.15 for j in k]] if len(k) else k
        if not len(k): return None
        q = s.q[k] - .05*e[k] + live*s.live[k]
        for j, p in enumerate(prev[-4:][::-1]):
            q -= schism*(s.V[k]@s.V[p])*(1, .5, .35, .25)[j]
            if j < 2: q -= .12*np.array([s.top[i] == s.top[p] for i in k])
        if len(prev): q += .3*np.minimum(np.abs(s.lum[k]-s.lum[prev[-1]]), .4)
        if rng is not None: q += rng.normal(0, .03, len(k))
        return s.use(int(k[q.argmax()]))
    def use(s, b): s.used_f.add(s.C[b]['film']); s.used_i.add(s.C[b]['id']); return b

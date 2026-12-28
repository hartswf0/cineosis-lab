"""SECOND HAND · the score. Writes cut.json from the line index.   python3 build.py line.jsonl rights.json looksdir tick.mp3 cut.json [seed]
Clock law: the strongest line of every shot stands at the angle the score asks for.
  I    TICK    12 ticks of 30 deg, 60 -> 24 frames     one whole turn; the first is a clock at noon
  II   QUICKEN 24 ticks of 15 deg, 20 -> 6 frames
  III  FUSE    15 deg, 5 -> 2 frames (12 Hz): ticks become motion. No shot from I to here is longer than the one before it
  IV   JAM     the line stops upright; the world goes on changing behind it at 12 Hz
  V    TURN    silence; one man takes the bar from 12 to 3, uncut
  VI   REST    the line is the horizon
"""
import json, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from solve import Pool, Looks, ad
FPS = 24; X = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'authored.json')))
def build(line_jsonl, rights, looks, tick, out, seed=1):
    P = Pool(line_jsonl, rights); K = Looks(P, looks); rng = np.random.default_rng(seed); shots, ticks, prev, beds = [], [], [], []; t = 0
    K.used_i |= set(X['ban']); K.used_f |= set(X['ban_films']); [(K.used_f.add(a['film']), K.used_i.add(a['id'])) for a in X['fixed'].values()]
    pins = X['pins']; [K.used_i.add(v) for v in pins.values()]                 # reserved for their own places
    jam = [tuple(x) for x in X['jam_ids']]; jamk = {i: next(k for k, c in enumerate(K.C) if c['id'] == i and c['f'] == f) for i, f in jam}; [K.use(k) for k in jamk.values()]
    q0 = K.q.copy()
    def put(part, theta, dur, tick_db, k=None, a=None, **kw):
        nonlocal t
        if a: s = dict(id=a['id'], url=a['url'], film=a['film'], src_in=a['src_in'], o=a['o'], phi=a['phi'])
        else: c = K.C[k]; s = dict(id=c['id'], url=c['url'], film=c['film'], src_in=round(c['f']/c['fps']+1e-3, 4), o=[float(v) for v in c['o']], phi=float(c['phi']), bar=c['bar'], pol=c['pol'], width=c['width']); prev.append(k)
        s.update(part=part, theta=theta % 180, dur=int(dur), at=t, **kw); shots.append(s); t += int(dur)
        if tick_db is not None: ticks.append([s['at'], tick_db])
    def choose(part, i, theta, dur, tries, live=0., schism=X['schism'], before=None):
        key = f"{part}:{i}"
        if key in pins:
            j = [i for i in np.where(K.ids == pins[key])[0] if abs(ad(K.phi[i], theta)) < 8]
            if j: return K.use(max(j, key=lambda i: -abs(ad(K.phi[i], theta))))
            print('pin lost', key)
        for tol, secs, bar in tries:
            k = K.pick(theta, prev if before is None else before, tol, secs, dur, schism, live, bar, rng)
            if k is not None: return k
        raise SystemExit(f'no line at {theta % 180} for {key}')
    def step(part, theta, dur, tick_db, tries, live=0., schism=X['schism'], k=None, **kw):
        put(part, theta, dur, tick_db, choose(part, sum(s['part'] == part for s in shots), theta, dur, tries, live, schism) if k is None else k, **kw)
    held = ((4, 1.5, .5), (5, 1, .4), (6, 1, .25), (7, .5, .15), (8, 0, .1)); fast = ((3, 0, .5), (5, 0, .35), (6.5, 0, .2), (8, 0, .1))
    # III is cast from its end: the last three half turns get the cleanest bars there are, one line each, darker and thicker toward the jam
    clean = .7*K.one+.35*K.bar2-.03*K.aerr-.25*np.array([l == 'face' for l in K.top]); n = 97; last = {}; back = []
    wet = np.array([(c['lab'].get('water', 0)+c['lab'].get('landscape', 0) > .4) & (abs(ad(c['phi'], 90)) < 8) for c in K.C])
    for j in reversed(range(n-1-36, n)):
        u = 1-(n-1-j)/36; K.q = q0*.5+clean+u*(.3*(K.pol == -1)+.15*((K.width >= 13) & (K.width <= 34))); ok = K.ok.copy(); K.ok = ok & (K.one > .5) & ~wet
        last[j] = choose('III', j, 165+15*(j+1), 2, fast, 0, .5, back); back.append(last[j]); K.ok = ok
    K.q = q0+.35*K.one; ok = K.ok.copy(); K.ok = ok & ~wet     # no horizon is held before the last one
    put('I', 0, 84, -11, a=X['fixed']['noon'], mute=True, why='silent film')
    for j, d in enumerate((60, 54, 50, 46, 42, 38, 36, 34, 32, 30, 28)): step('I', 30*(j+1), d, -11, held, .5, level=-29, maxgain=12, fade_in=.01, fade_out=.03)
    for j in range(24): step('II', 15*j, round(20*(6/20)**(j/23)), -12-(j % 2), ((4, .5, .5),)+held[1:], .3, level=-27, maxgain=12)
    K.q = q0+.6*clean
    for j in range(n):
        u = j/(n-1); step('III', 165+15*(j+1), 5 if j < 8 else 4 if j < 18 else 3 if j < 30 else 2, -14-1.5*(j % 2)+4*u, fast, 0, .75, last.get(j), level=-27+6*u)
    K.ok = ok; assert shots[-1]['theta'] == 0, shots[-1]['theta']
    h = X['hiss']; beds.append(dict(id=h['id'], url=h['url'], src=h['src'], len=h['len'], at=0, dur=t, level=-47, fade_in=.4, fade_out=.01, why='the hiss of one old optical track runs under the ticks, so the first true silence is the man\'s'))
    t0 = t                                                                 # the jam is ordered by hand: the line thickens from a thread to a body
    for j, (i, f_) in enumerate(jam): put('IV', 0, 2, -9-(j % 2), jamk[i], mute=True)
    g = next(s for s in reversed(shots) if s['part'] == 'III')
    beds.append(dict(id=g['id'], url=g['url'], src=g['src_in'], len=2/FPS, at=t0, dur=t-t0, level=-21, to=5, grain=True, why='the sound jams with the line: one 83 ms grain of the last shot, repeated'))
    f = X['fixed']; m0 = t; put('V', 0, 262, None, a=f['man'], mute=True, why='voices on the track, left out'); sea0 = t; put('VI', 90, 136, None, a=f['sea'], mute=True)
    beds.append(dict(id=f['sea']['id'], url=f['sea']['url'], src=.75, len=4.9, at=m0+96, dur=t-m0-96, level=-28, fade_in=6.9, fade_out=1.8, why='the sea is heard under the turning bar before it is seen'))
    shots.append(dict(id='title', part='END', film=None, theta=None, phi=None, text='SECOND HAND', dur=66, at=t)); t += 66
    cut = dict(title='SECOND HAND', master=6, fps=FPS, size=[960, 720], seed=seed, frames=t, seconds=round(t/FPS, 3), rule='no rotation, no mirroring, no speed change, no zoom, no transition',
               tick=dict(file=tick, at=X['tick_at'], len=X['tick_len'], lead=0.026, source='Freesound 170445, TicTac of a wall clock, CC0'), ticks=ticks, beds=beds, shots=shots)
    json.dump(cut, open(out, 'w'), indent=0); e = [abs(ad(s['phi'], s['theta'])) for s in shots[:-3]]
    print(len(shots)-1, 'shots', len({s['film'] for s in shots})-1, 'films', cut['seconds'], 's', 'angle err mean/max', round(float(np.mean(e)), 2), round(float(max(e)), 2)); return cut
if __name__ == '__main__': build(*sys.argv[1:6], seed=int(sys.argv[6]) if len(sys.argv) > 6 else 1)

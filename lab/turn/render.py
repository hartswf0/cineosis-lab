"""SECOND HAND · build the film from its cut list, and nothing else.   python3 render.py cut.json out.mp4 mediadir [--only a:b]
cut.json: {fps, size, shots:[{id,url,src_in(s),dur(frames),o(line),theta,gain,...}], ticks:[frame,...], tick:{file,at,len}, ...}
Picture: one still crop per shot. No rotation, no mirroring, no speed change, no zoom, no transition.
Sound: each shot's own track under its own picture, levelled, plus one recorded clock tick on the ticks listed.
"""
import cv2, json, os, subprocess, sys, urllib.request, numpy as np, hashlib
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import line
SR = 48000; HI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hi')     # pictures re-taken from the archive's larger originals, same moment and framing
def media(s, d):
    p = os.path.join(d, s['id']+'.mp4')
    if not os.path.exists(p):
        b = urllib.request.urlopen(urllib.request.Request(s['url'], headers={'user-agent': 'archive-study'}), timeout=90).read(); open(p+'.part', 'wb').write(b); os.replace(p+'.part', p)
    return p
def title(s, size):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', tuple(size)); d = ImageDraw.Draw(im); f = ImageFont.load_default(size=size[1]//26)
    d.text((size[0]/2, size[1]/2), s['text'], fill=(235, 235, 235), font=f, anchor='mm'); g = np.asarray(im)[..., ::-1].copy(); z = np.zeros_like(g)
    return [z if k < 14 else g for k in range(s['dur'])]
def frames(s, d, fps, size):
    if s['id'] == 'title': return title(s, size)
    h = os.path.join(HI, s['id']+'.mp4'); c = cv2.VideoCapture(h if os.path.exists(h) else media(s, d)); sf = c.get(5) or 25; o = []; i = 0; f0 = int(round(s['src_in']*sf)); want = [f0+int(k*sf/fps+1e-6) for k in range(s['dur'])]; k = 0; last = None
    while k < len(want):
        ok = c.grab()
        if not ok: break
        if i == want[k]:
            ok, f = c.retrieve(); g = line.crop(f, s['o'], tuple(size)); last = g
            while k < len(want) and want[k] == i: o.append(g); k += 1
        i += 1
    if len(o) < len(want): raise SystemExit(f"short source: {s['id']} has {len(o)} of {len(want)} frames")
    return o
def pcm(path, a=0, n=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', f'{max(0, a):.5f}', '-i', path] + (['-t', f'{n:.5f}'] if n else []) + ['-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32).astype(np.float64)
db = lambda x: 10**(x/20)
def sound(cut, d):
    fps = cut['fps']; N = sum(s['dur'] for s in cut['shots']); mix = np.zeros(int(N/fps*SR)+SR); t = 0
    for s in cut['shots']:
        a, n = int(t/fps*SR), int(round(s['dur']/fps*SR)); t += s['dur']
        if s['id'] == 'title' or s.get('mute'): continue
        x = pcm(media(s, d), s['src_in']+s.get('snd_off', 0), s['dur']/fps+.05)[:n]
        if len(x) < 64: continue
        x = x-x.mean(); r = np.sqrt((x**2).mean())
        x = x*min(db(s.get('level', -24))/max(r, 1e-6), db(s.get('maxgain', 20))); x = np.tanh(x*1.2)/1.2
        e = np.ones(len(x)); fi, fo = int(s.get('fade_in', .002)*SR), int(s.get('fade_out', .004)*SR); fi, fo = min(fi, len(x)//2), min(fo, len(x)//2)
        e[:fi] *= np.linspace(0, 1, fi); e[-fo:] *= np.linspace(1, 0, fo); mix[a:a+len(x)] += x*e
    for b in cut.get('beds', []):                                            # a shot's own sound heard outside its own picture: {id,url,src,len,at,dur,level,fade_in,fade_out,grain}
        x = pcm(media(b, d), b['src'], b['len']); x = x-x.mean(); n = int(b['dur']/fps*SR)
        if b.get('grain'): w = np.minimum(1, np.minimum(np.arange(len(x)), np.arange(len(x))[::-1])/(.003*SR)); x = np.tile(x*w, n//len(x)+1)[:n]
        elif len(x) < n:                                                      # longer than its source: overlap it with itself, equal power
            v = int(.6*SR); u = np.linspace(0, np.pi/2, v); y = x.copy()
            while len(y) < n: y = np.concatenate([y[:-v], y[-v:]*np.cos(u)+x[:v]*np.sin(u), x[v:]])
            x = y
        x = x[:n]*db(b['level'])/max(1e-6, np.sqrt((x**2).mean())); e = np.ones(len(x)); fi, fo = int(b.get('fade_in', .005)*SR), int(b.get('fade_out', .005)*SR); e[:fi] *= np.linspace(0, 1, fi)**2; e[-fo:] *= np.linspace(1, 0, fo)**2
        if b.get('to'): e *= db(np.linspace(0, b['to'], len(x)))
        a = int(b['at']/fps*SR); mix[a:a+len(x)] += (x*e)[:len(mix)-a]
    if cut.get('tick'):
        T = [pcm(cut['tick']['file'], a, cut['tick']['len']) for a in cut['tick']['at']]
        for T_ in T: T_ /= max(1e-6, np.abs(T_).max()); T_[-480:] *= np.linspace(1, 0, 480)
        for k, (f, lv) in enumerate(cut['ticks']):
            x = T[k % len(T)]; a = max(0, int(f/fps*SR)-int(cut['tick'].get('lead', 0)*SR)); mix[a:a+len(x)] += x*db(lv)
    return mix[:int(N/fps*SR)]
def main(cf, out, d):
    cut = json.load(open(cf)); fps, size = cut['fps'], cut['size']; os.makedirs(d, exist_ok=True)
    with ThreadPoolExecutor(8) as e: list(e.map(lambda s: media(s, d), [s for s in cut['shots'] if s['id'] != 'title']))
    x = sound(cut, d); x *= db(cut.get('master', 0)); raw = out+'.f32'; pk = np.abs(x).max(); x = np.where(np.abs(x) > .7, np.sign(x)*(.7+.18*np.tanh((np.abs(x)-.7)/.18)), x); x.astype(np.float32).tofile(raw)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{size[0]}x{size[1]}', '-r', str(fps), '-i', '-', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
        '-c:v', 'libx264', '-preset', os.environ.get('PRESET', 'medium'), '-crf', '17', '-g', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-fflags', '+bitexact', '-flags:v', '+bitexact', out], stdin=subprocess.PIPE)
    H = hashlib.sha256()
    with ThreadPoolExecutor(4) as e:
        for fr in e.map(lambda s: frames(s, d, fps, size), cut['shots']):
            for f in fr: H.update(f.tobytes()); p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait(); os.unlink(raw); print(json.dumps(dict(out=out, frames=sum(s['dur'] for s in cut['shots']), picture_sha256=H.hexdigest(), audio_peak_before_limit=round(float(pk), 3))))
if __name__ == '__main__': main(*sys.argv[1:4])

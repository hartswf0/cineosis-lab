"""SECOND HAND · run the line organ inside every archive shot (2 looks a second, first 7 s). Resumable JSONL.
   python3 scan_line.py out.jsonl workers jobs.json       jobs = [[id, url, local|null], ...]
each row: {id, fps, w, h, n, h: [[frame, score, phi, cx, cy, scale, extent, dominance, contrast, cropw], ...]}"""
import json, os, sys, tempfile, urllib.request, cv2
from concurrent.futures import ProcessPoolExecutor, as_completed
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import line
cv2.setNumThreads(1)
def job(j):
    sid, url, local = j; tmp = None
    try:
        p = local if local and os.path.exists(local) else None
        if not p:
            for k in range(3):
                try: data = urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'archive-study'}), timeout=60).read(); break
                except Exception:
                    if k == 2: raise
            fd, tmp = tempfile.mkstemp(suffix='.mp4'); os.write(fd, data); os.close(fd); p = tmp
        c = cv2.VideoCapture(p, cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1]); fps = c.get(5) or 25; step = max(1, round(fps/2)); i = 0; H = []; w, h, n = int(c.get(3)), int(c.get(4)), int(c.get(7))
        while i < 7*fps and c.grab():
            if i % step == step//2:
                ok, f = c.retrieve()
                if ok:
                    o = line.hand(f, 1)
                    if o and o[0][0] > .3: H.append([i, *o[0]])
            i += 1
        return dict(id=sid, fps=round(fps, 4), w=w, h=h, n=n, h_=H)
    except Exception as e: return dict(id=sid, err=repr(e)[:100])
    finally:
        if tmp: os.unlink(tmp)
if __name__ == '__main__':
    out = sys.argv[1]; done = {json.loads(l)['id'] for l in open(out)} if os.path.exists(out) else set()
    J = [j for j in json.load(open(sys.argv[3])) if j[0] not in done]
    with ProcessPoolExecutor(int(sys.argv[2])) as ex, open(out, 'a') as f:
        for k, fu in enumerate(as_completed([ex.submit(job, j) for j in J])):
            f.write(json.dumps(fu.result())+'\n')
            if k % 100 == 0: f.flush(); print(k, len(J), flush=True)

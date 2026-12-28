"use strict";
/* Your own photos and films. They are read here, kept here, and never sent anywhere. */
const Own = (() => {
  const w = new Worker('eyes.js'), wait = new Map(); let id = 0;
  w.onmessage = ({ data: m }) => { const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m.bad ? null : m.r); } };
  const ask = (what, m = {}, pass) => new Promise(r => { wait.set(++id, r); w.postMessage({ ...m, do: what, id }, pass || []); }), tell = (what, m = {}) => w.postMessage({ ...m, do: what });
  const until = (el, ev, ms) => new Promise((r, x) => { const t = setTimeout(() => x(new Error('slow')), ms); el.addEventListener(ev, () => { clearTimeout(t); r(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); x(new Error('cannot open')); }, { once: true }); });
  const canvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, blobOf = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
  function grey(src, W, H, c) { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H); const p = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = .299 * p[i * 4] + .587 * p[i * 4 + 1] + .114 * p[i * 4 + 2] + .5; return g; }
  const thumbOf = (src, w, h) => { const c = canvas(160, 160), s = Math.min(w, h); c.getContext('2d').drawImage(src, (w - s) / 2, (h - s) * .4, s, s, 0, 0, 160, 160); return blobOf(c, .85); };

  /* open a file: a photo becomes a clean copy no bigger than the table needs; a film stays as it is */
  const isFilm = f => /^video/.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '');
  async function open(f) {
    if (isFilm(f)) {
      const url = URL.createObjectURL(f), v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; const got = until(v, 'loadeddata', 15000); v.src = url; v.load(); await got; if (!v.videoWidth) throw new Error('cannot open');
      let D = v.duration; if (!Number.isFinite(D)) { const s = until(v, 'durationchange', 3000).catch(() => {}); v.currentTime = 1e7; await s; D = Number.isFinite(v.duration) ? v.duration : 10; v.currentTime = 0; }
      const thumb = await thumbOf(v, v.videoWidth, v.videoHeight), o = { kind: 'film', blob: f, url, ar: v.videoWidth / v.videoHeight, dur: D, thumb, moves: [] }; v.removeAttribute('src'); v.load(); return o;
    }
    const u = URL.createObjectURL(f), im = new Image(); im.src = u; try { await im.decode(); } catch { throw new Error('cannot open'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    const W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 1800 / Math.max(W, H)), c = canvas(Math.round(W * k), Math.round(H * k)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const blob = await blobOf(c, .92), g = await pic(c, W, H); return { kind: 'photo', blob, url: URL.createObjectURL(blob), ar: W / H, thumb: await thumbOf(c, c.width, c.height), g };
  }
  function pic(src, w, h) { const W = Math.max(24, Math.round(240 * w / h)); return { g: grey(src, W, 240, canvas(W, 240)), w: W }; }
  async function read(o) { if (!o.g) { const im = new Image(); im.src = o.url; await im.decode(); o.g = pic(im, im.naturalWidth, im.naturalHeight); } const r = await ask('read', { ...o.g, key: o.key }); o.g = null; return r; }

  /* watch a film that is already playing on the table; every new picture goes to the eyes, and what they hold on to comes back to be drawn */
  function watch(o, v, { from = 0, to, rate = 1, dots, good = .72, early = true, quiet = false }) {
    const H = 180, W = Math.max(24, Math.round(H * o.ar)), c = canvas(W, H); let stop = false, busy = 0, seen = 0, lastTry = 0; const run = {}; tell('start', { key: o.key, w: W }); o.eyes = { from, to: from };
    run.done = (async () => {
      const idle = () => new Promise(r => setTimeout(r, 30)); if (!quiet) { v.pause(); if (Math.abs(v.currentTime - from) > .05) { const s = until(v, 'seeked', 2500).catch(() => {}); v.currentTime = from; await s; } v.playbackRate = rate; await v.play().catch(() => {}); }
      const rvfc = 'requestVideoFrameCallback' in v; let last = -1, stuck = performance.now();
      while (!stop) {
        const t = await new Promise(r => { let done = false; const f = x => { if (!done) { done = true; r(x); } }; if (rvfc) v.requestVideoFrameCallback((_, m) => f(m.mediaTime)); else requestAnimationFrame(() => f(v.currentTime)); setTimeout(() => f(-1), 260); });
        if (stop) break; if (t < 0 || t <= last + .004) { if (v.ended || t >= 0 && t < last - .05 || performance.now() - stuck > 3000) break; if (!quiet && v.paused && !v.ended) v.play().catch(() => {}); continue; } stuck = performance.now();
        if (t < from - .06 || last >= 0 && t - last < 1 / 33) continue; last = t; if (busy > 3 && !quiet) { v.pause(); while (busy > 1 && !stop) await idle(); if (stop) break; v.play().catch(() => {}); } else if (busy > 3) continue; // the film waits for the eyes, so that they miss nothing
        let g; try { g = grey(v, W, H, c); } catch { break; } busy++; seen++; ask('see', { key: o.key, g, t }, [g.buffer]).then(r => { busy--; if (r && !stop) { o.eyes.to = t; dots?.(r, t); } });
        if (t >= to - .02) break; if (early && t - from > 3.2 && t - lastTry > 1.6) { lastTry = t; ask('best', { key: o.key, most: 1 }).then(b => { if (b?.[0]?.score > good) stop = true; }); }
      }
      while (busy) await idle(); o.seen = [seen, last]; return seen;
    })(); run.stop = () => stop = true; return run;
  }

  /* kept on this device between visits */
  const store = f => new Promise(r => { try { const q = indexedDB.open('pullathread', 1); q.onupgradeneeded = () => q.result.createObjectStore('own', { keyPath: 'key' }); q.onerror = () => r(null); q.onsuccess = () => { try { const t = q.result.transaction('own', 'readwrite'), z = f(t.objectStore('own')); t.oncomplete = () => { q.result.close(); r(z?.result ?? true); }; t.onerror = t.onabort = () => { q.result.close(); r(null); }; } catch { r(null); } }; } catch { r(null); } });
  const plain = o => ({ key: o.key, kind: o.kind, blob: o.blob, thumb: o.thumb, ar: o.ar, dur: o.dur, moves: o.moves, lines: o.lines, cells: o.cells, w: o.w, last: o.last, sig: o.sig });
  return { ask, tell, pic, open, read, watch, isFilm, until, save: o => store(s => s.put(plain(o))), drop: o => store(s => s.delete(o.key)), all: () => store(s => s.getAll()) };
})();

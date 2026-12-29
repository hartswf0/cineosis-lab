'use strict';
const api = CineosisArchive,
  url = new URL(location.href);
let catalog, tracks, groups, offsets, rows, near, worker, atlas, mini, preview;
const cache = new Map(),
  thumbs = new Map(),
  tile = new Map();
const shot = (k) => catalog.shot(k);
const clean = (s) =>
  s
    .replace(/, The$/i, '')
    .replace(/ *\(An Introduction\)$/i, '')
    .replace(/[\[\]]/g, '');
const data = async (p, bin = false) => {
  const r = await fetch(p);
  if (!r.ok) throw Error(p);
  return bin ? r.arrayBuffer() : r.json();
};
const image = async (src) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};
async function catalogStart() {
  const p = '../archive/';
  const result = await Promise.all([
    api.open(),
    api.motion(),
    data(p + 'groups.json'),
    data('../match/offsets.json'),
    data('../match/index.json'),
    image(p + 'covers.webp'),
    image('../schism/motion/mini.webp'),
    data(p + 'preview.json'),
  ]);
  [catalog, tracks, groups, offsets, { rows }, atlas, mini, preview] = result;
  preview.tiles.forEach((k, i) => tile.set(k, i));
  if (
    groups.revision !== catalog.meta.revision ||
    groups.groups.flat().length !== catalog.meta.n ||
    rows.some((r, i) => shot(catalog.byMatch[i]).id !== r.id)
  )
    throw Error('Archive revision mismatch');
  worker = new Worker('motion.js?v=ink1');
  worker.onmessage = (e) => (e.data.inkId != null ? receiveInk(e.data) : motionResult(e));
  worker.onerror = () => hint('Motion search unavailable. Tap the strip for pictures.');
  worker.postMessage({
    raw: tracks.raw,
    scale: tracks.meta.scale,
    floor: tracks.meta.floor,
    entries: Array.from(tracks.lookup, ([k, t]) => {
      const r = rows[shot(k).match];
      return [
        k,
        t.off,
        t.len,
        family(k),
        t.sha,
        r ? (r.f[0] / r.fps - 0.05) * 6 - t.origin : Infinity,
        r ? ((r.f[35] + 1) / r.fps - 0.95) * 6 - t.origin : -1,
      ];
    }),
  });
  data(p + 'near.bin', true)
    .then((b) => {
      if (b.byteLength === catalog.meta.n * 64) near = new Uint16Array(b);
    })
    .catch(() => {});
}
function family(k) {
  return catalog.family[catalog.rows[k][1]];
}
function still(k) {
  if (thumbs.has(k)) return thumbs.get(k);
  let s = shot(k),
    i = new Image();
  thumbs.set(k, i);
  if (thumbs.size > 260) thumbs.delete(thumbs.keys().next().value);
  i.onload = () => (dirty = true);
  i.onerror = () => {
    if (s.poster && s.poster !== i.src) {
      i.src = s.poster;
      return;
    }
    i.onerror = null;
    i.failed = true;
    dirty = true;
  };
  if (s.thumb) i.src = s.thumb;
  else i.failed = true;
  return i;
}
function cover(k, x, y, w, h, target = ctx) {
  const j = tile.get(k),
    i = catalog.rows[k][9];
  if (j != null || i >= 0) {
    const a = j != null ? atlas : mini,
      n = j != null ? 12 : 36,
      z = j ?? i,
      b = a.width / n,
      c = a.height / (j != null ? Math.ceil(tile.size / 12) : 30);
    target.drawImage(a, (z % n) * b, ((z / n) | 0) * c, b, c, x, y, w, h);
    return;
  }
  const t = still(k);
  if (t.naturalWidth) {
    target.drawImage(t, x, y, w, h);
    return;
  }
  target.fillStyle = '#d8d8ce';
  target.fillRect(x, y, w, h);
  if (t.failed && w > 28) {
    target.save();
    target.fillStyle = '#343933';
    target.font = '11px monospace';
    target.textAlign = 'center';
    target.fillText('#' + k, x + w / 2, y + h / 2 + 3, w - 3);
    target.restore();
  }
}
async function pack(i) {
  let [n, start, w, j] = offsets[i],
    p = '../match/film/' + n + '.bin';
  let r = await fetch(p, { headers: { Range: 'bytes=' + start + '-' + (start + w - 1) } });
  if (!r.ok) throw Error('No preview');
  let b = await r.arrayBuffer();
  if (b.byteLength !== w) b = b.slice(start, start + w);
  const u = URL.createObjectURL(new Blob([b], { type: 'image/webp' }));
  try {
    return await image(u);
  } finally {
    URL.revokeObjectURL(u);
  }
}
function waitEvent(v, event, ms = 8500) {
  return new Promise((resolve, reject) => {
    const finish = (e) => {
      clearTimeout(timer);
      v.removeEventListener(event, finish);
      v.removeEventListener('error', finish);
      if (e?.type === event) resolve();
      else reject(Error('Video unavailable'));
    };
    const timer = setTimeout(finish, ms);
    v.addEventListener(event, finish);
    v.addEventListener('error', finish);
  });
}
// Fallback for shots without an ICARO sheet. Use muted, inline decoding.
// Never read pixels from cross-origin movies without CORS permission.
let jobs = [],
  working = 0;
function queue(fn) {
  return new Promise((resolve, reject) => {
    jobs.push(() => fn().then(resolve, reject));
    pump();
  });
}
function pump() {
  while (working < 2 && jobs.length) {
    working++;
    jobs
      .shift()()
      .finally(() => {
        working--;
        pump();
      });
  }
}
async function movieSheet(o) {
  let s = o.s,
    v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.preload = 'auto';
  try {
    let ok = false;
    for (let path of [...new Set([s.clip, s.video].filter(Boolean))]) {
      try {
        v.src = path;
        await waitEvent(v, 'loadeddata', 12000);
        if (path === s.clip && s.video && o.start > 1 && (!v.seekable.length || v.seekable.end(0) < o.start))
          continue;
        ok = true;
        break;
      } catch {}
    }
    if (!ok || !isFinite(v.duration) || !v.videoWidth) throw Error('No preview');
    const c = document.createElement('canvas');
    c.width = 1152;
    c.height = 864;
    const g = c.getContext('2d', { willReadFrequently: !o.track });
    let duration = Math.min(3, v.duration);
    o.start = clamp(o.start, 0, Math.max(0, v.duration - duration));
    o.step = duration / 36;
    const aspect = v.videoWidth / v.videoHeight,
      w = Math.min(192, 144 * aspect),
      h = w / aspect;
    g.fillStyle = '#111';
    g.fillRect(0, 0, c.width, c.height);
    // Decode once, copying displayed frames into the sheet at 12 Hz.
    if (o.start > 0.005) {
      const done = waitEvent(v, 'seeked', 6000);
      v.currentTime = o.start;
      await done;
    }
    let index = 0;
    function copy(time) {
      while (index < 36 && o.start + index * o.step <= time + 0.018) {
        const j = index++;
        g.drawImage(v, (j % 6) * 192 + (192 - w) / 2, ((j / 6) | 0) * 144 + (144 - h) / 2, w, h);
        o.poster = c;
        o.soFar = index;
        dirty = true;
      }
    }
    copy(o.start);
    v.playbackRate = 1.5;
    await new Promise((resolve, reject) => {
      let finished = false;
      const finish = (fail) => {
        if (finished) return;
        finished = true;
        clearInterval(poll);
        clearTimeout(timer);
        v.pause();
        v.onended = null;
        v.onerror = null;
        if (fail) reject(Error('Decode interrupted'));
        else {
          copy(o.start + 36 * o.step);
          resolve();
        }
      };
      const timer = setTimeout(() => finish(true), 14000);
      const poll = setInterval(() => {
        if (v.readyState >= 2 && v.currentTime > o.start) copy(v.currentTime);
        if (index === 36) finish(false);
      }, 90);
      v.onerror = () => finish(true);
      v.onended = () => finish(index < 2);
      function next(_, info) {
        if (finished) return;
        if (v.readyState >= 2) copy(info?.mediaTime ?? v.currentTime);
        if (index === 36) return finish(false);
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(next);
        else requestAnimationFrame(next);
      }
      v.play()
        .then(() => next())
        .catch(() => finish(true));
    });
    return c;
  } finally {
    v.pause();
    v.removeAttribute('src');
    v.load();
  }
}
// Estimate local displacement on readable movies by block matching six
// samples per second. Keeps the same signed, compressed channel convention.
function measure(c) {
  const cc = document.createElement('canvas');
  cc.width = 48;
  cc.height = 36;
  let g = cc.getContext('2d', { willReadFrequently: true }),
    last,
    out = new Int8Array(18 * 9);
  for (let j = 0; j <= 18; j++) {
    let f = Math.min(35, j * 2);
    g.drawImage(c, (f % 6) * 192, ((f / 6) | 0) * 144, 192, 144, 0, 0, 48, 36);
    let a = g.getImageData(0, 0, 48, 36).data,
      L = new Float32Array(48 * 36);
    for (let i = 0; i < L.length; i++) L[i] = (a[4 * i] + 2 * a[4 * i + 1] + a[4 * i + 2]) / 4;
    if (last) {
      let edge = [],
        mid = [],
        change = 0;
      for (let y = 6; y <= 30; y += 6)
        for (let x = 6; x <= 42; x += 6) {
          let best = Infinity,
            bx = 0,
            by = 0;
          for (let dy = -3; dy <= 3; dy++)
            for (let dx = -3; dx <= 3; dx++) {
              let cost = 3 * (dx * dx + dy * dy);
              for (let yy = -2; yy <= 2; yy++)
                for (let xx = -2; xx <= 2; xx++) {
                  let p = (y + yy) * 48 + x + xx;
                  cost += Math.abs(last[p] - L[p + 48 * dy + dx]);
                }
              if (!dx && !dy) change += cost / 25;
              if (cost < best) {
                best = cost;
                bx = dx;
                by = dy;
              }
            }
          (x > 6 && x < 42 && y > 6 && y < 30 ? mid : edge).push([
            bx * 3,
            by * 3,
            (x - 24) / 18,
            (y - 18) / 12,
          ]);
        }
      const mean = (l, fn) => l.reduce((s, e) => s + fn(...e), 0) / l.length;
      let X = mean(edge, (x) => x),
        Y = mean(edge, (x, y) => y),
        U = mean(mid, (x) => x),
        V = mean(mid, (x, y) => y);
      let vals = [
        change / 35,
        X,
        Y,
        U - X,
        V - Y,
        mean(edge, (x, y, u, v) => u * y - v * x),
        mean(edge, (x, y, u, v) => u * x + v * y),
        mean(edge, (x, y) => Math.hypot(x - X, y - Y)),
        mean(mid, (x, y) => Math.hypot(x - U, y - V)),
      ];
      vals.forEach(
        (v, k) =>
          (out[9 * (j - 1) + k] = clamp(
            Math.round(Math.asinh(v / tracks.meta.floor[k]) / tracks.meta.scale[k]),
            -127,
            127,
          )),
      );
    }
    last = L;
  }
  return out;
}
function readTrack(o) {
  const t = o.track;
  if (!t) return;

  const f = new Int8Array(162);
  for (let j = 0; j < 18; j++) {
    const sec = o.row ? o.row.f[Math.min(35, j * 2)] / o.row.fps : o.start + j * 2 * o.step;
    const off = t.off + clamp(Math.round(sec * 6 - t.origin) + 1, 1, t.len - 1);
    f.set(tracks.raw.subarray(off * 9, off * 9 + 9), j * 9);
  }
  o.field = f;
}
function make(k, at = null, saved = null) {
  const s = shot(k),
    track = tracks.lookup.get(k),
    r = rows[s.match];
  let start = at != null && track ? (at + track.origin) / 6 : Math.max(0, (s.moment || 1.5) - 1.5);
  // Prefer the original frame sheet only when the requested action is inside it.
  let row =
    r && (at == null || (start >= r.f[0] / r.fps - 0.05 && start + 1 <= (r.f[35] + 1) / r.fps + 0.05))
      ? r
      : null;
  if (row) start = row.f[0] / row.fps;
  else if (at != null) start = Math.max(0, start - 1);
  if (saved) {
    row = saved.pack ? r : null;
    start = saved.start;
  }
  const key = k + '/' + start.toFixed(3) + '/' + !!row;
  let o = {
    k,
    s,
    m: { i: k },
    row,
    track,
    start,
    key,
    step: 1 / 12,
    name: clean(s.title),
    from: 0,
    len: 18,
    t: 0,
    run: !reduce,
    loading: true,
  };
  const align = () => {
    if (saved || o.changed) return;
    if (at != null && track) {
      o.from = clamp(Math.round(((at + track.origin) / 6 - o.start) / o.step), 0, 24);
      o.t = o.from;
      o.len = 12;
    }
  };
  readTrack(o);
  align();
  if (saved) {
    o.from = saved.from;
    o.len = saved.len;
  }
  if (!cache.has(key)) {
    const raw = async () => {
      let sheet;
      if (row)
        try {
          sheet = await pack(s.match);
        } catch {}
      if (!sheet) sheet = await queue(() => movieSheet(o));
      let estimate = null;
      if (!track && o.step >= 1 / 13)
        try {
          estimate = measure(sheet);
        } catch {}
      return { sheet, start: o.start, step: o.step, estimate };
    };
    cache.set(
      key,
      raw().catch(() => {
        cache.delete(key);
        return null;
      }),
    );
    if (cache.size > 16) cache.delete(cache.keys().next().value);
  }
  o.ready = cache.get(key).then((result) => {
    o.loading = false;
    o.poster = null;
    if (result) {
      o.img = result.sheet;
      o.start = result.start;
      o.step = result.step;
      align();
      readTrack(o);
      o.field ??= result.estimate;
    } else o.failed = true;
    dirty = true;
    return o;
  });
  return o;
}
function seconds(o, f) {
  return (o.s.start || 0) + (o.row ? o.row.f[clamp(f | 0, 0, 35)] / o.row.fps : o.start + o.step * f);
}
function film(o, j, x, y, w, h) {
  j = clamp(j | 0, 0, 35);
  if (o.img) ctx.drawImage(o.img, (j % 6) * 192, ((j / 6) | 0) * 144, 192, 144, x, y, w, h);
  else if (o.poster) {
    let f = j % o.soFar;
    ctx.drawImage(o.poster, (f % 6) * 192, ((f / 6) | 0) * 144, 192, 144, x, y, w, h);
  } else cover(o.k, x, y, w, h);
}
// A touched shape or held loop takes audio focus from the cut. Reviewed speech comes from the shared
// voice reel. The other sounds are non-tonal noise excited by change and touch.
const soundButton = document.getElementById('sound');
let ac,
  bank,
  loadBank,
  enabled = false,
  asked = false,
  voice,
  clock = 0,
  clockFrame = 0,
  sig = '',
  master,
  meter;
function kind(o) {
  return o.failed
    ? 'Still'
    : o.loading
      ? 'Loading'
      : o.row?.voice != null && bank
        ? 'Source'
        : o.field || o.row
          ? 'Foley'
          : 'Touch';
}
function stopVoice() {
  if (voice) {
    const v = voice;
    voice = null;
    v.env.gain.setTargetAtTime(0, ac.currentTime, 0.004);
    v.node.stop(ac.currentTime + 0.025);
  }
  sig = '';
}
function scratch(power = 0.06) {
  if (!enabled || !ac) return;
  const buf = ac.createBuffer(1, 1400, 24000),
    a = buf.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = (Math.random() - 0.5) * power * Math.exp(-i / 300);
  const s = ac.createBufferSource();
  s.buffer = buf;
  s.connect(master);
  s.start();
}
async function enable() {
  asked = true;
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.85;
      meter = ac.createAnalyser();
      meter.fftSize = 128;
      master.connect(meter).connect(ac.destination);
    }
    enabled = true;
    await ac.resume();
    dirty = true;
    if (!loadBank)
      loadBank = data('../schism/motion/voices.mp3', true)
        .then((b) => ac.decodeAudioData(b))
        .then((b) => {
          if (Math.abs(b.duration - 48) < 0.1) {
            bank = b;
            sig = '';
          }
        })
        .catch(() => {
          loadBank = null;
          hint('Voice reel unavailable · Foley only');
        });
    scratch();
    soundButton.setAttribute('aria-label', 'Mute');
    syncAudio();
  } catch {
    enabled = false;
    hint('Sound blocked · tap the speaker');
  }
}
function toggleSound() {
  if (!enabled) {
    enable();
    if (!review && !listening && !cut.run) cut.run = true;
    if (!review) hint(listening ? 'Sound follows the active shape' : 'Sound follows the cut', 1100);
  } else {
    stopVoice();
    enabled = false;
    soundButton.setAttribute('aria-label', 'Enable sound');
    hint('Muted', 1000);
  }
  dirty = true;
}
soundButton.onclick = toggleSound;
function samples(o) {
  const recorded = o.row?.voice != null && bank;
  if (o.pcm && o.recorded === !!recorded) return o.pcm;
  o.recorded = !!recorded;
  let a = new Float32Array(72000),
    wave = recorded && bank.getChannelData(0);
  let seed = (o.k + 1) * 829,
    lo = 0,
    smooth = 0,
    air = 0;
  for (let j = 0; j < a.length; j++) {
    if (wave) {
      a[j] = wave[Math.floor((o.row.voice + j / 24000) * bank.sampleRate)] || 0;
      continue;
    }
    let q = (j / 4000) | 0,
      p = q * 9,
      z = (j / 3000) | 0,
      f = o.field;
    let e = f ? Math.min(1, (Math.abs(f[p + 3]) + Math.abs(f[p + 4]) + f[p + 8] + 0.6 * f[p]) / 130) : 0;
    // Unmeasured clips carry the texture of the user's pull, no claim of
    // original sound or measured motion. One short friction burst per contact.
    if (!f && !o.row) {
      const s = o.touch || [0.6, 0.25, 0.08, 0.03],
        t = (j / 72000) * s.length;
      const pressure = s[Math.floor(t)] || 0;
      e = pressure * Math.exp(-4 * (t % 1));
    }
    let gain = o.row && !o.row.silent ? o.row.r[z] / 255 : e,
      imp = o.row && !o.row.silent ? o.row.t[z] / 255 : Math.abs(e - air);
    air += 0.002 * (e - air);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const rnd = seed / 2147483648 - 1;
    smooth += 0.24 * (rnd - smooth);
    lo += 0.04 * (smooth - lo);
    a[j] =
      (0.74 * lo + 0.11 * smooth) * (0.03 + 0.58 * gain) + 0.19 * rnd * imp * Math.exp(-(j % 3000) / 400);
  }
  return (o.pcm = a);
}
function syncAudio() {
  let portal =
    drag?.mode === 'portal' && !drag.moved && performance.now() - drag.began > 210 ? drag.portal : null;
  const auditioning = listening && !portal;
  let audible = auditioning
    ? inkAudio()
    : portal?.pair
      ? portal.pair.map((o, i) => ({ ...o, from: portal.ref[i].from, len: portal.ref[i].len }))
      : parts;
  if (review) audible = review.p ? [review.value] : reviewPair(review);
  if (
    !enabled ||
    !ac ||
    (review && (!review.playing || !review.value)) ||
    (!review && !auditioning && !cut.run && !portal) ||
    !audible.length ||
    document.hidden ||
    audible.some((o) => o.loading)
  ) {
    if (voice) stopVoice();
    return;
  }
  const key =
    (review ? 'trial' : auditioning ? 'ink' : portal ? 'hold' : 'loop') +
    audible.map((o) => o.key + ':' + o.from + ':' + o.len + kind(o)).join('|');
  if (key === sig && voice) return;
  stopVoice();
  const buf = ac.createBuffer(1, audible.reduce((n, o) => n + o.len, 0) * 2000, 24000),
    a = buf.getChannelData(0);
  let offset = 0;
  for (let o of audible) {
    let v = o.failed ? new Float32Array(72000) : samples(o),
      n = o.len * 2000;
    for (let j = 0; j < n; j++) a[offset++] = v[o.from * 2000 + j] * Math.min(1, j / 160, (n - 1 - j) / 160);
  }
  const node = ac.createBufferSource(),
    env = ac.createGain();
  node.buffer = buf;
  node.loop = true;
  node.connect(env).connect(master);
  clock = ac.currentTime;
  clockFrame = review ? review.offset : auditioning || portal ? 0 : cut.t % (parts[0].len + parts[1].len);
  node.start(clock, clockFrame / 12);
  sig = key;
  voice = { node, env };
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopVoice();
  else dirty = true;
});

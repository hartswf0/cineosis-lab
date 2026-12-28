"use strict";
/* PAINT. What this is: a picture. A stroke of the hand becomes a stroke of film, moving the way the hand moved, and stays on the page.
   Six strokes stay wet. Older ones dry: they stop where they are. */
ROOMS.paint = ({ raf, wait, cue, library, say, player, finger }) => {
const WET = 6, INK = '#1b1613', free = Array.from({ length: WET + 1 }, player), tools = $('#tools');
let shots = [], strokes = [], raw = null, seedy = 1, demo = true, t0 = 0;
const B = () => Math.min(132, Math.max(76, Math.min(W, H) * .25)), rnd = () => (seedy = seedy * 16807 % 2147483647) / 2147483647;
/* a loaded brush: hairs side by side, some running dry before the others */
function hairs(c, p, w, seed, x0 = 0, y0 = 0) {
  if (p.length < 2) { c.beginPath(); c.arc(p[0][0] - x0, p[0][1] - y0, w * .42, 0, 7); c.fillStyle = INK; c.fill(); return; }
  const keep = seedy; seedy = seed; const n = 17, L = p.length, nor = p.map((q, i) => { const a = p[Math.max(0, i - 3)], b = p[Math.min(L - 1, i + 3)], l = len(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let j = 0; j < n; j++) { const o = (j / (n - 1) - .5), edge = Math.abs(o) * 2, a = Math.floor(L * rnd() * .035 * (1 + edge)), b = Math.max(a + 2, Math.ceil(L * (1 - rnd() * (.05 + .13 * edge)))), wob = rnd() * 6; c.lineWidth = w / n * (1.9 - .5 * edge + rnd() * .5);
    path(c, p.slice(a, b).map((q, i) => { const m = nor[a + i], d = (o * w * .9) + 1.6 * Math.sin((a + i) * .31 + wob); return [q[0] + m[0] * d - x0, q[1] + m[1] * d - y0]; })); c.stroke(); }
  seedy = keep;
}
function thin(r) { const o = []; for (const q of r) { const l = o[o.length - 1]; if (!l || len(q.x - l[0], q.y - l[1]) > 4) o.push([q.x, q.y]); } for (let k = 0; k < 3; k++) for (let i = 1; i < o.length - 1; i++) o[i] = [(o[i - 1][0] + 2 * o[i][0] + o[i + 1][0]) / 4, (o[i - 1][1] + 2 * o[i][1] + o[i + 1][1]) / 4]; return o; }
function sheet(st) { const p = st.p, w = B(), x = p.map(q => q[0]), y = p.map(q => q[1]), x0 = Math.max(0, Math.floor(Math.min(...x) - w * .7)), y0 = Math.max(0, Math.floor(Math.min(...y) - w * .7)), x1 = Math.min(W, Math.ceil(Math.max(...x) + w * .7)), y1 = Math.min(H, Math.ceil(Math.max(...y) + w * .7)), d = Math.min(devicePixelRatio || 1, 2);
  const mk = () => { const c = document.createElement('canvas'); c.width = Math.max(2, (x1 - x0) * d); c.height = Math.max(2, (y1 - y0) * d); const q = c.getContext('2d'); q.setTransform(d, 0, 0, d, 0, 0); return [c, q]; };
  Object.assign(st, { x0, y0, w: x1 - x0, h: y1 - y0 }); const [m, mc] = mk(); hairs(mc, p, w, st.seed, x0, y0); st.mask = m; [st.c, st.q] = mk(); }
async function lay(p, g, s) {
  const st = { p, seed: 1 + Math.floor(Math.random() * 1e6), t: performance.now(), wet: false }; sheet(st); strokes.push(st); const used = new Set(strokes.map(q => q.s && q.s.id)), films = new Set(strokes.map(q => q.s && q.s.film));
  if (!s) { const a = answer(shots, g, W, H, used, 8); s = (a.find(q => !films.has(q.s.film)) || a[0] || {}).s; }
  if (!s) { st.gone = performance.now(); if (!demo) tools.classList.toggle('on', strokes.some(q => q.s)); return; } // paint that does not take runs off the page
  st.s = s; st.f = frame(s, g.pts, W, H); const live = strokes.filter(q => q.v); if (live.length >= WET) dry(live[0]);
  const v = st.v = free.pop(); if (!v) return; const ok = await cue(v, s); if (st.v !== v) return; if (!ok) { free.push(v); st.v = null; st.gone = performance.now(); return; }
  v.loop = true; v.style.width = v.style.height = '2px'; await v.play().catch(() => {}); st.wet = true; st.t1 = performance.now(); if (!demo) { say(s); tools.classList.add('on'); }
}
function dry(st) { if (!st.v) return; draw(st); st.v.pause(); st.v.job = null; free.push(st.v); st.v = null; st.dry = true; }
function draw(st) { const q = st.q, v = st.v; if (!v || v.readyState < 2) return; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, st.w, st.h); q.drawImage(st.mask, 0, 0, st.w, st.h); q.globalCompositeOperation = 'source-in'; q.drawImage(v, st.f.x - st.x0, st.f.y - st.y0, st.f.k * st.s.ar, st.f.k); }
function paint(now) {
  raf(paint); pen.clearRect(0, 0, W, H);
  for (const st of strokes) {
    if (st.gone) { const t = (now - st.gone) / 1000, n = 26, cw = st.w / n; for (let i = 0; i < n; i++) { const d = st.mask.width / n, y = Math.max(0, t - .25 - .3 * Math.abs(Math.sin(i * 2.1 + st.seed))) ** 2 * 900; pen.drawImage(st.mask, i * d, 0, d, st.mask.height, st.x0 + i * cw, st.y0 + y, cw + .5, st.h); } continue; }
    const a = st.wet ? Math.min(1, (now - st.t1) / 350) : 0; if (a < 1) pen.drawImage(st.mask, st.x0, st.y0, st.w, st.h);
    if (st.wet) { draw(st); pen.globalAlpha = a; pen.drawImage(st.c, st.x0, st.y0, st.w, st.h); pen.globalAlpha = 1; }
  }
  strokes = strokes.filter(s => !s.gone || now - s.gone < 2200);
  if (raw) hairs(pen, thin(raw).length > 1 ? thin(raw) : [[raw[0].x, raw[0].y]], B(), 7);
  else if (demo && brush) hairs(pen, brush, B(), 7);
}
let brush = null;
function clear() { strokes.forEach(s => { if (s.v) { s.v.pause(); s.v.job = null; free.push(s.v); s.v = null; } }); strokes = []; say(null); tools.classList.remove('on'); }
/* one stroke paints itself, to show that it can */
async function self() {
  const s = shots.find(q => q.id === 28) || shots[0]; pack(s.pack); const side = H * .42, z = side / span(s.path), c = [0, 1].map(i => { const v = s.path.map(p => p[i]); return (Math.min(...v) + Math.max(...v)) / 2; }), pts = s.path.map(p => [W / 2 + (p[0] - c[0]) * z, H * .45 + (p[1] - c[1]) * z]), dense = []; for (let i = 0; i < 60; i++) { const k = i / 59 * (N - 1), j = Math.min(N - 2, Math.floor(k)); dense.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * (k - j), pts[j][1] + (pts[j + 1][1] - pts[j][1]) * (k - j)]); }
  await wait(500); const t = performance.now(); while (demo && performance.now() - t < 1100) { brush = dense.slice(0, Math.max(2, Math.ceil(60 * (performance.now() - t) / 1100))); await new Promise(r => raf(r)); }
  brush = null; if (demo) lay(thin(dense.map(q => ({ x: q[0], y: q[1] }))), { pts, ms: 1100 }, s);
}
finger(p => { if (demo) { demo = false; brush = null; clear(); } raw = [p]; }, p => raw && raw.push(p), p => {
  if (!raw) return; raw.push(p); const r = raw; raw = null; if (r.length < 4 || span(r.map(q => [q.x, q.y])) < Math.min(W, H) * .1) return; lay(thin(r), even(r)); });
$('#undo').onclick = () => { const s = strokes.pop(); if (s && s.v) { s.v.pause(); s.v.job = null; free.push(s.v); s.v = null; } const l = strokes.filter(q => q.s).pop(); say(l && l.s); if (!l) tools.classList.remove('on'); };
$('#fresh').onclick = clear;
library.then(j => { shots = j; raf(paint); if (shots.length) self(); });
if (location.hash.endsWith('-test')) window.__t = { get n() { return strokes.length; }, get wet() { return strokes.filter(s => s.v).length; }, get who() { return strokes.map(s => s.s && s.s.title); } };
};

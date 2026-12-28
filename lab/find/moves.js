"use strict";
/* The question is a movement: 16 places a finger was, evenly spaced in TIME. The archive is the same thing, measured on film.
   Nothing here knows what is in a shot. */
const N = 16;
const len = (x, y) => Math.hypot(x, y);

/* raw finger points [{x,y,t}] -> 16 [x,y], even in time, with the still moments kept */
function even(raw) {
  // a finger rests before it goes and after it stops; trim only the dead ends, never the pauses inside
  let a = 0, b = raw.length - 1;
  const box = span(raw.map(p => [p.x, p.y])), tiny = box * .03;
  while (a < b - 1 && len(raw[a + 1].x - raw[0].x, raw[a + 1].y - raw[0].y) < tiny) a++;
  while (b > a + 1 && len(raw[b - 1].x - raw[raw.length - 1].x, raw[b - 1].y - raw[raw.length - 1].y) < tiny) b--;
  const r = raw.slice(a, b + 1), t0 = r[0].t, T = Math.max(1, r[r.length - 1].t - t0), out = [];
  let k = 0;
  for (let i = 0; i < N; i++) {
    const t = t0 + T * i / (N - 1);
    while (k < r.length - 2 && r[k + 1].t < t) k++;
    const p = r[k], q = r[Math.min(k + 1, r.length - 1)], f = q.t > p.t ? Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t))) : 0;
    out.push([p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f]);
  }
  return { pts: soften(out), ms: T };
}
function soften(p) { return p.map((v, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * v[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * v[1] + p[i + 1][1]) / 4] : v); }
function span(p) { const x = p.map(v => v[0]), y = p.map(v => v[1]); return Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); }
function shape(p) {
  const cx = p.reduce((s, v) => s + v[0], 0) / p.length, cy = p.reduce((s, v) => s + v[1], 0) / p.length;
  const r = Math.sqrt(p.reduce((s, v) => s + (v[0] - cx) ** 2 + (v[1] - cy) ** 2, 0) / p.length) || 1e-6;
  return p.map(v => [(v[0] - cx) / r, (v[1] - cy) / r]);
}
/* how much a movement turns, all its turns added up: a wave turns a lot, a slide hardly at all */
function turning(p) {
  const m = span(p) * .09, q = [p[0]]; for (const v of p) if (len(v[0] - q[q.length - 1][0], v[1] - q[q.length - 1][1]) > m) q.push(v);
  let t = 0; for (let i = 2; i < q.length; i++) { let a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]) - Math.atan2(q[i - 1][1] - q[i - 2][1], q[i - 1][0] - q[i - 2][0]); a = Math.abs(a); t += Math.min(a, 2 * Math.PI - a); } return t;
}
const alike = (a, b) => Math.abs(a - b) <= Math.max(1.7, .4 * a);
/* how far apart two movements are: where they are at each moment, and which way they are going at that moment */
function apart(a, b) {
  let d = 0, e = 0;
  for (let i = 0; i < N; i++) d += len(a[i][0] - b[i][0], a[i][1] - b[i][1]);
  for (let i = 1; i < N; i++) e += len(a[i][0] - a[i - 1][0] - b[i][0] + b[i - 1][0], a[i][1] - a[i - 1][1] - b[i][1] + b[i - 1][1]);
  return d / N + 1.1 * e / (N - 1);
}
/* place a shot on a w x h screen so that its line falls on the drawn one; never mirrored, never turned, always filling the screen */
function frame(s, pts, w, h, most = 2.1) {
  const cover = Math.max(h, w / s.ar), want = span(pts) / span(s.path), k = Math.min(cover * most, Math.max(cover, want));
  const c = q => { const x = q.map(v => v[0]), y = q.map(v => v[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
  const a = c(pts), b = c(s.path);
  const x = Math.min(0, Math.max(w - k * s.ar, a[0] - b[0] * k)), y = Math.min(0, Math.max(h - k, a[1] - b[1] * k));
  const line = s.path.map(v => [v[0] * k + x, v[1] * k + y]);
  const off = len(c(line)[0] - a[0], c(line)[1] - a[1]) / h, seen = line.every(v => v[0] > 6 && v[0] < w - 6 && v[1] > 6 && v[1] < h - 6);
  return { k, x, y, line, off, seen, size: Math.abs(Math.log(want / k)) };
}
/* best answers, or none. `used` keeps a film from repeating itself. */
function answer(shots, g, w, h, used = new Set(), n = 3) {
  const q = shape(g.pts), out = [];
  for (const s of shots) {
    if (used.has(s.id)) continue;
    const d = apart(q, s.shape || (s.shape = shape(s.path)));
    if (d > LIMIT) continue;
    const f = frame(s, g.pts, w, h);
    if (!f.seen) continue;
    out.push({ s, d, f, cost: d + .5 * f.off + .10 * f.size + .10 * Math.abs(Math.log(g.ms / (s.dur * 1000))) - .16 * s.body });
  }
  return out.sort((a, b) => a.cost - b.cost).slice(0, n);
}
let LIMIT = .74;
if (typeof module !== 'undefined') module.exports = { turning, alike, even, shape, apart, frame, answer, span, N, lim: v => LIMIT = v };

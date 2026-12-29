"use strict";
/* movements: 16 places, evenly spaced in time */
const Moves = (() => {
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

return { even, shape, turning, alike, apart, span };
})();
/* a head that turns, and a small car */
const Heads = (() => {
/* A turned head. R is a 3 x 3 turn, rows first: x right, y up, z toward you. */
const mul = (a, b) => [0, 1, 2].map(i => [0, 1, 2].map(j => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
const turnY = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], turnX = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], turnZ = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const apply = (R, p) => [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]];
/* how far apart two turns are, in degrees */
const between = (A, B) => { let t = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) t += A[i][j] * B[i][j]; return Math.acos(Math.max(-1, Math.min(1, (t - 1) / 2))) * 180 / Math.PI; };
function drawHead(c, M, R, cx, cy, size, l = [-.45, .62, .64]) {
  const P = M.v.map(p => apply(R, p)), S = P.map(p => [cx + p[0] * size, cy - p[1] * size]), order = [];
  for (const t of M.t) { const [a, b, d] = t.map(i => P[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[2] <= 0) continue; const k = Math.hypot(...n) || 1; order.push([(a[2] + b[2] + d[2]), Math.max(0, (n[0] * l[0] + n[1] * l[1] + n[2] * l[2]) / k), t]); }
  order.sort((a, b) => a[0] - b[0]); c.lineJoin = 'round'; c.lineWidth = .8;
  for (const [, s, t] of order) { const g = 38 + 185 * s ** 1.25; c.fillStyle = c.strokeStyle = `rgb(${g + 6 | 0},${g | 0},${g * .92 | 0})`; c.beginPath(); c.moveTo(...S[t[0]]); c.lineTo(...S[t[1]]); c.lineTo(...S[t[2]]); c.closePath(); c.fill(); c.stroke(); }
}
/* the lines of the face as this turn shows them; what faces away is left out */
function faceLines(M, R) {
  if (!M.out) { const zs = M.v.slice(0, M.face).map(p => p[2]), z = Math.min(...zs) - .28; M.out = M.v.map(p => { const v = [p[0], p[1] * .35, p[2] - z], k = Math.hypot(...v); return v.map(x => x / k); }); }
  const o = []; M.lines.forEach((l, i) => { if (i === M.oval) { o.push(l.map(j => apply(R, M.v[j]))); return; } let r = []; for (const j of l) { if (apply(R, M.out[j])[2] > .16) r.push(apply(R, M.v[j])); else { if (r.length > 1) o.push(r); r = []; } } if (r.length > 1) o.push(r); });
  return o.map(l => l.map(p => [p[0], -p[1]]));
}
/* a small car, built like the head: nose toward you when R is no turn at all */
const CAR = (() => {
  const v = [], t = [], quad = (a, b, c, d) => t.push([a, b, c], [a, c, d]);
  const loft = (rows, close = true) => { const n = rows[0].length, o = v.length; rows.forEach(r => v.push(...r)); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; quad(o + i * n + j, o + i * n + k, o + (i + 1) * n + k, o + (i + 1) * n + j); } if (close) { const e = o + (rows.length - 1) * n; for (let j = 1; j + 1 < n; j++) { t.push([o, o + j + 1, o + j]); t.push([e, e + j, e + j + 1]); } } };
  // cross-sections from tail to nose: half width, bottom, top; corners cut so it catches light
  const slab = (z, w, b, h, q = .04) => [[-w, b + q, z], [-w + q, b, z], [w - q, b, z], [w, b + q, z], [w, h - q, z], [w - q, h, z], [-w + q, h, z], [-w, h - q, z]];
  loft([slab(-.62, .25, -.16, .0), slab(-.58, .285, -.2, .04), slab(-.2, .3, -.21, .06), slab(.2, .3, -.21, .05), slab(.52, .28, -.2, .0), slab(.6, .24, -.17, -.05)]);
  loft([slab(-.42, .25, .02, .05, .01), slab(-.27, .215, .02, .235, .03), slab(.0, .21, .02, .245, .03), slab(.23, .25, .02, .05, .01)]);
  for (const z of [-.37, .36]) for (const s of [-1, 1]) { const o = v.length, n = 12, x0 = s * .245, x1 = s * .315; for (const x of [x0, x1]) for (let i = 0; i < n; i++) v.push([x, -.2 + .115 * Math.cos(i * Math.PI / 6), z + .115 * Math.sin(i * Math.PI / 6)]); for (let i = 0; i < n; i++) { const k = (i + 1) % n; s > 0 ? quad(o + i, o + k, o + n + k, o + n + i) : quad(o + k, o + i, o + n + i, o + n + k); if (i > 1) s > 0 ? t.push([o + n, o + n + i, o + n + i - 1].reverse()) : t.push([o + n, o + n + i, o + n + i - 1]); } }
  for (const s of [-1, 1]) { const o = v.length, n = 8; for (let i = 0; i < n; i++) v.push([s * .185 + .045 * Math.cos(i * Math.PI / 4), -.09 + .045 * Math.sin(i * Math.PI / 4), .585]); v.push([s * .185, -.09, .63]); for (let i = 0; i < n; i++) t.push([o + i, o + (i + 1) % n, o + n]); }
  return { v, t };
})();

return { mul, turnX, turnY, turnZ, apply, between, drawHead, faceLines, CAR };
})();

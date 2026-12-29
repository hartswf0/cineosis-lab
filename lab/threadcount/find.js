"use strict";
/* Slide a drawn line over every picture, at every place and several sizes, and ask: do the edges of the picture run along it?
   A picture is a grid of 4-pixel cells (60 rows). Each cell is one byte: which of 8 directions an edge runs in there. */
const ROWS = 60, SIZES = [14, 19, 25, 33, 43, 54];
const POP = new Uint8Array(256); for (let i = 1; i < 256; i++) POP[i] = POP[i >> 1] + (i & 1);

function resample(p, n) { // even along the line
  const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = d[d.length - 1] || 1, o = []; let k = 0;
  for (let i = 0; i < n; i++) { const t = L * i / (n - 1); while (k < p.length - 2 && d[k + 1] < t) k++; const f = d[k + 1] > d[k] ? Math.min(1, (t - d[k]) / (d[k + 1] - d[k])) : 0; o.push([p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f]); }
  return o;
}
function unit(p) { // fit in a box whose longer side is 1, corner at 0,0
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); }
  const s = Math.max(c - a, d - b) || 1; return { p: p.map(q => [(q[0] - a) / s, (q[1] - b) / s]), w: (c - a) / s, h: (d - b) / s };
}
/* the drawn line at one size: cell offsets, the direction wanted there (with its neighbours), and the cells to either side */
function template(u, size, n) {
  const q = resample(u.p, n), X = new Int16Array(n), Y = new Int16Array(n), M = new Uint8Array(n), A = [];
  for (let i = 0; i < n; i++) {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], t = ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180 + 180) % 180, o = Math.floor((t + 11.25) / 22.5) % 8;
    X[i] = Math.round(q[i][0] * size); Y[i] = Math.round(q[i][1] * size); const f = ((t + 11.25) / 22.5) % 1; M[i] = 1 << o | 1 << (f > .5 ? (o + 1) % 8 : (o + 7) % 8); A.push(o);
  }
  return { X, Y, M, n, w: Math.ceil(u.w * size), h: Math.ceil(u.h * size), size };
}
/* let an edge count for the cells next to it as well */
function spread(src, w) {
  const o = new Uint8Array(src.length);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) { const v = src[y * w + x]; if (!v) continue; for (let j = y ? -1 : 0; j <= (y < ROWS - 1 ? 1 : 0); j++) for (let i = x ? -1 : 0; i <= (x < w - 1 ? 1 : 0); i++) o[(y + j) * w + x + i] |= v; }
  return o;
}
function score(f, t, x, y) { // 0..1: how much of the line is there, less what clutter would give anyway
  const { cells: C, wide: S, w } = f; let s = 0, gap = 0, worst = 0, hit = 0;
  for (let i = 0; i < t.n; i++) {
    const X = x + t.X[i], Y = y + t.Y[i], c = Y * w + X, m = t.M[i], b = S[c];
    if (b & m) { hit++; s += (C[c] & m ? 1 : .62) - .13 * (POP[b] - POP[b & m]); gap = 0; } else { gap++; if (gap > worst) worst = gap; }
  }
  return s / t.n - .8 * Math.max(0, worst / t.n - .05);
}
const b0 = b => b.t.u;
/* a quick look: how many of 18 places along the line have an edge that runs the right way. Kept small so that it gets fast at once. */
function hold(S, w, c, x, y) {
  const X = c.X, Y = c.Y, M = c.M, o = c.o, n = c.n; let h = 0, i = 0;
  for (; i < 8; i++) { const k = o[i]; if (S[(y + Y[k]) * w + x + X[k]] & M[k]) h++; }
  if (h < 5) return 0; for (; i < n; i++) { const k = o[i]; if (S[(y + Y[k]) * w + x + X[k]] & M[k]) h++; }
  return h;
}
/* best place in one picture */
function look(f, T, floor, at) {
  const far = at ? (x, y, u, z) => .6 * at.w * Math.hypot((x + u.w * z / 2 - f.w / 2) / ROWS - at.x, (y + u.h * z / 2) / ROWS - at.y, (z / ROWS - at.k) / 2) : () => 0;
  let best = null;
  for (const t of T) { const c = t.c, xe = f.w - c.w - 2, ye = ROWS - c.h - 2; if (xe < 1 || ye < 1) continue;
    for (let y = 1; y <= ye; y += 2) for (let x = 1; x <= xe; x += 2) {
      if (hold(f.wide, f.w, c, x, y) < c.n * .72) continue; const s = score(f, t.f, x, y) + t.bonus - far(x, y, t.u, t.size); if (s > floor && (!best || s > best.s)) best = { s, x, y, t };
    } }
  if (!best) return null;
  let b = best; for (const g of [.9, .95, 1, 1.05, 1.1]) { const t = template(best.t.u, best.t.size * g, best.t.f.n); for (let y = best.y - 3; y <= best.y + 3; y++) for (let x = best.x - 3; x <= best.x + 3; x++) { if (x < 0 || y < 0 || x + t.w >= f.w || y + t.h >= ROWS) continue; const s = score(f, t, x, y) + best.t.bonus - far(x, y, best.t.u, t.size); if (s > b.s) b = { s, x, y, size: t.size }; } }
  const z = b.size || b.t.size, x1 = Math.min(f.w - 1, Math.ceil(b.x + b0(best).w * z)), y1 = Math.min(ROWS - 1, Math.ceil(b.y + b0(best).h * z)); let lit = 0, all = 0; // a picture that is all edges would hold any line: mark it down
  for (let y = b.y; y <= y1; y++) for (let x = b.x; x <= x1; x++) { all++; if (f.cells[y * f.w + x]) lit++; }
  b.s -= .6 * Math.max(0, lit / all - .3);
  return { s: b.s, x: b.x / ROWS, y: b.y / ROWS, k: (b.size || b.t.size) / ROWS }; // place and size in picture heights
}
function prepare(line) {
  const u = unit(line), L = resample(u.p, 64).reduce((s, q, i, a) => i ? s + Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) : 0, 0), T = [];
  for (const z of SIZES) { const n = Math.min(72, Math.max(20, Math.round(L * z / 1.5))), c = template(u, z, 18), o = []; for (let i = 0; i < 18; i++) o.push(i * 7 % 18); c.o = o; T.push({ u, size: z, c, f: template(u, z, n), bonus: .12 * Math.log(z / 25) }); }
  return { u, T };
}
if (typeof module !== 'undefined') module.exports = { look, prepare, spread, resample, unit, ROWS };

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
function score(f, t, x, y, least = -9) { // 0..1: how much of the line is there, less what clutter would give anyway
  const { cells: C, wide: S, w } = f; let s = 0, gap = 0, worst = 0, hit = 0;
  for (let i = 0; i < t.n; i++) {
    const X = x + t.X[i], Y = y + t.Y[i], c = Y * w + X, m = t.M[i], b = S[c];
    if (b & m) { hit++; s += (C[c] & m ? 1 : .62) - .13 * (POP[b] - POP[b & m]); gap = 0; } else { gap++; if (gap > worst) worst = gap; }
    if ((i & 7) === 7 && (s + t.n - 1 - i) / t.n - .8 * Math.max(0, worst / t.n - .05) <= least) return -9; /* it cannot win any more */
  }
  return s / t.n - .8 * Math.max(0, worst / t.n - .05);
}
const b0 = b => b.t.u;
/* A quick look, for 32 places at once: how many of 18 places along the line have an edge that runs the right way. Each picture keeps, for each pair of directions, one bit for each cell that has such an edge.
   Shift the rows by the shape of the line, add them up bit by bit, and every place that holds enough of it is one bit in the answer. */
const PAIR_B = new Uint8Array(256); for (let i = 0; i < 8; i++) PAIR_B[1 << i | 1 << (i + 1) % 8] = i;
function bitsOf(f) {
  const q = (f.w + 31 >> 5) + 1, B = new Int32Array(8 * ROWS * q + q + 4), S = f.wide, w = f.w;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) { const v = S[y * w + x]; if (!v) continue; const any = v | v >> 1 | v << 7; for (let d = 0; d < 8; d++) if (any >> d & 1) B[(d * ROWS + y) * q + (x >> 5)] |= 1 << (x & 31); }
  f.q = q; return f.bits = B;
}
const ODD_B = 0xAAAAAAAA | 0;
function rowBits(B, q, c, y, W, need_b) { /* places x = 32 W .. 32 W + 31 in row y */
  let a = 0, b = 0, d = 0, e = 0, g = 0; const X = c.X, Y = c.Y, D = c.D, o = c.o, n = c.n;
  for (let i = 0; i < n; i++) {
    const k = o[i], j = (D[k] * ROWS + y + Y[k]) * q + W + (X[k] >> 5), s = X[k] & 31, v = s ? B[j] >>> s | B[j + 1] << 32 - s : B[j];
    let t = a & v; a ^= v; let u = b & t; b ^= t; t = d & u; d ^= u; u = e & t; e ^= t; g |= u;
    if (i === 7 && !(e | d & (a | b))) return 0; /* fewer than 5 of the first 8, everywhere */
    if (i === 7) need_b.m = e | d & (a | b);
  }
  /* 13 or more of 18: 16 and up, or 8 + 4 + 1 and up */
  return need_b.m & (g | e & d & (a | b));
}
const need_b = { m: 0 };
/* best place in one picture */
function look(f, T, floor, at) {
  const far = at ? (x, y, u, z) => .6 * at.w * Math.hypot((x + u.w * z / 2 - f.w / 2) / ROWS - at.x, (y + u.h * z / 2) / ROWS - at.y, (z / ROWS - at.k) / 2) : () => 0;
  let best = null;
  for (const t of T) { const c = t.c, xe = f.w - c.w - 2, ye = ROWS - c.h - 2; if (xe < 1 || ye < 1) continue;
    const B = f.bits || bitsOf(f), q = f.q; if (!c.D) c.D = Uint8Array.from(c.M, m => PAIR_B[m]);
    for (let y = 1; y <= ye; y += 2) for (let W = 0; W <= xe >> 5; W++) for (let R = rowBits(B, q, c, y, W, need_b) & ODD_B; R; R &= R - 1) {
      const x = W * 32 + 31 - Math.clz32(R & -R); if (x > xe) break; const e = t.bonus - far(x, y, t.u, t.size), s = score(f, t.f, x, y, (best ? best.s : floor) - e - 1e-9) + e; if (s > floor && (!best || s > best.s)) best = { s, x, y, t };
    } }
  if (!best) return null;
  let b = best; for (const g of [.9, .95, 1, 1.05, 1.1]) { const t = (best.t.near ||= {})[g] ||= template(best.t.u, best.t.size * g, best.t.f.n); for (let y = best.y - 3; y <= best.y + 3; y++) for (let x = best.x - 3; x <= best.x + 3; x++) { if (x < 0 || y < 0 || x + t.w >= f.w || y + t.h >= ROWS) continue; const e = best.t.bonus - far(x, y, best.t.u, t.size), s = score(f, t, x, y, b.s - e - 1e-9) + e; if (s > b.s) b = { s, x, y, size: t.size }; } }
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

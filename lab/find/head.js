"use strict";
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
if (typeof module !== 'undefined') module.exports = { mul, turnX, turnY, turnZ, between, apply };

"use strict";
/* The same reading of a picture that the archive had, done here for a picture of your own: 240 lines high, clear edges only, 4-pixel cells, 8 directions. */
function readEdges(g, w, full) {
  const h = 240, n = w * h, cw = (w >> 2) + 1, out = new Uint8Array(ROWS * cw), b = new Float32Array(n);
  let y0 = 0, y1 = h, x0 = 0, x1 = w; const rowMax = y => { let m = 0; for (let x = 0; x < w; x++) m = Math.max(m, g[y * w + x]); return m; }, colMax = x => { let m = 0; for (let y = 0; y < h; y++) m = Math.max(m, g[y * w + x]); return m; };
  while (y0 < h - 1 && rowMax(y0) <= 26) y0++; while (y1 > y0 + 1 && rowMax(y1 - 1) <= 26) y1--; while (x0 < w - 1 && colMax(x0) <= 26) x0++; while (x1 > x0 + 1 && colMax(x1 - 1) <= 26) x1--; // black borders are not the picture
  y0 = Math.ceil(y0 / 4) * 4; x0 = Math.ceil(x0 / 4) * 4;
  const CW = new Float32Array(256), SW = []; for (let i = 0; i < 256; i++) CW[i] = Math.exp(-i * i / (2 * 38 * 38)); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 9) SW.push([i, j, Math.exp(-(i * i + j * j) / 50)]);
  const cl = (v, a, z) => v < a ? a : v >= z ? z - 1 : v;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const c = g[y * w + x]; let s = 0, t = 0; for (const [i, j, k] of SW) { const v = g[cl(y + j, y0, y1) * w + cl(x + i, x0, x1)], q = k * CW[Math.abs(v - c)]; s += q * v; t += q; } b[y * w + x] = Math.round(s / t); }
  const X = new Float32Array(n), Y = new Float32Array(n), M = new Float32Array(n), H = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (i, j) => b[cl(y + j, y0, y1) * w + cl(x + i, x0, x1)], k = y * w + x; X[k] = p(1, -1) + 2 * p(1, 0) + p(1, 1) - p(-1, -1) - 2 * p(-1, 0) - p(-1, 1); Y[k] = p(-1, 1) + 2 * p(0, 1) + p(1, 1) - p(-1, -1) - 2 * p(0, -1) - p(1, -1); M[k] = Math.abs(X[k]) + Math.abs(Y[k]); H.push(Math.hypot(X[k], Y[k])); }
  const srt = Float32Array.from(H).sort(), hi = Math.max(70, srt[Math.floor(srt.length * .93)] || 0), lo = .45 * hi, E = new Uint8Array(n), st = [];
  for (let y = y0 + 1; y < y1 - 1; y++) for (let x = x0 + 1; x < x1 - 1; x++) { const k = y * w + x, m = M[k]; if (m <= lo) continue; const ax = Math.abs(X[k]), ay = Math.abs(Y[k]); let ok; if (ay < ax * .4142) ok = m > M[k - 1] && m >= M[k + 1]; else if (ay > ax * 2.4142) ok = m > M[k - w] && m >= M[k + w]; else { const s = X[k] * Y[k] < 0 ? -1 : 1; ok = m > M[k - w - s] && m > M[k + w + s]; } if (ok) { E[k] = 1; if (m > hi) { E[k] = 2; st.push(k); } } }
  while (st.length) { const k = st.pop(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = k + j * w + i; if (E[q] === 1) { E[q] = 2; st.push(q); } } }
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (E[y * w + x] !== 2 || y < y0 + 5 || y >= y1 - 5 || x < x0 + 5 || x >= x1 - 5) E[y * w + x] = 0;
  const cnt = new Uint8Array(ROWS * cw * 8);
  for (let k = 0; k < n; k++) if (E[k] === 2) { const c = [k]; E[k] = 3; for (let a = 0; a < c.length; a++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = c[a] + j * w + i; if (E[q] === 2) { E[q] = 3; c.push(q); } } if (c.length >= 26) for (const q of c) { const a = ((Math.atan2(Y[q], X[q]) * 180 / Math.PI + 90) % 180 + 180) % 180, o = Math.floor((a + 11.25) / 22.5) % 8, x = q % w, y = (q - x) / w; cnt[((y >> 2) * cw + (x >> 2)) * 8 + o]++; } }
  for (let i = 0; i < ROWS * cw; i++) for (let o = 0; o < 8; o++) if (cnt[i * 8 + o] >= 2) out[i] |= 1 << o;
  if (full) return { cells: out, w: cw, E, X, Y, M, W: w, box: [x0, y0, x1, y1] };
  return { cells: out, w: cw };
}
if (typeof module !== 'undefined') module.exports = { readEdges };

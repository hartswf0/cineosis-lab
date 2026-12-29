"use strict";
/* whole pictures: which way the edges run in each part, light and dark, and how far the main outlines lie on each other */
const Whole = (() => {
/* How a whole picture is built: which way its edges run in each part of the frame, and where it is light and dark. */
const GX = 16, GY = 12, CD = GX * GY * 8;
function structure(cells, w) { // 8 directions in each of 16 x 12 places, blurred a little, so near counts as near
  const o = new Float32Array(CD);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) {
    let v = cells[y * w + x]; if (!v) continue; const gx = (x + .5) / w * GX - .5, gy = (y + .5) / ROWS * GY - .5, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0, n = 1 / POP[v];
    for (let b = 0; b < 8; b++) if (v >> b & 1) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= GX || Y >= GY) continue; const z = n * (i ? fx : 1 - fx) * (j ? fy : 1 - fy), a = (Y * GX + X) * 8; o[a + b] += z; o[a + (b + 1) % 8] += z * .35; o[a + (b + 7) % 8] += z * .35; }
  }
  for (let i = 0; i < CD; i++) o[i] = Math.sqrt(o[i]);
  return o;
}
function norm(v) { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; for (let i = 0; i < v.length; i++) v[i] /= s; return v; }
function tones(t) { let m = 0, d = 0; for (const x of t) m += x; m /= t.length; for (const x of t) d += (x - m) ** 2; d = Math.sqrt(d / t.length); const v = norm(Float32Array.from(t, x => x - m)), k = Math.min(1, d / 30); return v.map(x => x * k); } // a flat grey picture says little
const likeness = (a, b) => .35 * dot(a.e, b.e) + .27 * dot(a.tone, b.tone) + .85 * overlay(a.o, b.o);
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
/* what every picture has a bit of counts for nothing */
function less(v, mean) { const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] - .8 * mean[i]; return norm(o); }
/* the main outlines: long clean edges on an 80 x 60 grid, as a list of places and directions, and as a map that forgives two cells */
const FW = 80;
function outlines(cells, w) {
  const g = new Uint8Array(FW * ROWS); for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) { const v = cells[y * w + x]; if (v) g[y * FW + Math.min(FW - 1, Math.floor((x + .5) * FW / w))] |= v; }
  const S = new Uint16Array((FW + 1) * (ROWS + 1)); for (let y = 0; y < ROWS; y++) for (let x = 0; x < FW; x++) S[(y + 1) * (FW + 1) + x + 1] = (g[y * FW + x] ? 1 : 0) + S[y * (FW + 1) + x + 1] + S[(y + 1) * (FW + 1) + x] - S[y * (FW + 1) + x];
  const busy = (x, y) => { const a = Math.max(0, x - 4), b = Math.max(0, y - 4), c = Math.min(FW, x + 5), d = Math.min(ROWS, y + 5), q = FW + 1; return (S[d * q + c] - S[b * q + c] - S[d * q + a] + S[b * q + a]) / ((c - a) * (d - b)); };
  const X = [], Y = [], V = [], seen = new Uint8Array(g.length), map = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i++) if (g[i] && !seen[i]) { const r = [i]; seen[i] = 1; let x0 = FW, x1 = 0, y0 = ROWS, y1 = 0; for (let a = 0; a < r.length; a++) { const x = r[a] % FW, y = (r[a] - x) / FW; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const u = x + l, v = y + j, z = v * FW + u; if (u >= 0 && v >= 0 && u < FW && v < ROWS && g[z] && !seen[z]) { seen[z] = 1; r.push(z); } } } if (Math.hypot(x1 - x0, y1 - y0) < 9) continue; for (const z of r) { const x = z % FW, y = (z - x) / FW; if (busy(x, y) < .42) { X.push(x); Y.push(y); V.push(g[z]); } } }
  for (let i = 0; i < X.length; i++) for (let j = -2; j <= 2; j++) for (let l = -2; l <= 2; l++) { const u = X[i] + l, v = Y[i] + j; if (u >= 0 && v >= 0 && u < FW && v < ROWS) map[v * FW + u] |= V[i]; }
  let lit = 0; for (const v of map) lit += POP[v]; return { X: Uint8Array.from(X), Y: Uint8Array.from(Y), V: Uint8Array.from(V), map, thick: lit / (map.length * 8) };
}
/* how far two sets of outlines lie on each other, less what chance would give, with a small slide allowed */
function overlay(a, b) {
  const n = a.X.length, m = b.X.length; if (n < 25 || m < 25) return 0; let best = 0;
  const on = (p, q, dx, dy, chance) => { let h = 0; const k = p.X.length; for (let i = 0; i < k; i++) { const x = p.X[i] + dx, y = p.Y[i] + dy; if (x >= 0 && y >= 0 && x < FW && y < ROWS && q.map[y * FW + x] & p.V[i]) h++; } return Math.max(0, (h / k - chance) / (1 - chance)); };
  for (let dy = -6; dy <= 6; dy += 3) for (let dx = -8; dx <= 8; dx += 4) { const r = on(a, b, dx, dy, b.thick); if (r * 1.4 < best) continue; const p = on(b, a, -dx, -dy, a.thick), s = r + p ? 2 * r * p / (r + p) - .006 * Math.hypot(dx, dy) : 0; if (s > best) best = s; }
  return best * Math.min(1, m / 90, n / 40);
}
/* the long clean edges two pictures have in common, as short strokes. Grass, crowds and leaves are left out. */
function shared(f, k, w0) {
  const w = f.w, on = new Uint8Array(ROWS * w), busy = (x, y) => { let c = 0, n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < ROWS) { n++; if (f.cells[Y * w + X]) c++; } } return c / n; };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) { const v = f.cells[y * w + x]; if (v && busy(x, y) < .5) on[y * w + x] = v & k[y * w0 + Math.min(w0 - 1, Math.round(x * w0 / w))]; }
  const runs = [];
  for (let b = 0; b < 8; b++) { const m = 1 << b | 1 << (b + 1) % 8, seen = new Uint8Array(on.length); // runs that keep one direction, or turn slowly
    for (let i = 0; i < on.length; i++) if (on[i] & m && !seen[i]) { const r = [i]; seen[i] = 1; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let a = 0; a < r.length; a++) { const x = r[a] % w, y = (r[a] - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const X = x + l, Y = y + j, z = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < ROWS && on[z] & m && !seen[z]) { seen[z] = 1; r.push(z); } } } const L = Math.hypot(x1 - x0, y1 - y0); if (L >= 9) runs.push({ r, L, b }); } }
  runs.sort((p, q) => q.L - p.L); const o = [], used = new Uint8Array(on.length); let n = 0;
  for (const { r, b } of runs) { if (n > 120) break; const nx = b === 0 || b === 7 || b === 1 ? 0 : 1; for (const z of r) { if (used[z]) continue; const x = z % w; used[z] = 1; const q = nx ? z + 1 : z + w; if (q < used.length) used[q] = 1; let d = b; if (!(on[z] >> b & 1)) d = (b + 1) % 8; o.push(x, (z - x) / w, d); n++; } }
  return o;
}

let mean = null;
const set = m => { mean = Float32Array.from(m); }, read = (cells, w, tone, wide) => { const st = structure(cells, w); norm(st); return { w, cells, wide, e: less(st, mean), tone: tones(tone), o: outlines(cells, w) }; };
return { set, read, likeness, shared };
})();

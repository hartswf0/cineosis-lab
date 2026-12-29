"use strict";
/* Follows small patches of a film from picture to picture, on this device.
   Frames are grey, 180 lines high. Each patch is matched coarse to fine (Lucas-Kanade), forward and back again; one that does not come home is let go.
   The camera's own movement is worked out from what most of the picture does, and taken away: a thing you follow with the phone still travels. */
const TH = 180, RAD = 5, LEVELS = 4;
function pyramid(g, w, h) { const P = [{ g, w, h }]; for (let l = 1; l < LEVELS; l++) { const a = P[l - 1], W = a.w >> 1, H = a.h >> 1, o = new Float32Array(W * H), A = a.g, q = a.w; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = 2 * y * q + 2 * x; o[y * W + x] = (A[k] + A[k + 1] + A[k + q] + A[k + q + 1]) / 4; } P.push({ g: o, w: W, h: H }); } return P; }
const SZ = 2 * RAD + 1, T0 = new Float32Array((SZ + 2) * (SZ + 2)), GX = new Float32Array(SZ * SZ), GY = new Float32Array(SZ * SZ);
/* where did the patch at x,y in A go in B? starts looking at x+dx,y+dy */
function step(A, B, x, y, dx, dy, out) {
  let u = dx / 2 ** LEVELS, v = dy / 2 ** LEVELS, err = 0;
  for (let l = LEVELS - 1; l >= 0; l--) {
    u *= 2; v *= 2; const a = A[l], b = B[l], s = 2 ** l, px = (x + .5) / s - .5, py = (y + .5) / s - .5, w = a.w, h = a.h, R = l === LEVELS - 1 ? RAD - 1 : RAD, n = 2 * R + 1, m = n + 2;
    const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0, c00 = (1 - fx) * (1 - fy), c10 = fx * (1 - fy), c01 = (1 - fx) * fy, c11 = fx * fy, ag = a.g, bg = b.g;
    for (let j = 0; j < m; j++) { let Y = y0 + j - R - 1; Y = Y < 0 ? 0 : Y > h - 2 ? h - 2 : Y; for (let i = 0; i < m; i++) { let X = x0 + i - R - 1; X = X < 0 ? 0 : X > w - 2 ? w - 2 : X; const k = Y * w + X; T0[j * m + i] = c00 * ag[k] + c10 * ag[k + 1] + c01 * ag[k + w] + c11 * ag[k + w + 1]; } }
    let xx = 0, xy = 0, yy = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j + 1) * m + i + 1, gx = (T0[k + 1] - T0[k - 1]) / 2, gy = (T0[k + m] - T0[k - m]) / 2; GX[j * n + i] = gx; GY[j * n + i] = gy; xx += gx * gx; xy += gx * gy; yy += gy * gy; }
    const det = xx * yy - xy * xy; if (det < 1 * n * n) { if (!l) return false; continue; }
    for (let it = 0; it < 9; it++) {
      const qx = px + u, qy = py + v; if (qx < 1 || qy < 1 || qx > w - 2 || qy > h - 2) return false;
      const X0 = Math.floor(qx), Y0 = Math.floor(qy), ax = qx - X0, ay = qy - Y0, d00 = (1 - ax) * (1 - ay), d10 = ax * (1 - ay), d01 = (1 - ax) * ay, d11 = ax * ay; let ex = 0, ey = 0; err = 0;
      for (let j = 0; j < n; j++) { let Y = Y0 + j - R; Y = Y < 0 ? 0 : Y > h - 2 ? h - 2 : Y; for (let i = 0; i < n; i++) { let X = X0 + i - R; X = X < 0 ? 0 : X > w - 2 ? w - 2 : X; const k = Y * w + X, d = T0[(j + 1) * m + i + 1] - (d00 * bg[k] + d10 * bg[k + 1] + d01 * bg[k + w] + d11 * bg[k + w + 1]); err += d < 0 ? -d : d; ex += d * GX[j * n + i]; ey += d * GY[j * n + i]; } }
      const du = (yy * ex - xy * ey) / det, dv = (xx * ey - xy * ex) / det; u += du; v += dv; if (du * du + dv * dv < 4e-4) break;
    }
    err /= n * n;
  }
  out[0] = x + u; out[1] = y + v; out[2] = err; return out[0] > 2 && out[1] > 2 && out[0] < A[0].w - 3 && out[1] < A[0].h - 3;
}
const F = new Float32Array(3), K = new Float32Array(3);
function follow(A, B, x, y, dx = 0, dy = 0) { // there and back
  if (!step(A, B, x, y, dx, dy, F) || F[2] > 22) { if (!(dx || dy) || !step(A, B, x, y, 0, 0, F) || F[2] > 22) return null; }
  const nx = F[0], ny = F[1]; if (!step(B, A, nx, ny, x - nx, y - ny, K)) return null; const e = Math.hypot(K[0] - x, K[1] - y); return e > 1.1 ? null : [nx, ny];
}
/* places worth holding on to: corners, spread out */
function corners(P, most, taken, gap = 9) {
  const { g, w, h } = P[0], cw = 6, C = []; for (let y = 8; y < h - 8; y += 2) for (let x = 8; x < w - 8; x += 2) { let a = 0, b = 0, c = 0; for (let j = -3; j <= 3; j += 1) for (let i = -3; i <= 3; i += 1) { const k = (y + j) * w + x + i, u = g[k + 1] - g[k - 1], v = g[k + w] - g[k - w]; a += u * u; b += u * v; c += v * v; } const e = (a + c) / 2 - Math.sqrt((a - c) ** 2 / 4 + b * b); if (e > 900) C.push([e, x, y]); }
  C.sort((p, q) => q[0] - p[0]); const G = new Uint8Array(Math.ceil(w / cw) * Math.ceil(h / cw)), W = Math.ceil(w / cw), r = Math.ceil(gap / cw), put = (x, y) => { const X = Math.floor(x / cw), Y = Math.floor(y / cw); for (let j = -r + 1; j < r; j++) for (let i = -r + 1; i < r; i++) if (X + i >= 0 && X + i < W && Y + j >= 0 && (Y + j) * W + X + i < G.length) G[(Y + j) * W + X + i] = 1; };
  for (const p of taken) put(p[0], p[1]); const o = []; for (const [, x, y] of C) { if (o.length >= most) break; if (G[Math.floor(y / cw) * W + Math.floor(x / cw)]) continue; put(x, y); o.push([x, y]); } return o;
}
/* a move, turn and scale (z -> a z + b) that most points agree on; far-apart agreement counts for more than a crowd in one corner */
function agree(pairs, w, h) {
  const n = pairs.length; if (n < 8) return null; let best = null; const cell = p => Math.floor(p[0] / w * 5) + 5 * Math.floor(p[1] / h * 5);
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) % n;
  const fit = (I) => { let sx = 0, sy = 0, tx = 0, ty = 0; for (const p of I) { sx += p[0]; sy += p[1]; tx += p[2]; ty += p[3]; } const m = I.length; sx /= m; sy /= m; tx /= m; ty /= m; let a = 0, b = 0, d = 0; for (const p of I) { const x = p[0] - sx, y = p[1] - sy, X = p[2] - tx, Y = p[3] - ty; a += x * X + y * Y; b += x * Y - y * X; d += x * x + y * y; } if (d < 1) return null; a /= d; b /= d; return [a, b, tx - a * sx + b * sy, ty - b * sx - a * sy]; };
  const off = (M, p) => Math.hypot(M[0] * p[0] - M[1] * p[1] + M[2] - p[2], M[1] * p[0] + M[0] * p[1] + M[3] - p[3]);
  for (let t = 0; t < 70; t++) { const p = pairs[rnd()], q = pairs[rnd()]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < h * .2) continue; const M = fit([p, q]); if (!M || Math.abs(M[0] - 1) > .15 || Math.abs(M[1]) > .15) continue; const I = pairs.filter(z => off(M, z) < .8), s = new Set(I.map(cell)).size * 3 + I.length * .4; if (!best || s > best.s) best = { s, I, M }; }
  const rest = pairs.filter(z => Math.hypot(z[0] - z[2], z[1] - z[3]) < .22); if (rest.length > n * .25 && new Set(rest.map(cell)).size > 3) return { M: [1, 0, 0, 0], share: 1, wide: 25 }; // a camera on a table: whatever moves is not it
  if (!best || best.I.length < 6) return null; let M = fit(best.I) || best.M; const I = pairs.filter(z => off(M, z) < 1); if (I.length > 5) M = fit(I) || M; return { M, share: I.length / n, wide: new Set(I.map(cell)).size };
}
const mul = (A, B) => [A[0] * B[0] - A[1] * B[1], A[1] * B[0] + A[0] * B[1], A[0] * B[2] - A[1] * B[3] + A[2], A[1] * B[2] + A[0] * B[3] + A[3]]; // A after B
const inv = M => { const d = M[0] ** 2 + M[1] ** 2, a = M[0] / d, b = -M[1] / d; return [a, b, -(a * M[2] - b * M[3]), -(b * M[2] + a * M[3])]; };
const put = (M, p) => [M[0] * p[0] - M[1] * p[1] + M[2], M[1] * p[0] + M[0] * p[1] + M[3]];

/* watching a film: give it pictures in order */
class Watch {
  constructor(w, h = TH) { this.w = w; this.h = h; this.P = []; this.t = []; this.live = []; this.done = []; this.cam = []; }
  add(g, t) {
    const n = this.P.length, P = pyramid(g, this.w, this.h); this.P.push(P); this.t.push(t);
    if (n) { const Q = this.P[n - 1], pairs = [], keep = [];
      let cut = 0; { const a = Q[3].g, b = P[3].g; for (let i = 0; i < a.length; i++) cut += Math.abs(a[i] - b[i]); cut /= a.length; }
      for (const k of this.live) { const p = k.p[k.p.length - 1], o = k.p[k.p.length - 2] || p, z = cut > 55 ? null : follow(Q, P, p[0], p[1], p[0] - o[0], p[1] - o[1]); if (z) { k.p.push(z); keep.push(k); pairs.push([p[0], p[1], z[0], z[1]]); } else this.done.push(k); }
      this.live = keep; const M = agree(pairs, this.w, this.h); this.cam.push(M && M.wide >= 5 && M.share > .3 ? mul(M.M, this.cam[n - 1]) : this.cam[n - 1].slice()); this.now = M;
    } else this.cam.push([1, 0, 0, 0]);
    if (n % 4 === 0 && this.live.length < 130) for (const p of corners(P, Math.min(130 - this.live.length, n ? 24 : 130), this.live.map(k => k.p[k.p.length - 1]))) this.live.push({ a: n, p: [p] });
    return this.live;
  }
  /* one place, both ways in time */
  from(x, y, f, lo = 0, hi = this.P.length - 1) {
    const F = [[x, y]], B = []; let p = [x, y], o = p; for (let i = f; i < hi; i++) { const z = follow(this.P[i], this.P[i + 1], p[0], p[1], p[0] - o[0], p[1] - o[1]); if (!z) break; o = p; p = z; F.push(z); }
    p = [x, y]; o = F[1] ? [2 * x - F[1][0], 2 * y - F[1][1]] : p; o = [2 * p[0] - o[0], 2 * p[1] - o[1]]; for (let i = f; i > lo; i--) { const z = follow(this.P[i], this.P[i - 1], p[0], p[1], p[0] - o[0], p[1] - o[1]); if (!z) break; o = p; p = z; B.push(z); }
    return { a: f - B.length, p: B.reverse().concat(F) };
  }
  all() { return this.done.concat(this.live); }
  /* a stretch of one track as a path on the ground, as the camera saw it in picture `ref` */
  path(k, a, b, ref) { const o = []; for (let i = a; i <= b; i++) o.push(put(mul(this.cam[ref], inv(this.cam[i])), k.p[i - k.a])); const s = (p, r) => p.map((v, i) => { let x = 0, y = 0, n = 0; for (let j = -r; j <= r; j++) { const q = p[i + j]; if (!q || !p[i - j]) continue; const w = r + 1 - Math.abs(j); x += w * q[0]; y += w * q[1]; n += w; } return [x / n, y / n]; }); return s(o, k.fast ? 1 : 2).map(q => [q[0] / this.h, q[1] / this.h]); }
  /* small fast things, a ball or a hand, blur too much to hold by their pattern. Whatever differs from both the picture before and the picture after is somewhere it was not, and will not be: link those places up */
  swift() {
    const n = this.P.length, w = this.w, h = this.h; if (this.fast?.n === n) return this.fast.L; const D = this.spots ||= [], seen = new Int32Array(w * h), mask = new Uint8Array(w * h); let stamp = 0; const near = (f, g) => { const M = mul(this.cam[g], inv(this.cam[f])); return M[0] === 1 && !M[1] && !M[2] && !M[3] ? null : M; };
    for (let f = D.length = Math.min(D.length, Math.max(0, (this.fast?.n || 0) - 5)); f < n; f++) { const L = []; for (const s of [2, 5]) { if (f < s || f + s >= n) continue; const g = this.P[f][0].g, a = this.P[f - s][0].g, b = this.P[f + s][0].g, A = near(f, f - s), B = near(f, f + s); mask.fill(0); let on = 0;
        for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) { const k = y * w + x, v = g[k]; let i = k, j = k; if (A) { const X = Math.round(A[0] * x - A[1] * y + A[2]), Y = Math.round(A[1] * x + A[0] * y + A[3]); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; i = Y * w + X; } let d = v - a[i]; if (d < 24 && d > -24) continue; if (B) { const X = Math.round(B[0] * x - B[1] * y + B[2]), Y = Math.round(B[1] * x + B[0] * y + B[3]); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; j = Y * w + X; } const e = v - b[j]; if (e < 24 && e > -24 || d * e < 0) continue; mask[k] = d > 0 ? 1 : 2; on++; }
        if (on > w * h * .12) continue; stamp++;
        for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) { const k = y * w + x; if (!mask[k] || seen[k] === stamp) continue; const q = [k], sign = mask[k]; seen[k] = stamp; let sx = 0, sy = 0, xa = w, xb = 0, ya = h, yb = 0; for (let z = 0; z < q.length; z++) { const c = q[z], X = c % w, Y = (c - X) / w; sx += X; sy += Y; if (X < xa) xa = X; if (X > xb) xb = X; if (Y < ya) ya = Y; if (Y > yb) yb = Y; for (const o of [c - 1, c + 1, c - w, c + w]) if (mask[o] === sign && seen[o] !== stamp) { seen[o] = stamp; q.push(o); } }
          const m = q.length, bw = xb - xa + 1, bh = yb - ya + 1; if (m < 28 || m > 2600 || m < bw * bh * .42 || bw > bh * 2.6 || bh > bw * 2.6) continue; const p = [sx / m, sy / m, m, sign]; const o = L.findIndex(o => o[3] === sign && Math.hypot(o[0] - p[0], o[1] - p[1]) < 3 + .6 * Math.sqrt(Math.max(o[2], m))); if (o < 0) L.push(p); else if (m > L[o][2]) L[o] = p; } }
      D.push(L); }
    let live = []; const out = [], end = t => { t.p.length -= t.gap; if (t.p.length > 9 && t.hit > t.p.length * .6) out.push({ a: t.a, p: this.centre(t), fast: .55 + .45 * Math.min(1, t.big[2] / 260) }); };
    D.forEach((L, f) => { const free = new Set(L), keep = []; live.sort((a, b) => b.hit - a.hit); for (const t of live) { const c = t.p[t.p.length - 1], b = t.p[t.p.length - 2], e = t.p[t.p.length - 3], vx = b ? c[0] - b[0] : 0, vy = b ? c[1] - b[1] : 0, ax = e ? Math.max(-3, Math.min(3, vx - b[0] + e[0])) * .6 : 0, ay = e ? Math.max(-3, Math.min(3, vy - b[1] + e[1])) * .6 : 0, x = c[0] + vx + ax, y = c[1] + vy + ay, reach = b ? 5 + .55 * Math.hypot(vx, vy) + t.gap * 2 : 15; let m = null, ms = 1; for (const q of free) { const s = Math.hypot(q[0] - x, q[1] - y) / reach + Math.abs(Math.log(q[2] / t.size)) * .62 + (q[3] === t.sign ? 0 : 1); if (s < ms) { ms = s; m = q; } }
        if (!m && b && t.gap < 3) { const u = t.p[t.p.length - 1 - t.gap], go = 7 + 1.15 * Math.hypot(vx, vy) * (1 + t.gap * .5); ms = 1; for (const q of free) { const s = Math.hypot(q[0] - u[0], q[1] - u[1]) / go + Math.abs(Math.log(q[2] / t.size)) * .8 + (q[3] === t.sign ? 0 : 1); if (s < ms) { ms = s; m = q; } } }
        if (m) { free.delete(m); if (t.gap) { const u = t.p[t.p.length - 1 - t.gap]; for (let z = 1; z <= t.gap; z++) { const i = t.p.length - 1 - t.gap + z, r = z / (t.gap + 1); t.p[i] = [t.p[i][0] * .5 + .5 * (u[0] + (m[0] - u[0]) * r), t.p[i][1] * .5 + .5 * (u[1] + (m[1] - u[1]) * r)]; } } t.p.push([m[0], m[1]]); if (m[2] > t.big[2]) t.big = [t.p.length - 1, m, m[2]]; t.size = t.size * .7 + .3 * m[2]; t.gap = 0; t.hit++; keep.push(t); } else if (t.gap < 4 && t.p.length > 3) { t.p.push([x, y]); t.gap++; keep.push(t); } else end(t); }
      for (const q of free) keep.push({ a: f, p: [[q[0], q[1]]], size: q[2], sign: q[3], gap: 0, hit: 1, big: [0, q, q[2]] }); live = keep; }); live.forEach(end); this.fast = { n, L: out, D }; return out;
  }
  /* what differs is only a part of the thing when it slows down: lay its best view over each picture and move on to where that fits */
  centre(t) {
    const R = Math.max(5, Math.min(16, Math.round(Math.sqrt(t.big[2] / Math.PI) * 1.35))), st = R > 9 ? 2 : 1, w = this.w, h = this.h, take = (g, X, Y) => { const o = []; let m = 0; for (let y = -R; y <= R; y += st) for (let x = -R; x <= R; x += st) { const v = g[Math.max(0, Math.min(h - 1, Y + y)) * w + Math.max(0, Math.min(w - 1, X + x))]; o.push(v); m += v; } m /= o.length; let e = 1; for (let i = 0; i < o.length; i++) { o[i] -= m; e += o[i] * o[i]; } return { o, e }; };
    const T = take(this.P[t.a + t.big[0]][0].g, Math.round(t.big[1][0]), Math.round(t.big[1][1])), D = []; let was = [0, 0];
    for (let i = 0; i < t.p.length; i++) { const g = this.P[t.a + i][0].g, X = Math.round(t.p[i][0]), Y = Math.round(t.p[i][1]); let b = -1, B = null; const S = Math.round(R * 1.1), fit = (x, y) => { const q = take(g, X + x, Y + y); let c = 0; for (let k = 0; k < q.o.length; k++) c += q.o[k] * T.o[k]; return c / Math.sqrt(q.e * T.e) - .012 * Math.hypot(x - was[0], y - was[1]) - .006 * Math.hypot(x, y); }; for (let y = -S; y <= S; y += 2) for (let x = -S; x <= S; x += 2) { const c = fit(x, y); if (c > b) { b = c; B = [x, y]; } } const C = B; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) { const c = fit(C[0] + x, C[1] + y); if (c > b) { b = c; B = [C[0] + x, C[1] + y]; } } was = b > .45 ? B : [was[0] * .7, was[1] * .7]; D.push(was); }
    return t.p.map((q, i) => { const d = D[i]; return [Math.round(q[0]) + d[0], Math.round(q[1]) + d[1]]; });
  }
  /* what is worth following: it goes somewhere, it bends, it is not alone, and it is not the camera */
  best(most = 5) {
    const T = this.t, C = [], all = this.all().filter(k => k.p.length > 8).concat(this.swift()), n = T.length;
    for (const k of all) { const a = k.a, b = a + k.p.length - 1; for (const len of k.fast ? [2.2, 1.5, 1, .7, .5] : [3, 2.2, 1.5, 1]) for (let i = a; i <= b; i += k.fast ? 2 : 4) { let j = i; while (j < b && T[j] - T[i] < len) j++; const D = T[j] - T[i]; if (D < Math.min(len, 1) * .8 || D < len * .75 && len > 1) break; const p = this.path(k, i, j, i + j >> 1), s = spanOf(p); if (s < .1 || D < .4) continue;
      let L = 0, bend = 0, jerk = 0, flip = 0, turn = 0; const q = thin(p, s * .1); for (let z = 1; z < q.length; z++) L += Math.hypot(q[z][0] - q[z - 1][0], q[z][1] - q[z - 1][1]); for (let z = 2; z < q.length; z++) { let e = Math.atan2(q[z][1] - q[z - 1][1], q[z][0] - q[z - 1][0]) - Math.atan2(q[z - 1][1] - q[z - 2][1], q[z - 1][0] - q[z - 2][0]); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; bend += Math.abs(e); if (Math.abs(e) > 2) jerk++; if (Math.abs(e) > .4) { if (turn && turn !== Math.sign(e)) flip++; turn = Math.sign(e); } }
      C.push({ k, i, j, p, s, D, score: Math.min(s, .75) * (1 + .5 * Math.min(bend, 3.6) / 3.6) * (bend > (k.fast ? 12 : 7) ? .6 : 1) * (1 - (k.fast ? .04 : .12) * Math.min(4, jerk)) * (D >= 1.4 || k.fast ? 1 : .85) * (1 - .14 * Math.min(4, flip)) }); } }
    C.sort((a, b) => b.score - a.score); const O = [];
    for (const c of C.slice(0, 400)) { let near = 0; const g = Math.round((c.j - c.i) * .28), A = c.i + g, B = c.j - g, v = this.path2(c.k, A, B), go = Math.hypot(v[2][0] - v[0][0], v[2][1] - v[0][1]) + Math.hypot(v[1][0] - v[0][0], v[1][1] - v[0][1]);
      for (const k of all) { if (k === c.k || k.a > A || k.a + k.p.length - 1 < B) continue; const q = this.path2(k, A, B), d = Math.hypot(q[2][0] - q[0][0] - v[2][0] + v[0][0], q[2][1] - q[0][1] - v[2][1] + v[0][1]) + Math.hypot(q[1][0] - q[0][0] - v[1][0] + v[0][0], q[1][1] - q[0][1] - v[1][1] + v[0][1]); if (!k.fast && d < Math.max(.03, go * .35)) near++; } c.near = near; c.score *= c.k.fast ? 1.6 * c.k.fast : near > 3 ? 1 : near > 1 ? .8 : near ? .55 : .3; if (near < 6 && !c.k.fast) { const z = this.same(c.k, c.i, c.j); c.same = z; if (z < .45) c.score *= .45; }
      if (O.some(o => apartBy(o, c) < Math.max(.09, .35 * Math.min(o.s, c.s)))) continue; O.push(c); if (O.length >= most * 3) break; }
    return O.sort((a, b) => b.score - a.score).slice(0, most).map(c => this.out(c.k, c.i, c.j, c));
  }
  /* does the patch still look like itself a few pictures later? one that slid along an edge, or hopped to another thing, does not */
  same(k, a, b) { const g = Math.max(3, Math.round((b - a) / 9)); let worst = 1, sum = 0, n = 0; for (let i = a; i + g <= b; i += g) { const p = k.p[i - k.a], q = k.p[i + g - k.a], A = this.P[i][0], B = this.P[i + g][0], u = [], v = []; let ma = 0, mb = 0; for (let y = -6; y <= 6; y += 1) for (let x = -6; x <= 6; x += 1) { const f = (I, c) => { const X = Math.max(0, Math.min(I.w - 1, Math.round(c[0] + x))), Y = Math.max(0, Math.min(I.h - 1, Math.round(c[1] + y))); return I.g[Y * I.w + X]; }; const e = f(A, p), h = f(B, q); u.push(e); v.push(h); ma += e; mb += h; } ma /= u.length; mb /= u.length; let ab = 0, aa = 1, bb = 1; for (let z = 0; z < u.length; z++) { ab += (u[z] - ma) * (v[z] - mb); aa += (u[z] - ma) ** 2; bb += (v[z] - mb) ** 2; } const c = ab / Math.sqrt(aa * bb); worst = Math.min(worst, c); sum += c; n++; } return n ? .5 * worst + .5 * sum / n : 1; }
  path2(k, a, b) { const r = a + b >> 1; return [a, r, b].map(i => put(mul(this.cam[r], inv(this.cam[i])), k.p[i - k.a]).map(v => v / this.h)); }
  out(k, i, j, c = {}) { const r = i + j >> 1, T = this.t, cams = []; let still = 0; for (let f = i; f <= j; f++) { const M = mul(this.cam[f], inv(this.cam[r])); still = Math.max(still, Math.hypot(M[0] * this.w / 2 - M[1] * this.h / 2 + M[2] - this.w / 2, M[1] * this.w / 2 + M[0] * this.h / 2 + M[3] - this.h / 2) / this.h); cams.push([+M[0].toFixed(4), +M[1].toFixed(4), +(M[2] / this.h).toFixed(4), +(M[3] / this.h).toFixed(4)]); }
    const fixed = still < .012, p = c.p || this.path(k, i, j, r); return { t: T[i], d: T[j] - T[i], times: T.slice(i, j + 1).map(v => +(v - T[i]).toFixed(4)), p: p.map(v => [+v[0].toFixed(4), +v[1].toFixed(4)]), cam: fixed ? null : cams, score: c.score, near: c.near, same: c.same, fast: c.k?.fast ? 1 : 0, pan: still }; }
}
const spanOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return Math.max(c - a, d - b); };
const thin = (p, m) => { const o = [p[0]]; for (const v of p) { const q = o[o.length - 1]; if (Math.hypot(v[0] - q[0], v[1] - q[1]) > m) o.push(v); } return o; };
function apartBy(a, b) { let d = 0; for (let i = 0; i < 9; i++) { const p = a.p[Math.round(i / 8 * (a.p.length - 1))]; let m = 9; for (const q of b.p) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])); d += m / 9; } return d; }
if (typeof module !== 'undefined') module.exports = { Watch, TH, spanOf };

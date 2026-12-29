"use strict";
/* The long, clear lines that are already in a picture: walk along its edges, keep going over small gaps, stop at corners.
   And a hand-drawn line settling onto the edge it was meant for. All in picture heights. */
const LH = 240;
function walk(r) { // r: readEdges(g, w, true)
  const { E, X, Y, M, W } = r, used = new Uint8Array(E.length), P = []; for (let i = 0; i < E.length; i++) if (E[i] === 3) P.push(i); P.sort((a, b) => M[b] - M[a]); const out = [];
  const go = (k, dx, dy, line) => { let x = k % W, y = (k - x) / W; for (;;) { let b = -1, bs = 9; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const D = Math.hypot(i, j); if (!D || D > 5.2) continue; const q = k + j * W + i; if (x + i < 0 || x + i >= W || E[q] !== 3 || used[q]) continue; const c = (i * dx + j * dy) / D; if (c < .72) continue; const m = Math.hypot(X[q], Y[q]) || 1, al = Math.abs((-Y[q] * i + X[q] * j) / (m * D)), s = D * .5 + (1 - c) * 5 + (1 - al) * 3; if (s < bs) { bs = s; b = q; } }
      if (b < 0) return; const bx = b % W, by = (b - bx) / W; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) used[b + j * W + i] = 1; const n = Math.hypot(bx - x, by - y); dx = dx * .72 + .28 * (bx - x) / n; dy = dy * .72 + .28 * (by - y) / n; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; x = bx; y = by; k = b; line.push([x, y, M[k]]); } };
  for (const k of P) { if (used[k]) continue; used[k] = 1; const x = k % W, y = (k - x) / W, m = Math.hypot(X[k], Y[k]) || 1, dx = -Y[k] / m, dy = X[k] / m, a = [], b = []; go(k, dx, dy, a); go(k, -dx, -dy, b); const L = b.reverse().concat([[x, y, M[k]]], a); if (L.length > 14) out.push(L); }
  return out;
}
function bestLines(r, most = 5) {
  const H = LH, W = r.W, C = [], len = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
  for (let L of walk(r)) { const n = L.length; for (let z = 0; z < 4; z++) L = L.map((v, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)]; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4, v[2]]; });
    let from = 0; const parts = []; for (let i = 5; i < n - 5; i++) { const a = Math.atan2(L[i][1] - L[i - 5][1], L[i][0] - L[i - 5][0]), b = Math.atan2(L[i + 5][1] - L[i][1], L[i + 5][0] - L[i][0]); let d = Math.abs(a - b); d = Math.min(d, 2 * Math.PI - d); if (d > 1.15) { parts.push(L.slice(from, i)); from = i + 1; i += 5; } } parts.push(L.slice(from));
    for (const p of parts) { if (p.length < 12) continue; const l = len(p) / H; if (l < .22) continue; const q = resample(p, 14); let turn = 0, sum = 0; for (let i = 2; i < 14; i++) { let e = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]) - Math.atan2(q[i - 1][1] - q[i - 2][1], q[i - 1][0] - q[i - 2][0]); while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; turn += Math.abs(e); sum += e; }
      const force = p.reduce((s, v) => s + v[2], 0) / p.length, mx = p.reduce((s, v) => s + v[0], 0) / p.length / W, my = p.reduce((s, v) => s + v[1], 0) / p.length / H, mid = 1 - .7 * Math.hypot(mx - .5, my - .5), bend = Math.min(Math.abs(sum), 4), wob = Math.max(0, turn - Math.abs(sum));
      C.push({ p: p.map(v => [v[0] / H, v[1] / H]), score: Math.min(l, 1.6) ** .8 * Math.min(1, force / 260) ** .5 * (.35 + bend / 2) * mid * Math.exp(-wob * .35), l }); } }
  C.sort((a, b) => b.score - a.score); const O = []; for (const c of C) { if (O.length >= most) break; const q = resample(c.p, 9); if (O.some(o => q.reduce((s, v) => s + Math.min(...o.p.map(u => Math.hypot(u[0] - v[0], u[1] - v[1]))), 0) / 9 < .06)) continue; O.push(c); }
  return O.map(c => { let p = resample(c.p, 64); const [a, b] = [p[0], p[63]]; if (a[0] > b[0] + .02 || Math.abs(a[0] - b[0]) <= .02 && a[1] < b[1]) p = p.reverse(); return { p, score: c.score }; }); // read them left to right
}
/* what the hand meant: each place on the line may slip sideways to an edge that runs the same way, but not away from its neighbours */
function settle(r, p, reach = .055) {
  const n = 64, q = resample(p, n), { X, Y, M, W } = r, H = LH, K = 17, off = i => (i - (K - 1) / 2) / ((K - 1) / 2) * reach * H, N = q.map((v, i) => { const a = q[Math.max(0, i - 2)], b = q[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const gain = (i, k) => { const x = Math.round(q[i][0] * H + N[i][0] * off(k)), y = Math.round(q[i][1] * H + N[i][1] * off(k)); if (x < 2 || y < 2 || x > W - 3 || y > H - 3) return 0; const z = y * W + x, m = Math.hypot(X[z], Y[z]) || 1; return Math.min(1, M[z] / 220) * Math.max(0, Math.abs((X[z] * N[i][0] + Y[z] * N[i][1]) / m) * 1.6 - .6) - .012 * Math.abs(off(k)); };
  let S = Array.from({ length: K }, (_, k) => gain(0, k)); const B = []; for (let i = 1; i < n; i++) { const T = [], b = []; for (let k = 0; k < K; k++) { let m = -1e9, w = k; for (let j = Math.max(0, k - 2); j <= Math.min(K - 1, k + 2); j++) { const v = S[j] - .13 * Math.abs(j - k); if (v > m) { m = v; w = j; } } T.push(m + gain(i, k)); b.push(w); } S = T; B.push(b); }
  let k = S.indexOf(Math.max(...S)), got = S[k] / n; const o = []; for (let i = n - 1; i >= 0; i--) { o.push([q[i][0] + N[i][0] * off(k) / H, q[i][1] + N[i][1] * off(k) / H]); if (i) k = B[i - 1][k]; } let z = o.reverse(); for (let t = 0; t < 4; t++) z = z.map((v, i) => { const a = z[Math.max(0, i - 1)], b = z[Math.min(n - 1, i + 1)]; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; });
  return { p: z, got };
}
if (typeof module !== 'undefined') module.exports = { bestLines, settle, walk };

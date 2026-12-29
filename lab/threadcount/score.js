"use strict";
/* What a doodle is worth. Every line is 64 stitches. A stitch holds if the picture has a clear edge there that runs the same way, and its neighbours hold too.
   The per cent is simply how many hold. It is worked out the same way on every phone. */
const STITCH = 64, HOLDS = .5, BITS = new Uint8Array(256); for (let i = 1; i < 256; i++) BITS[i] = BITS[i >> 1] + (i & 1);
function ways(q, i) { const n = q.length, a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], v = ((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI % 180 + 180) % 180 + 11.25) / 22.5, o = Math.floor(v) % 8; return 1 << o | 1 << (v % 1 > .5 ? (o + 1) % 8 : (o + 7) % 8); }
const inRuns = (h, least) => h.map((v, i) => { if (!v) return 0; let a = i, b = i; while (h[a - 1]) a--; while (h[b + 1]) b++; return b - a >= least ? 1 : 0; });
/* f: { wide, w } , p: line in picture heights */
function stitches(f, p) { const q = resample(p, STITCH); return inRuns(q.map((v, i) => { const x = Math.round(v[0] * ROWS), y = Math.round(v[1] * ROWS); if (x < 0 || y < 0 || x >= f.w || y >= ROWS) return 0; const b = f.wide[y * f.w + x]; return b & ways(q, i) && BITS[b] <= 3 ? 1 : 0; }), 5); }
/* the same question while a finger is still drawing: a fingertip is wide, so it may be a little off */
function near(f, p, r = 2) { const n = p.length; return p.map((v, i) => { const m = ways(p, i), X = Math.round(v[0] * ROWS), Y = Math.round(v[1] * ROWS); for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const x = X + k, y = Y + j; if (x >= 0 && y >= 0 && x < f.w && y < ROWS && f.cells[y * f.w + x] & m) return 1; } return 0; }); }
const lineLength = p => p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0);
const smooth = (p, k = 2) => { for (; k--;) p = p.map((v, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; }); return p; };
/* how much a line turns, all its turns added up; a shaky hand does not count */
function turns(p) { const m = Math.max(.035, boxOf(p) * .07), q = [p[0]]; for (const v of p) if (Math.hypot(v[0] - q.at(-1)[0], v[1] - q.at(-1)[1]) > m) q.push(v); let t = 0; for (let i = 2; i < q.length; i++) { let a = Math.abs(Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]) - Math.atan2(q[i - 1][1] - q[i - 2][1], q[i - 1][0] - q[i - 2][0])); a = Math.min(a, 2 * Math.PI - a); if (a > .12) t += a; } return t; }
function boxOf(p) { const x = p.map(v => v[0]), y = p.map(v => v[1]); return Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); }
const tenth = v => Math.round(v * 10) / 10;
const longX = p => tenth(Math.min(4, 1 + Math.max(0, lineLength(p) - .5) * 1.1)), twistX = p => tenth(Math.min(4, 1 + Math.max(0, turns(p) - .5) / 5.5));
/* a match cut: the line is found where you drew it, at the size you drew it. a and b are the two lines, x and y the widths of the two pictures */
function cutX(a, b, x, y) { let d = 0; for (let i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - x / 2 - b[i][0] + y / 2, a[i][1] - b[i][1]); return tenth(1 + .5 * Math.max(0, 1 - d / a.length / .3)); }
const CHAIN = [1, 1.5, 2, 2.5, 3, 4];
const points = r => r.real < HOLDS ? 0 : Math.round(r.real * 100 * (r.rare || r.long * r.twist) * (r.weave || 1) * (r.cut || 1) * (r.both ? 2 : 1) * (r.again ? .5 : 1) * r.chain);
if (typeof module !== 'undefined') module.exports = { stitches, near, turns, longX, twistX, points, lineLength, smooth, boxOf, CHAIN };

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
const easy_ = () => typeof easy === 'function' && easy();
/* a short line is worth little */
const longX = p => tenth((easy_() ? Math.max(.25, Math.min(1, lineLength(p) / 1.1)) : 1) * Math.min(4, 1 + Math.max(0, lineLength(p) - .5) * 1.1)), twistX = p => tenth(Math.min(4, 1 + Math.max(0, turns(p) - .5) / 5.5));
/* a match cut: the line is found where you drew it, at the size you drew it. a and b are the two lines, x and y the widths of the two pictures */
function cutX(a, b, x, y) { let d = 0; for (let i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - x / 2 - b[i][0] + y / 2, a[i][1] - b[i][1]); return tenth(1 + .5 * Math.max(0, 1 - d / a.length / .3)); }
/* a straight line has no shape of its own: nearly every picture has an edge that would hold one. So the plainer a line is, the more its place, its length and its two ends count. 0 is a line with a shape, 1 a straight one */
const plain = p => { const a = p[0], b = p.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < boxOf(p) * .5) return 0; const s = p.map(v => ((v[0] - a[0]) * (b[1] - a[1]) - (v[1] - a[1]) * (b[0] - a[0])) / l / l), bow = Math.max(...s) - Math.min(...s); return Math.max(0, Math.min(1, 1 - (bow - .06) / .34)) * Math.max(0, Math.min(1, 2 - turns(p) / 1.5)); };
const whereabouts = (p, ar, w) => { const x = p.map(v => v[0]), y = p.map(v => v[1]); return { x: (Math.min(...x) + Math.max(...x)) / 2 - ar / 2, y: (Math.min(...y) + Math.max(...y)) / 2, k: boxOf(p), w }; };
/* how far an edge runs on past the end of the line, 0..1. Running out of the picture counts as running on */
function runsOn(f, q, m) { const a = q[m ? 63 : 0], b = q[m ? 55 : 8], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dx = (a[0] - b[0]) / l, dy = (a[1] - b[1]) / l, w = ways([b, a], 0), N = 10; let k = 0; for (let i = 3; i < 3 + N; i++) { const x = Math.round(a[0] * ROWS + dx * i), y = Math.round(a[1] * ROWS + dy * i); if (x < 0 || y < 0 || x >= f.w || y >= ROWS || f.wide[y * f.w + x] & w) k++; else break; } return k / N; }
/* the stitches a plain line keeps: the ones that are off come undone from the ends, the worse end first */
function honest(f, p, h, line, ar, w) { const q = resample(p, STITCH), l = resample(line, STITCH), a = runsOn(f, q, 0), b = runsOn(f, q, 1); let d = 0; for (let i = 0; i < STITCH; i++) d += Math.hypot(l[i][0] - ar / 2 - q[i][0] + f.w / ROWS / 2, l[i][1] - q[i][1]); d /= STITCH;
  const off = Math.min(.5, d * 2) / 2, A = Math.round(STITCH * w * (.25 * a + off)), B = Math.round(STITCH * w * (.25 * b + off)); return h.map((v, i) => i < A || i >= STITCH - B ? 0 : v); }
const CHAIN = [1, 1.5, 2, 2.5, 3, 4];
/* a pull of four or five needles twisted together is let off a little: 45% and 40% are enough */
const BAR = [1, 1, 1, 1, .9, .8], points = r => r.real < HOLDS * BAR[r.kinds?.length || 1] - 1e-9 ? 0 : Math.round(r.real * 100 * (r.rare || r.long * r.twist) * (r.weave || 1) * (r.cut || 1) * (r.both ? 2 : 1) * (r.braid || 1) * (r.bonus || 1) * (r.px || 1) * (r.again ? .5 : 1) * r.chain);
if (typeof module !== 'undefined') module.exports = { stitches, near, turns, longX, twistX, points, lineLength, smooth, boxOf, CHAIN };

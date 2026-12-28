"use strict";
importScripts('find.js', 'moves.js', 'compose.js', 'edges.js');
/* holds some parts of the archive; looks through one part each time it is asked */
const parts = new Map(); let q = null, qid = -1, mean = null;
const byLength = p => shape(resample(p, N));
function still(s, c, tone) { const st = structure(c, s.w); norm(st); return { n: s.n, j: s.j, t: s.t, w: s.w, cells: c, wide: spread(c, s.w), e: less(st, mean), tone: tones(tone), o: outlines(c, s.w) }; }
const open = async b => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
/* the long clean edges two pictures have in common, as short strokes. Grass, crowds and leaves are left out. */
function shared(f, k, w0) {
  const w = f.w, on = new Uint8Array(ROWS * w), busy = (x, y) => { let c = 0, n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < ROWS) { n++; if (f.cells[Y * w + X]) c++; } } return c / n; };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < w; x++) { const v = f.cells[y * w + x]; if (v && busy(x, y) < .5) on[y * w + x] = v & k[y * w0 + Math.min(w0 - 1, Math.round(x * w0 / w))]; }
  const runs = [];
  for (let b = 0; b < 8; b++) { const m = 1 << b | 1 << (b + 1) % 8, seen = new Uint8Array(on.length); // runs that keep one direction, or turn slowly
    for (let i = 0; i < on.length; i++) if (on[i] & m && !seen[i]) { const r = [i]; seen[i] = 1; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let a = 0; a < r.length; a++) { const x = r[a] % w, y = (r[a] - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const X = x + l, Y = y + j, z = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < ROWS && on[z] & m && !seen[z]) { seen[z] = 1; r.push(z); } } } const L = Math.hypot(x1 - x0, y1 - y0); if (L >= 5) runs.push({ r, L, b }); } }
  runs.sort((p, q) => q.L - p.L); const o = [], used = new Uint8Array(on.length); let n = 0;
  for (const { r, b } of runs) { if (n > 260) break; const nx = b === 0 || b === 7 || b === 1 ? 0 : 1; for (const z of r) { if (used[z]) continue; const x = z % w; used[z] = 1; const q = nx ? z + 1 : z + w; if (q < used.length) used[q] = 1; let d = b; if (!(on[z] >> b & 1)) d = (b + 1) % 8; o.push(x, (z - x) / w, d); n++; } }
  return o;
}
onmessage = async e => {
  const m = e.data;
  if (m.mean) { mean = Float32Array.from(m.mean); return; }
  if (m.read) { postMessage({ done: m.job, ...readEdges(m.read, m.w) }); return; }
  if (m.part) {
    const all = await open(m.part.edges), tn = await open(m.part.tones); let o = 0;
    parts.set(m.k, { stills: m.part.stills.map((s, i) => still(s, all.subarray(o, o += ROWS * s.w), tn.subarray(i * 192, i * 192 + 192))), moves: m.part.moves.map(v => ({ ...v, a: byLength(v.p), b: shape(v.p), turn: turning(v.p) })) }); postMessage({ ready: m.k }); return;
  }
  if (m.mine) { parts.set(m.k, { stills: m.mine.map(s => (still(s, s.cells, s.tone))), moves: [] }); postMessage({ ready: m.k }); return; }
  if (m.id !== qid) { qid = m.id; if (m.line) q = { T: prepare(m.line), a: byLength(m.line), b: shape(m.timed), turn: turning(m.timed) }; else { const s = still({ w: m.w }, m.cells, m.tone); q = { build: s, k: spread(s.wide, m.w) }; } }
  const P = parts.get(m.k), hits = [], moved = new Map(), keep = r => { const old = hits.find(h => h.n === r.n); if (!old) hits.push(r); else if (r.s > old.s) Object.assign(old, r); };
  if (q.build) { P.stills.forEach((f, j) => keep({ n: f.n, j: f.j, f, t: f.t, s: likeness(q.build, f) })); hits.sort((a, b) => b.s - a.s); hits.length = Math.min(hits.length, 10); hits.forEach(h => { h.seg = shared(h.f, q.k, q.build.w); delete h.f; }); }
  else {
    P.stills.forEach((f, j) => { const r = look(f, q.T.T, .3); if (r) keep({ n: f.n, j: f.j, t: f.t, ...r }); });
    P.moves.forEach(v => { if (!alike(q.turn, v.turn)) return; const d = .75 * apart(q.a, v.a) + .25 * apart(q.b, v.b) + (v.own ? 0 : .1); if (d < .5 && (!moved.has(v.n) || moved.get(v.n).d > d)) moved.set(v.n, { n: v.n, j: v.j, t: v.t, len: v.d, d, p: v.p, move: true }); });
  }
  postMessage({ id: m.id, k: m.k, hits, moves: [...moved.values()] });
};

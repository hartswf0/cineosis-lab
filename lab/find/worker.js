"use strict";
importScripts('find.js', 'moves.js');
/* holds some parts of the archive; looks through one part each time it is asked */
const parts = new Map(); let q = null, qid = -1;
function byLength(p) { return shape(resample(p, N)); }
onmessage = async e => {
  const m = e.data;
  if (m.part) {
    const raw = Uint8Array.from(atob(m.part.edges), c => c.charCodeAt(0)), all = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    let o = 0; const stills = m.part.stills.map(s => { const c = all.subarray(o, o += ROWS * s.w); return { n: s.n, t: s.t, w: s.w, cells: c, wide: spread(c, s.w) }; });
    parts.set(m.k, { stills, moves: m.part.moves.map(v => ({ ...v, a: byLength(v.p), b: shape(v.p) })) }); postMessage({ ready: m.k }); return;
  }
  if (m.id !== qid) { qid = m.id; q = { T: prepare(m.line), a: byLength(m.line), b: shape(m.timed) }; }
  const P = parts.get(m.k), hits = [], moved = new Map();
  P.stills.forEach((f, j) => { const r = look(f, q.T.T, .3); if (r) { const old = hits.find(h => h.n === f.n); if (!old) hits.push({ n: f.n, j, t: f.t, ...r }); else if (r.s > old.s) Object.assign(old, { j, t: f.t }, r); } });
  P.moves.forEach((v, j) => { const d = .75 * apart(q.a, v.a) + .25 * apart(q.b, v.b) + (v.own ? 0 : .1); if (d < .5 && (!moved.has(v.n) || moved.get(v.n).d > d)) moved.set(v.n, { n: v.n, j, t: v.t, len: v.d, d, p: v.p, move: true }); });
  postMessage({ id: m.id, k: m.k, hits, moves: [...moved.values()] });
};

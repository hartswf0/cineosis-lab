"use strict";
importScripts('find.js', 'score.js', 'edges.js', 'lines.js');
/* a third of the archive as edges. Asked for a line, it gives back its best few pictures with every stitch counted */
let P = []; const seen = new Map();
onmessage = async ({ data: m }) => {
  if (m.load) { const all = new Uint8Array(await new Response((await fetch(m.load)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); let o = 0; P = m.stills.map(s => { const cells = all.subarray(o, o += ROWS * s.w); return { ...s, cells, wide: spread(cells, s.w) }; }); return postMessage({ id: m.id, n: P.length }); }
  if (m.cells) { const f = P.find(s => s.n === m.cells[0] && s.j === m.cells[1]); return postMessage({ id: m.id, f }); }
  if (m.settle) { let r = m.key && seen.get(m.key); if (!r) { r = readEdges(m.g, m.w, true); if (m.key) { seen.set(m.key, r); if (seen.size > 6) seen.delete(seen.keys().next().value); } } if (m.settle === 1) { const b = bestLines(r, 1)[0]; return postMessage({ id: m.id, best: b && b.p }); } const s = settle(r, m.settle, m.reach); return postMessage({ id: m.id, p: s.p, got: s.got }); }
  const pr = prepare(m.line), Z = boxOf(m.line) * ROWS, T = pr.T.filter(t => t.size >= Z * .55 && t.size <= Z * 1.5), out = [], not = new Set(m.not);
  if (!T.length) T.push(pr.T.reduce((a, b) => Math.abs(b.size - Z) < Math.abs(a.size - Z) ? b : a));
  for (const f of P) { if (not.has(f.n)) continue; const r = look(f, T, .05); if (!r) continue; const p = pr.u.p.map(q => [q[0] * r.k + r.x, q[1] * r.k + r.y]), h = stitches(f, p), real = h.reduce((a, b) => a + b) / STITCH; out.push({ n: f.n, j: f.j, real, h, p, rank: real + .22 * r.s + .12 * Math.min(1, r.k * ROWS / Z) }); }
  postMessage({ id: m.id, hits: out.sort((a, b) => b.rank - a.rank).slice(0, 9) });
};

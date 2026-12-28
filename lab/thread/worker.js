"use strict";
importScripts('find.js');
/* holds some of the stills as edges, and slides a drawn line over them */
const parts = new Map(); let T = null, id = -1;
const open = async b => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
onmessage = async ({ data: m }) => {
  if (m.part) { const all = await open(m.part.edges); let o = 0; parts.set(m.k, m.part.stills.map(s => { const cells = all.subarray(o, o += ROWS * s.w); return { n: s.n, j: s.j, t: s.t, w: s.w, cells, wide: spread(cells, s.w) }; })); postMessage({ ready: m.k }); return; }
  if (m.id !== id) { id = m.id; T = prepare(m.line).T; }
  const best = new Map(); for (const f of parts.get(m.k)) { const r = look(f, T, .3); if (r && (!best.has(f.n) || best.get(f.n).s < r.s)) best.set(f.n, { n: f.n, j: f.j, t: f.t, ...r }); }
  postMessage({ id: m.id, k: m.k, hits: [...best.values()] });
};

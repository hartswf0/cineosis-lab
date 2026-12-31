"use strict";
importScripts('find.js?16', 'score.js?14', 'edges.js', 'lines.js', 'whole.js');
/* a third of the archive as edges. Asked for a line, or for a whole picture, it gives back its best few */
let P = [], loaded = null; const seen = new Map(), open_ = async u => new Uint8Array(await new Response((await fetch(u)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const each = hits => { const b = new Map(); for (const h of hits) { const o = b.get(h.n); if (!o || h.rank > o.rank) b.set(h.n, h); } return [...b.values()].sort((a, b) => b.rank - a.rank); };
/* what a whole picture is made of is worked out the first time anyone asks */
let tone = null; const tones_ = () => tone ||= Promise.all([open_(loaded.tones), fetch('mean.json').then(r => r.json())]).then(([t, m]) => { Whole.set(m); let i = 0; for (const f of P) if (!f.mine) { f.tone = t.subarray(i * 192, i * 192 + 192); i++; } });
const whole = f => f.whole ||= Whole.read(f.cells, f.w, f.tone, f.wide);
onmessage = async ({ data: m }) => {
  if (m.load) { let all; try { all = await open_(m.load); } catch { return postMessage({ id: m.id, bad: true }); } if (!m.more) loaded = m; let o = 0; const L = m.stills.map(s => { const cells = all.subarray(o, o += ROWS * s.w); return { ...s, cells, wide: spread(cells, s.w) }; }); P = m.more ? P.concat(L) : L; (async () => { for (let i = 0; i < L.length; i += 24) { for (const f of L.slice(i, i + 24)) f.bits || bitsOf(f); await new Promise(r => setTimeout(r, 8)); } })(); /* ready before the first line */ return postMessage({ id: m.id, n: P.length }); }
  if (m.warm) { try { await tones_(); } catch { tone = null; return postMessage({ id: m.id }); } for (let i = 0; i < P.length; i += 12) { P.slice(i, i + 12).forEach(whole); await new Promise(r => setTimeout(r, 25)); } return postMessage({ id: m.id }); }
  /* your own pictures: read here, kept here */
  if (m.read) { const r = readEdges(m.read, m.w); return postMessage({ id: m.id, cells: r.cells, w: r.w, tone: r.tone }); }
  if (m.add) { P.push(...m.add.map(s => ({ ...s, mine: true, wide: spread(s.cells, s.w) }))); return postMessage({ id: m.id }); }
  if (m.drop !== undefined) { P = P.filter(f => f.n !== m.drop); return postMessage({ id: m.id }); }
  if (m.cells) { const f = P.find(s => s.n === m.cells[0] && s.j === m.cells[1]); if (f && m.tone) await tones_(); return postMessage({ id: m.id, f: f && { n: f.n, j: f.j, w: f.w, cells: f.cells, wide: f.wide, tone: f.tone } }); }
  if (m.settle) { let r = m.key && seen.get(m.key); if (!r) { r = readEdges(m.g, m.w, true); if (m.key) { seen.set(m.key, r); if (seen.size > 6) seen.delete(seen.keys().next().value); } } if (m.settle === 1) { /* rather a line with two ends than a ring */ const L_ = bestLines(r, 5), b = L_.find(l => Math.hypot(l.p[0][0] - l.p[63][0], l.p[0][1] - l.p[63][1]) > .3 * l.p.reduce((s, v, i) => i ? s + Math.hypot(v[0] - l.p[i - 1][0], v[1] - l.p[i - 1][1]) : 0, 0)) || L_[0]; return postMessage({ id: m.id, best: b && b.p }); } const s = settle(r, m.settle, m.reach); return postMessage({ id: m.id, p: s.p, got: s.got }); }
  const not = new Set(m.not), out = [];
  if (m.whole) { await tones_(); const q = Whole.read(m.whole.cells, m.whole.w, m.whole.tone, spread(m.whole.cells, m.whole.w)), k = spread(q.wide, q.w); for (const f of P) if (!not.has(f.n)) { const s = Whole.likeness(q, whole(f)); out.push({ n: f.n, j: f.j, rank: s, f }); } if (m.all) return postMessage({ id: m.id, hits: out.map(({ n, j, rank }) => ({ n, j, rank })) }); const L = each(out).slice(0, 9); L.forEach(h => { h.seg = Whole.shared(h.f, k, q.w); delete h.f; }); return postMessage({ id: m.id, hits: L }); }
  const pr = prepare(m.line), Z = boxOf(m.line) * ROWS, T = pr.T.filter(t => t.size >= Z * .55 && t.size <= Z * 1.5);
  if (!T.length) T.push(pr.T.reduce((a, b) => Math.abs(b.size - Z) < Math.abs(a.size - Z) ? b : a));
  const w = plain(m.line), at = w > 0 ? whereabouts(m.line, m.ar || 4 / 3, w) : null;
  for (const f of P) { if (m.part >= 0 && (f.n / 12 | 0) % 4 !== m.part || not.has(f.n) || (m.live || m.one) && f.j && !f.mine) continue; const r = look(f, T, .05, at); if (!r) continue; const p = pr.u.p.map(q => [q[0] * r.k + r.x, q[1] * r.k + r.y]), h = at ? honest(f, p, stitches(f, p), m.line, m.ar || 4 / 3, w) : stitches(f, p), real = h.reduce((a, b) => a + b) / STITCH; out.push({ n: f.n, j: f.j, real, h, p, rank: real + .22 * r.s + .12 * Math.min(1, r.k * ROWS / Z) }); }
  if (m.live) { const L = each(out.filter(h => h.real >= .5)); return postMessage({ id: m.id, ns: L.map(h => h.n), hits: L.slice(0, 6).map(({ n, p, rank }) => ({ n, p, rank })) }); }
  postMessage({ id: m.id, hits: m.all ? out.filter(h => h.real >= (m.low || .45)) : each(out).slice(0, 9) });
};

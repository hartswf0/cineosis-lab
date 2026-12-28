"use strict";
importScripts('find.js', 'edges.js', 'lines.js', 'track.js');
/* One pair of eyes, away from the table so that the table never stutters: watches a film picture by picture, or reads a photo. */
let W = null, key = null; const eds = new Map();
const cut16 = (p, n = 16) => Array.from({ length: n }, (_, i) => { const x = i / (n - 1) * (p.length - 1), a = Math.min(p.length - 2, Math.floor(x)), f = x - a; return [p[a][0] + (p[a + 1][0] - p[a][0]) * f, p[a][1] + (p[a + 1][1] - p[a][1]) * f]; });
const gap = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]) / a.length; return d; };
const say = (m, r) => postMessage({ id: m.id, r });
const does = {
  start(m) { key = m.key; W = new Watch(m.w); },
  see(m) { // one picture of the film; answers with the places it is holding on to
    if (m.key !== key || W.t.length && m.t <= W.t[W.t.length - 1] + .004) return say(m, null); const L = W.add(Float32Array.from(m.g), m.t), n = W.P.length - 1, C = n ? mul(W.cam[n], inv(W.cam[n - 1])) : [1, 0, 0, 0], o = new Float32Array(L.length * 23); let k = 0;
    for (const p of L) { const q = p.p[p.p.length - 1], b = p.p.length > 1 ? put(C, p.p[p.p.length - 2]) : q; p.v = (p.v || 0) * .7 + .3 * Math.hypot(q[0] - b[0], q[1] - b[1]) / TH; o[k++] = p.v; for (let i = 0; i < 11; i++) { const at = Math.max(0, p.p.length - 1 - i * 3), z = put(mul(W.cam[n], inv(W.cam[p.a + at])), p.p[at]); o[k++] = z[0] / TH; o[k++] = z[1] / TH; } } say(m, o);
  },
  best(m) { say(m, m.key === key ? W.best(m.most || 5) : []); },
  /* the finger went along here: which thing in the film did it mean? */
  meant(m) {
    if (m.key !== key || !W.P.length) return say(m, null); const T = W.t, q = m.p && resample(m.p, 16), back = q && q.slice().reverse(), n = T.length, seen = []; let best = null;
    const lo = Math.max(0, T.findIndex(t => t >= m.t0 - .05)), hi0 = T.findIndex(t => t > m.t1 + .05), hi = hi0 < 0 ? n - 1 : hi0 - 1; if (hi - lo < 6) return say(m, null); const add = [], P = m.p || [m.at];
    for (const f of [0, .3, .6, .9].map(u => Math.round(lo + (hi - lo) * u))) for (const s of m.p ? [P[0], P[P.length >> 1]] : P) for (const [i, j] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) { const x = s[0] * TH + i, y = s[1] * TH + j; if (x > 8 && y > 8 && x < W.w - 8 && y < TH - 8) { const k = W.from(x, y, f, lo, hi); if (k.p.length > 8) add.push(k); } }
    for (const k of W.all().concat(W.swift(), add)) { const a = Math.max(lo, k.a), b = Math.min(hi, k.a + k.p.length - 1); if (b - a < 8 || T[b] - T[a] < .5) continue;
      for (const [i, j] of [[a, b], [a, a + b >> 1], [a + b >> 1, b], [Math.round(a + (b - a) * .25), Math.round(a + (b - a) * .75)]]) { if (T[j] - T[i] < .45) continue; const p = W.path(k, i, j, i + j >> 1), s = spanOf(p); if (s < .05) continue; let d;
        if (q) { const r = resample(p, 16); d = Math.min(gap(q, r), gap(back, r) + .02); if (d > .13 * Math.max(.6, Math.min(1.4, spanOf(q) / .3))) continue; d -= .02 * Math.min(1, s / spanOf(q)); }
        else { d = Math.min(...p.map(z => Math.hypot(z[0] - m.at[0], z[1] - m.at[1]))); if (d > .06) continue; d -= .25 * Math.min(.5, s); if (i !== a || j !== b) d += .03; }
        if (!best || d < best.d) best = { d, k, i, j }; } }
    if (best && !best.k.fast && W.same(best.k, best.i, best.j) < .3) best = null; say(m, best && W.out(best.k, best.i, best.j));
  },
  /* every way this film moves, so that a kept line can look for itself in it */
  ways(m) { say(m, m.key === key ? W.best(24) : []); },
  read(m) { const r = readEdges(m.g, m.w, true); eds.delete(m.key); eds.set(m.key, r); if (eds.size > 4) eds.delete(eds.keys().next().value); const L = walk(r).filter(l => l.length > 11).sort((a, b) => b.length - a.length).slice(0, 170).map(l => resample(l.map(v => [v[0] / LH, v[1] / LH]), Math.max(4, l.length >> 2)).map(v => [+v[0].toFixed(3), +v[1].toFixed(3)])); say(m, { cells: r.cells, w: r.w, lines: bestLines(r, 6).map(l => l.p.map(v => [+v[0].toFixed(4), +v[1].toFixed(4)])), all: L }); },
  settle(m) { const ed = eds.get(m.key); if (!ed) return say(m, null); const r = settle(ed, m.p); say(m, r.got > .4 ? r.p : null); },
  snap(m) { const r = settle(readEdges(m.g, m.w, true), m.p, .06); say(m, { p: r.p.map(v => [+v[0].toFixed(4), +v[1].toFixed(4)]), got: r.got }); },
  find(m) { const f = { w: m.w, cells: m.cells, wide: spread(m.cells, m.w) }; say(m, look(f, prepare(m.p).T, .3)); },
  free(m) { if (m.key === key) { W = null; key = null; } }
};
onmessage = ({ data: m }) => { try { does[m.do](m); } catch (e) { postMessage({ id: m.id, bad: String(e) }); } };

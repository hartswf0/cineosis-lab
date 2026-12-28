"use strict";
/* one movement against another. `a` and `b` are shapes even along the path, `b2` even in time */
const spinBy = (p, r) => { const c = Math.cos(r), s = Math.sin(r); return p.map(v => [v[0] * c - v[1] * s, v[0] * s + v[1] * c]); };
const LEAN = [0, .2, -.2, .4, -.4, .6, -.6, .8, -.8];
function nearness(q, v) { let best = 9; for (const r of LEAN) { const d = .7 * apart(q.lean[r] || (q.lean[r] = spinBy(q.a, r)), v.a) + .3 * apart(q.lean['t' + r] || (q.lean['t' + r] = spinBy(q.b, r)), v.b) + .2 * Math.abs(r); if (d < best) best = d; } return best; }
if (typeof module !== 'undefined') module.exports = { nearness };

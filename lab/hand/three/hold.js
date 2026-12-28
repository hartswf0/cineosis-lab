"use strict";
/* DON'T LET GO. What this is: a body. The thing under your finger keeps changing; the movement never breaks.
   The film runs at the speed of your hand, and stops when it stops. */
ROOMS.hold = ({ raf, wait, cue, library, say, player, finger }) => {
const SECT = 6, slots = Array.from({ length: SECT + 1 }, () => ({ v: player(), s: null, ready: false }));
let doors = [], act = null, F = null, vel = [0, 0], trail = [], rec = null, mode = 'ghost', recent = [], off = 0, still = 0, born = 0, t0 = 0, tape = null, last = performance.now();
const K = () => Math.max(H, W / 1.33) * 1.18, ang = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
/* every place in every shot where something sets off in one clear direction */
function index(shots) {
  for (const s of shots) for (const i of [0, 3, 6, 9]) {
    const t = s.dur * i / (N - 1); if (s.dur - t < .75) continue;
    const a = on(s, t), b = on(s, t + .35), c = on(s, t + .7), d = [c[0] - a[0], c[1] - a[1]], n = len(...d); if (n < .09) continue; const m = Math.min(a[0], s.ar - a[0], c[0], s.ar - c[0]); if (m < .12 || Math.min(a[1], 1 - a[1], c[1], 1 - c[1]) < .1) continue;
    const e = [b[0] - a[0], b[1] - a[1]]; if (len(...e) < .025 || ang(d, e) > .6) continue;
    doors.push({ s, t, d: [d[0] / n, d[1] / n], n, c: Math.abs(a[0] / s.ar - .5) + Math.abs(a[1] - .5) });
  }
}
const heading = j => [Math.cos(j * 2 * Math.PI / SECT), Math.sin(j * 2 * Math.PI / SECT)];
/* keep one shot waiting for every way the hand could turn */
async function refill(sl, j) {
  sl.ready = false; sl.j = j; const h = heading(j), have = new Set([...recent, ...slots.map(q => q.s && q.s.film)]);
  let best = null, bc = 9; for (const d of doors) { const c = ang(h, d.d) * 1.1 + (d.s.body ? 0 : .45) + d.c * .8 + (have.has(d.s.film) ? 3 : 0) + (opened.has(d.s.pack) ? 0 : opened.size > 24 ? .5 : .15) + Math.random() * .45; if (c < bc) { bc = c; best = d; } }
  if (!best) return; sl.s = best.s; sl.d = best; const my = sl.tag = {}; const ok = await cue(sl.v, best.s, best.t); if (sl.tag !== my) return; if (ok) sl.ready = true; else { sl.s = null; await wait(300); refill(sl, j); }
}
function clampTo(s, f, a) { const k = K(); return [Math.min(0, Math.max(W - k * s.ar, f[0] - a[0] * k)), Math.min(0, Math.max(H - k, f[1] - a[1] * k))]; }
function drift(s, t) { const a = on(s, t), k = K(), o = clampTo(s, F, a); return len(o[0] + a[0] * k - F[0], o[1] + a[1] * k - F[1]); }
function swap(sl, now) {
  const old = act; act = sl; sl.ready = false; born = now; off = 0; sl.v.classList.add('on'); if (old) { old.v.classList.remove('on'); old.v.pause(); }
  place(); sl.v.play().catch(() => {}); say(sl.s); recent.push(sl.s.film); if (recent.length > 26) recent.shift();
  if (rec) rec.cuts.push({ t: now - t0, s: sl.s, at: sl.d.t });
  if (mode !== 'tape') { if (old) refill(old, sl.j); } else feed(old);
}
function cutTo(now, need) {
  const c = slots.filter(q => q !== act && q.ready).map(q => ({ q, a: ang(vel, q.d.d), o: drift(q.s, q.d.t) / W })).sort((x, y) => x.a + x.o * 4 - y.a - y.o * 4)[0];
  if (c && c.a < need) { swap(c.q, now); return true; } return false;
}
let at = 0;
function place() { const s = act.s, k = K(), a = on(s, act.v.currentTime), o = clampTo(s, F, a), v = act.v; v.style.height = k + 'px'; v.style.width = k * s.ar + 'px'; v.style.transform = `translate(${o[0]}px,${o[1]}px)`; at = [o[0] + a[0] * k, o[1] + a[1] * k]; }
/* playback of the recording: the same hand, the same cuts */
function feed(sl) { if (!sl || !tape || tape.next >= tape.cuts.length) return; const c = tape.cuts[tape.next++]; sl.s = c.s; sl.d = { t: c.at, d: [1, 0] }; sl.cut = c; sl.ready = false; const my = sl.tag = {}; cue(sl.v, c.s, c.at).then(ok => { if (sl.tag === my) sl.ready = ok; }); }
async function replay() {
  if (!rec || rec.hand.length < 20 || rec.cuts.length < 2) { rec = null; ghost(); return; }
  tape = { hand: rec.hand, cuts: rec.cuts, next: 0, i: 0 }; rec = null; const me = tape; mode = 'gap'; slots.forEach(q => { q.v.classList.remove('on'); q.v.pause(); q.ready = false; q.tag = {}; }); act = null; say(null); trail = [];
  slots.forEach(feed); await wait(700); if (tape !== me) return; mode = 'tape'; t0 = performance.now();
}
function ghost() { mode = 'ghost'; tape = null; t0 = performance.now(); trail = []; if (act) { act.v.classList.remove('on'); act.v.pause(); act = null; } slots.forEach((q, i) => { if (!q.ready || q.cut) { q.cut = null; if (i < SECT) refill(q, i); } }); }
function step(now) {
  raf(step); const dt = Math.min(.05, (now - last) / 1000); last = now; pen.clearRect(0, 0, W, H);
  if (mode === 'ghost') { const t = (now - t0) / 1000; F = [W * (.5 + .30 * Math.sin(t * .9)), H * (.47 + .2 * Math.sin(t * 1.37 + .6))]; }
  if (mode === 'tape') {
    const t = now - t0, h = tape.hand; while (tape.i < h.length - 2 && h[tape.i + 1][0] < t) tape.i++;
    const a = h[tape.i], b = h[tape.i + 1], f = Math.min(1, Math.max(0, (t - a[0]) / Math.max(1, b[0] - a[0]))); F = [(a[1] + (b[1] - a[1]) * f) * W, (a[2] + (b[2] - a[2]) * f) * H];
    if (t > h[h.length - 1][0] + 500) { const c = tape; rec = c; mode = 'gap'; if (act) { act.v.pause(); act.v.classList.remove('on'); } act = null; const line = h.map(p => [p[1] * W, p[2] * H]); showLine = line; say(null); wait(2600).then(() => { if (mode === 'gap' && tape === c) { showLine = null; tape = null; replay(); } }); }
  }
  if (showLine) { stroke(showLine, 3, .95); return; }
  if (!F || mode === 'gap') return;
  trail.push([F[0], F[1], now]); while (trail.length > 2 && now - trail[0][2] > 1500) trail.shift();
  const p = trail.find(q => now - q[2] < 130) || trail[0], z = Math.max(.016, (now - p[2]) / 1000); vel = [(F[0] - p[0]) / z, (F[1] - p[1]) / z]; const sp = len(...vel);
  if (mode === 'hold' && rec) rec.hand.push([now - t0, F[0] / W, F[1] / H]);
  still = sp < 26 ? still + dt : 0;
  if (mode === 'tape') { const c = slots.filter(q => q !== act && q.ready && q.cut && !q.cut.done && now - t0 >= q.cut.t).sort((a, b) => b.cut.t - a.cut.t)[0]; if (c) { slots.forEach(q => { if (q !== c && q.cut && q.cut.t < c.cut.t && q !== act && !q.gone) { q.ready = false; } }); swap(c, now); } }
  else if (!act) { if (sp > 40) cutTo(now, 1.2); }
  else if (still < .14) {
    const age = (now - born) / 1000, g = going(act.s, act.v.currentTime), w = ang(vel, g), rest = act.s.dur - act.v.currentTime; off = w > .95 ? off + dt : 0;
    const d = drift(act.s, act.v.currentTime); if ((age > .38 || (age > .15 && d > W * .2)) && sp > 40 && (off > .13 || rest < .12 || d > W * .12 || age > 2.1)) cutTo(now, rest < .12 ? 1.5 : .95);
  }
  if (act) {
    const v = act.v, g = len(...going(act.s, v.currentTime)) * K(); if (still > .14) { if (!v.paused) v.pause(); } else { if (v.paused && !v.ended) v.play().catch(() => {}); const r = Math.min(2, Math.max(.5, sp / Math.max(60, g))); if (Math.abs(r - v.playbackRate) > .12) v.playbackRate = r; }
    place();
  }
  stroke(trail, 4, mode === 'ghost' ? .6 : 1); dot(F[0], F[1], mode === 'ghost' ? 8 : 11, mode === 'ghost' ? .8 : 1);
}
let showLine = null;
finger(p => { const fromTape = mode !== 'ghost'; showLine = null; tape = null; mode = 'hold'; F = [p.x, p.y]; trail = []; t0 = performance.now(); rec = { hand: [], cuts: [] }; if (fromTape) { if (act) { act.v.classList.remove('on'); act.v.pause(); act = null; } slots.forEach((q, i) => { q.cut = null; q.s = null; if (i < SECT) refill(q, i); }); } else if (act) rec.cuts.push({ t: 0, s: act.s, at: act.v.currentTime }); },
  p => { F = [p.x, p.y]; }, () => { if (mode === 'hold') replay(); });
library.then(async j => { index(j); const near = new Set(); for (let k = 0; k < SECT; k++) refill(slots[k], k); ghost(); raf(step); // then quietly open more of the archive
  for (const n of [...new Set(doors.filter(d => d.s.body).map(d => d.s.pack))].sort(() => Math.random() - .5).slice(0, 22)) { await pack(n); await wait(250); } });
if (location.hash.endsWith('-test')) window.__t = { get mode() { return mode; }, get cuts() { return rec && rec.cuts.length; }, get s() { return act && act.s.title; }, get miss() { return act && F ? Math.round(len(at[0] - F[0], at[1] - F[1])) : null; }, get turn() { return act ? +ang(vel, going(act.s, act.v.currentTime)).toFixed(2) : null; }, doors };
};

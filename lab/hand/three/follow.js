"use strict";
/* FOLLOW. What this is: a master. A light moves in the dark and your hand goes with it. Only afterwards do you see whose movement you made. */
ROOMS.follow = ({ raf, wait, cue, library, say, player, finger }) => {
const ORDER = [223, 110, 209, 61, 119, 54, 241, 198], LAST = 411, vs = [player(), player()];
let by, F = null, down = false, light = null, mode = 'start', trace = [], all = [], shown = null, run = 0, step = 0, pulse = 0, lost = false, ghostLine = null;
/* put a shot so its line begins where the hand already is */
function fit(s, from) {
  const cover = Math.max(H, W / s.ar), sp = span(s.path), k = Math.min(cover * 2, Math.max(cover, H * .34 / sp)), a = s.path[0]; let best = null;
  for (const m of [1, .85, .7]) { const q = Math.max(cover, k * m), lx = Math.min(0, Math.max(W - q * s.ar, from[0] - a[0] * q)), ly = Math.min(0, Math.max(H - q, from[1] - a[1] * q)); let x = lx, y = ly;
    const xs = s.path.map(p => p[0] * q + x), ys = s.path.map(p => p[1] * q + y), e = 34, push = (lo, hi, L) => lo < e ? e - lo : hi > L - e ? L - e - hi : 0;
    x = Math.min(0, Math.max(W - q * s.ar, x + push(Math.min(...xs), Math.max(...xs), W))); y = Math.min(0, Math.max(H - q, y + push(Math.min(...ys), Math.max(...ys), H)));
    const line = s.path.map(p => [p[0] * q + x, p[1] * q + y]), c = len(line[0][0] - from[0], line[0][1] - from[1]) + (line.every(p => p[0] > 20 && p[0] < W - 20 && p[1] > 20 && p[1] < H - 20) ? 0 : 300); if (!best || c < best.c) best = { k: q, x, y, line, c }; }
  return best;
}
const mix = (l, u) => { const k = Math.min(1, Math.max(0, u)) * (N - 1), i = Math.min(N - 2, Math.floor(k)), f = k - i; return [l[i][0] + (l[i + 1][0] - l[i][0]) * f, l[i][1] + (l[i + 1][1] - l[i][1]) * f]; };
const frameTick = () => new Promise(r => raf(r));
/* move the light; it waits for a hand that falls behind (unless told not to care) */
async function lead(at, ms, me, care = true) {
  let u = 0, t = performance.now();
  while (u < 1 && me === run) { await frameTick(); const n = performance.now(), d = Math.min(50, n - t); t = n; const gap = down ? len(F[0] - light[0], F[1] - light[1]) : 999; lost = care && gap > 74; if (!lost) u = Math.min(1, u + d / ms * (care ? Math.min(1, 1.25 - gap / 120) : 1)); light = at(u); }
  lost = false;
}
async function reveal(v, s, f, me, mine) {
  v.style.height = f.k + 'px'; v.style.width = f.k * s.ar + 'px'; v.style.transform = `translate(${f.x}px,${f.y}px)`;
  shown = { v, s, f, mine }; vs.forEach(q => q.classList.toggle('on', q === v)); say(s); await v.play().catch(() => {});
  const t = performance.now(); while (me === run && !v.ended && performance.now() - t < s.dur * 1000 + 900) await wait(30);
}
const dark = () => { vs.forEach(v => { v.classList.remove('on'); v.pause(); }); shown = null; say(null); };
async function go() {
  const me = ++run; all = []; step = 0; dark(); end.classList.remove('on'); mode = 'wait'; light = [W / 2, H * .44]; ghostLine = null; pulse = performance.now();
  const seq = ORDER.map(i => by.get(i)).filter(Boolean); let ready = cue(vs[0], seq[0]);
  while (me === run && !(down && len(F[0] - light[0], F[1] - light[1]) < 90)) await frameTick(); // it waits, breathing, for a finger
  for (let i = 0; i < seq.length && me === run; i++) {
    step = i; const s = seq[i], v = vs[i % 2], f = fit(s, light), from = light.slice(), g = len(f.line[0][0] - from[0], f.line[0][1] - from[1]);
    if (!await ready) { if (seq[i + 1]) ready = cue(vs[(i + 1) % 2], seq[i + 1]); continue; }
    dark(); mode = 'lead'; await wait(i ? 380 : 120); if (me !== run) return;
    if (g > 12) { const e = u => u * u * (3 - 2 * u); await lead(u => [from[0] + (f.line[0][0] - from[0]) * e(u), from[1] + (f.line[0][1] - from[1]) * e(u)], 350 + g * 3, me); await wait(160); }
    trace = []; mode = 'trace'; await lead(u => mix(f.line, u), Math.max(1700, s.dur * 1000 * 1.15), me); if (me !== run) return;
    await wait(200); const mine = trace; trace = []; all.push({ s, f, mine }); mode = 'see';
    await reveal(v, s, f, me, mine); if (me !== run) return;
    ready = seq[i + 1] ? cue(vs[(i + 1) % 2], seq[i + 1]) : cue(vs[(i + 1) % 2], by.get(LAST));
    await wait(250);
  }
  // the last one does not wait for anybody
  const s = by.get(LAST), v = vs[seq.length % 2]; if (s && await ready && me === run) { const f = fit(s, light), from = light.slice(); dark(); mode = 'lead'; await wait(500); await lead(u => [from[0] + (f.line[0][0] - from[0]) * u, from[1] + (f.line[0][1] - from[1]) * u], 500, me); await wait(500); trace = []; mode = 'trace'; await lead(u => mix(f.line, u), 700, me, false); const mine = trace; all.push({ s, f, mine }); mode = 'see'; await reveal(v, s, f, me, mine); await wait(300); }
  if (me !== run) return; dark(); mode = 'mine'; light = null; const t = performance.now(); // everything your hand was made to do, as one drawing
  while (me === run && performance.now() - t < all.length * 420 + 2600) { ghostLine = (performance.now() - t) / 420; await frameTick(); }
  if (me === run) { mode = 'end'; ghostLine = null; credits(all.map(a => a.s), [['Again', go]]); }
}
function paint(now) {
  raf(paint); pen.clearRect(0, 0, W, H);
  if (mode === 'mine' && ghostLine !== null) { all.forEach((a, i) => { const u = Math.min(1, Math.max(0, ghostLine - i)); if (u > 0 && a.mine.length > 1) stroke(a.mine.slice(0, Math.max(2, Math.ceil(a.mine.length * u))), 4, .92); }); return; }
  if (shown && mode === 'see') { const u = Math.min(1, shown.v.currentTime / shown.s.dur), h = mix(shown.f.line, u); if (shown.mine.length > 1) stroke(shown.mine, 4, .95); dot(...h, 10); light = h; return; }
  if (!light) return;
  const b = mode === 'wait' || lost ? 1 + .35 * Math.sin((now - pulse) / 260) : 1, r = 13 * b;
  if (mode === 'wait' || lost) { const z = ((now - pulse) / 1500) % 1; pen.beginPath(); pen.arc(light[0], light[1], 90 - 74 * z, 0, 7); pen.strokeStyle = LINE; pen.globalAlpha = .75 * z; pen.lineWidth = 2; pen.stroke(); pen.globalAlpha = 1; }
  const g = pen.createRadialGradient(light[0], light[1], 2, light[0], light[1], 70); g.addColorStop(0, 'rgba(255,210,60,.38)'); g.addColorStop(1, 'rgba(255,210,60,0)'); pen.fillStyle = g; pen.fillRect(light[0] - 70, light[1] - 70, 140, 140); dot(light[0], light[1], r);
}
const put = p => { F = [p.x, p.y]; if (mode === 'trace') trace.push([p.x, p.y]); };
finger(p => { down = true; put(p); }, put, () => { down = false; });
library.then(j => { by = new Map(j.map(s => [s.id, s])); raf(paint); go(); [...ORDER, LAST].forEach(i => by.get(i) && pack(by.get(i).pack)); });
if (location.hash.endsWith('-test')) window.__t = { get mode() { return mode; }, get light() { return light; }, get step() { return step; }, get lost() { return lost; } };
};

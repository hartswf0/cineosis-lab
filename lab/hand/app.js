"use strict";
{
const $ = q => document.querySelector(q), stage = $('#stage'), ink = $('#ink'), pen = ink.getContext('2d'), who = $('#who'), reel = $('#reel'), end = $('#end');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, LINE = '#ffd23c';
let shots = [], W = 0, H = 0, mode = 'wait', raw = [], cur = null, run = 0, film = [];
const threads = [];
const vids = [0, 1].map(() => { const v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; stage.insertBefore(v, ink); return v; });
let face = 0;

function size() { W = stage.clientWidth; H = stage.clientHeight; const d = Math.min(devicePixelRatio || 1, 2); ink.width = W * d; ink.height = H * d; pen.setTransform(d, 0, 0, d, 0, 0); if (cur && cur.pts) place(cur, vids[face]); }
const packs = new Map();
function pack(n) { // a pack holds shots that move alike, so one gesture's answers tend to come together
  if (!packs.has(n)) packs.set(n, fetch('p/' + String(n).padStart(2, '0') + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(o => { for (const k in o) o[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(o[k]), c => c.charCodeAt(0))], { type: 'video/mp4' })); return o; }).catch(() => { packs.delete(n); return {}; }));
  return packs.get(n);
}
const get = s => pack(s.pack).then(o => o[s.id] || null);
function place(c, v) { c.f = frame(c.s, c.pts, W, H); v.style.height = c.f.k + 'px'; v.style.width = c.f.k * c.s.ar + 'px'; v.style.transform = `translate(${c.f.x}px,${c.f.y}px)`; }

/* put a shot on screen; resolves when it is really moving */
async function show(s, pts, me) {
  const u = await get(s); if (me !== run || !u) return false;
  const v = vids[1 - face], c = { s, pts, t0: performance.now() };
  if (v.dataset.id !== String(s.id)) { v.src = u; v.dataset.id = s.id; }
  v.loop = false; place(c, v);
  try { v.currentTime = 0; } catch (e) {}
  try { await v.play(); } catch (e) { if (me !== run) return false; }
  if (me !== run) { v.pause(); return false; }
  c.v = v; cur = c; vids[face].classList.remove('on'); vids[face].pause(); v.classList.add('on'); face = 1 - face; c.t0 = performance.now();
  who.textContent = s.title + (s.year ? ', ' + s.year : ''); who.classList.add('on');
  return true;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function over(c, me) { const t = performance.now(); while (me === run && !c.v.ended && performance.now() - t < c.s.dur * 1000 + 900) await wait(40); }
function dark() { vids.forEach(v => { v.classList.remove('on'); v.pause(); }); who.classList.remove('on'); cur = null; }

/* before anyone touches it: one line, and different things going along it */
async function invite() {
  const me = ++run; mode = 'invite';
  const seeds = shots.filter(s => s.first);
  for (let k = 0; me === run; k++) {
    const seed = seeds[k % seeds.length], side = Math.min(W * .62, H * .42), z = side / span(seed.path), xs = seed.path.map(p => p[0]), ys = seed.path.map(p => p[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2, pts = seed.path.map(p => [W / 2 + (p[0] - mx) * z, H * .47 + (p[1] - my) * z]);
    for (const id of seed.first) {
      const s = shots.find(q => q.id === id); if (!s) continue;
      if (await show(s, pts, me)) await over(cur, me); else await wait(200);
      if (me !== run) return;
    }
    await wait(250);
  }
}
/* the archive makes the movement back */
async function reply(g) {
  const me = ++run; mode = 'reply';
  let used = new Set(film.map(f => f.s.id)), a = answer(shots, g, W, H, used, 3);
  if (a.length < 2) { const seen = new Set(a.map(q => q.s.id)); a = a.concat(answer(shots, g, W, H, new Set(), 3).filter(q => !seen.has(q.s.id))).slice(0, 3); }
  const by = new Set(); a = a.filter(q => !by.has(q.s.film) && by.add(q.s.film));
  if (!a.length) { threads.push({ t: performance.now(), p: g.pts.map((p, i) => ({ x: p[0], y: p[1], v: 30 * Math.sin(i * 1.7) + 40, rest: H - 84 - threads.length % 6 * 5 - 9 * Math.abs(Math.sin(i * 2.3 + threads.length)) })) }); if (threads.length > 6) threads.shift(); mode = 'none'; return; }
  a.forEach(q => get(q.s));
  for (let round = 0; me === run; round++) for (const q of a) {
    if (!await show(q.s, g.pts, me)) { if (me !== run) return; await wait(60); continue; }
    if (!round) { film.push({ s: q.s, g: { pts: g.pts.map(p => [p[0] / W, p[1] / H]) } }); keep(); }
    await over(cur, me); if (me !== run) return;
  }
}
/* the film they have made */
async function play() {
  const me = ++run; mode = 'film'; end.classList.remove('on'); dark(); reel.classList.remove('on');
  film.slice(0, 2).forEach(f => get(f.s)); await wait(500);
  for (let i = 0; i < film.length; i++) {
    if (film[i + 1]) get(film[i + 1].s);
    if (await show(film[i].s, film[i].g.pts.map(p => [p[0] * W, p[1] * H]), me)) await over(cur, me);
    if (me !== run) return;
  }
  dark(); mode = 'end'; credits();
}
function credits() {
  end.replaceChildren(); const p = t => { const e = document.createElement('p'); e.textContent = t; end.append(e); return e; };
  const seen = new Set();
  for (const { s } of film) { if (seen.has(s.film)) continue; seen.add(s.film); const e = p(''); const a = document.createElement(/^https?:/.test(s.src || '') ? 'a' : 'span'); a.textContent = s.title; if (a.href !== undefined) { a.href = s.src; a.target = '_blank'; a.rel = 'noopener'; } e.append(a, [s.year, s.by && s.by !== 'Unknown' ? s.by : ''].filter(Boolean).map(x => ', ' + x).join('')); }
  const b = (t, f, q) => { const e = document.createElement('button'); e.textContent = t; if (q) e.className = 'q'; e.onclick = f; end.append(e); };
  b('Watch again', play); b('Keep going', () => { end.classList.remove('on'); mode = 'rest'; if (film.length) reel.classList.add('on'); }); b('Begin another', () => { film = []; keep(); end.classList.remove('on'); invite(); }, 1);
  end.scrollTop = 0; end.classList.add('on');
}
function keep() {
  try { localStorage.setItem('same-hand', JSON.stringify(film.map(f => [f.s.id, f.g.pts.map(p => p.map(v => +v.toFixed(3)))]))); } catch (e) {}
  reel.classList.toggle('on', film.length > 2 && mode !== 'film');
  const c = reel.firstElementChild, x = c.getContext('2d'); x.clearRect(0, 0, 128, 96); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, 128, 96); x.lineWidth = 3; x.strokeStyle = '#f4efe4'; x.strokeRect(2, 2, 124, 92); x.lineCap = x.lineJoin = 'round';
  film.slice(-9).forEach((f, i, a) => { x.strokeStyle = LINE; x.globalAlpha = .25 + .75 * (i + 1) / a.length; x.beginPath(); f.g.pts.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](12 + p[0] * 104, 9 + p[1] * 78)); x.stroke(); }); x.globalAlpha = 1;
}

/* the hand */
let held = null;
const at = e => { const b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: e.timeStamp }; };
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('#reel') || held !== null || !shots.length) return; e.preventDefault();
  held = e.pointerId; try { stage.setPointerCapture(held); } catch (_) {}
  run++; dark(); mode = 'draw'; raw = [at(e)];
});
stage.addEventListener('pointermove', e => { if (e.pointerId !== held) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) raw.push(at(q)); });
const up = e => {
  if (e.pointerId !== held) return; held = null; raw.push(at(e));
  if (raw.length < 4 || span(raw.map(p => [p.x, p.y])) < Math.min(W, H) * .09) { raw = []; mode = 'rest'; if (!film.length) invite(); return; }
  reply(even(raw));
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
reel.addEventListener('click', play); addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === document.body && film.length) play(); });
addEventListener('resize', size);
document.addEventListener('visibilitychange', () => { if (document.hidden) vids.forEach(v => v.pause()); else if (cur && cur.v) cur.v.play().catch(() => {}); });

/* the line */
function curve(p, n) { pen.beginPath(); pen.moveTo(p[0][0], p[0][1]); for (let i = 1; i < n; i++) { const a = p[i - 1], b = p[i]; pen.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } if (n) pen.lineTo(p[n - 1][0], p[n - 1][1]); }
function stroke(w, a, c = LINE) { pen.lineCap = pen.lineJoin = 'round'; pen.globalAlpha = a * .55; pen.strokeStyle = '#000'; pen.lineWidth = w + 3; pen.stroke(); pen.globalAlpha = a; pen.strokeStyle = c; pen.lineWidth = w; pen.stroke(); pen.globalAlpha = 1; }
function dot(x, y, r) { pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fillStyle = '#000'; pen.globalAlpha = .5; pen.fill(); pen.beginPath(); pen.arc(x, y, r - 2, 0, 7); pen.globalAlpha = 1; pen.fillStyle = LINE; pen.fill(); }
function paint(now) {
  requestAnimationFrame(paint); pen.clearRect(0, 0, W, H);
  if (mode === 'draw' && raw.length) { const p = raw.map(q => [q.x, q.y]); curve(p, p.length); stroke(5, 1); dot(...p[p.length - 1], 11); return; }
  if (threads.length && !cur && mode !== 'film' && mode !== 'end') threads.forEach(f => { // no answer: the line falls and stays where it fell
    const t = (now - f.t) / 1000; f.p.forEach(q => { const y = q.y + q.v * t + 900 * t * t; q.at = Math.min(q.rest, y); });
    pen.beginPath(); f.p.forEach((q, i) => pen[i ? 'lineTo' : 'moveTo'](q.x, q.at)); pen.lineCap = pen.lineJoin = 'round'; pen.strokeStyle = LINE; pen.lineWidth = 3; pen.globalAlpha = f.p.every(q => q.at >= q.rest) ? .55 : .9; pen.stroke(); pen.globalAlpha = 1; });
  if (mode === 'none' || mode === 'rest') return;
  if (!cur) { if (mode === 'reply' && raw.length) { const p = raw.map(q => [q.x, q.y]); curve(p, p.length); stroke(5, 1); } return; }
  // your line eases into the line the thing really took; the dot is on the thing
  const age = (now - cur.t0) / 1000, m = calm ? 1 : Math.min(1, age / .45), e = m * m * (3 - 2 * m), t = Math.min(1, cur.v.currentTime / cur.s.dur), k = t * (N - 1), i = Math.min(N - 2, Math.floor(k)), f = k - i, L = cur.f.line;
  const p = cur.pts.map((q, j) => [q[0] + (L[j][0] - q[0]) * e, q[1] + (L[j][1] - q[1]) * e]);
  curve(p, N); stroke(2, .5);
  const h = [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f]; curve([...p.slice(0, i + 1), h], i + 2); stroke(5, 1); dot(...h, 10);
}
size(); requestAnimationFrame(paint);
fetch('shots.json').then(r => r.json()).then(j => {
  shots = j; try { const by = new Map(shots.map(s => [s.id, s])); film = (JSON.parse(localStorage.getItem('same-hand')) || []).filter(f => by.has(f[0])).map(f => ({ s: by.get(f[0]), g: { pts: f[1] } })); } catch (e) { film = []; }
  keep(); invite();
}).catch(() => { who.textContent = 'The film did not load. Please open this again.'; who.classList.add('on'); });
if (location.hash === '#test') window.__t = { get film() { return film; }, get cur() { return cur; }, get mode() { return mode; } };
}

"use strict";
{
const LINE = '#ffd23c', PARTS = 18, FLOOR = .56, $ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
const pad = $('#pad'), wall = $('#wall'), note = $('#note'), view = $('#view'), film = $('#film'), over = $('#over'), cap = $('#cap');
const get = async (u, tries = 3) => { for (;;) try { const r = await fetch(u); if (!r.ok) throw 0; return await r.json(); } catch (e) { if (!--tries) throw e; await wait(600); } };
let shots = [], imgs = [], ask = null, asked = 0, found = [], moved = [], waiting = new Set(), open = null, touched = false;

/* ---- the archive arrives in parts; each part is searched as soon as it is here ---- */
const crew = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) }, () => { const w = { w: new Worker('worker.js'), have: [], todo: [], busy: false }; w.w.onmessage = e => heard(w, e.data); return w; });
function next(w) { if (w.busy || !ask || !w.todo.length) return; w.busy = true; w.w.postMessage({ id: asked, k: w.todo.shift(), line: ask.line, timed: ask.timed }); }
function heard(w, m) {
  if ('ready' in m) { w.have.push(m.ready); if (ask) { w.todo.push(m.ready); waiting.add(m.ready); next(w); } return; }
  w.busy = false;
  if (m.id === asked) { waiting.delete(m.k); found.push(...m.hits.map(h => ({ ...h, k0: m.k }))); moved.push(...m.moves.map(h => ({ ...h, k0: m.k }))); show(); }
  next(w);
}
let here = 0;
async function load() {
  shots = await get('shots.json'); let k = 0; const one = async () => { while (k < PARTS) { const n = k++, p = await get('a/' + String(n).padStart(2, '0') + '.json'); imgs[n] = { s: p.stills.map(x => x.img), m: p.moves.map(x => x.img) }; p.stills.forEach(x => delete x.img); p.moves.forEach(x => delete x.img); here++; crew[n % crew.length].w.postMessage({ k: n, part: p }); } };
  await Promise.all([one(), one(), one()]);
}

/* ---- the question ---- */
function seek(raw) { // raw: [{x,y,t}]
  const e = even(raw); let l = resample(raw.map(p => [p.x, p.y]), 72);
  const loop = Math.hypot(l[0][0] - l[71][0], l[0][1] - l[71][1]) < .12 * span(l); for (let k = 0; k < 2; k++) l = l.map((v, i) => { const a = l[i - 1] || (loop ? l[70] : v), b = l[i + 1] || (loop ? l[1] : v); return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; });
  ask = { line: l, timed: e.pts, unit: unit(l).p }; asked++; found = []; moved = []; waiting = new Set(); wall.scrollTop = 0; shownKeys = ''; settled = false;
  document.body.classList.add('asked'); note.textContent = 'Looking'; crew.forEach(w => { w.todo = w.have.slice(); w.todo.forEach(k => waiting.add(k)); next(w); }); requestAnimationFrame(sizePad);
}

/* ---- what was found ---- */
let shownKeys = '', settled = false, timer = 0; const tiles = new Map();
wall.addEventListener('scroll', () => { if (wall.scrollTop > 40) settled = true; }, { passive: true });
function once(list) { const seen = new Set(); return list.filter(h => { const f = shots[h.n].film; return !seen.has(f) && seen.add(f); }); }
function show() { if (!timer) timer = setTimeout(() => { timer = 0; draw(); }, waiting.size ? 220 : 0); }
function draw() {
  found.sort((a, b) => b.s - a.s); moved.sort((a, b) => a.d - b.d);
  const top = found.length ? found[0].s : 0, still = once(found.filter(h => h.s >= Math.max(FLOOR, top - .36))), films = new Set(still.slice(0, 30).map(h => shots[h.n].film)), mv = once(moved).filter(h => !films.has(shots[h.n].film)).slice(0, 18);
  let list = []; for (let i = 0, j = 0; list.length < 42 && (i < Math.min(30, still.length) || j < mv.length);) { if (i < still.length && i < 30) list.push(still[i++]); if (i < still.length && i < 30) list.push(still[i++]); if (j < mv.length) list.push(mv[j++]); }
  const done = !waiting.size && here === PARTS, weak = list.length < 2;
  if (weak && done) { const had = new Set(list); list = list.concat(once(found).filter(h => !had.has(h)).slice(0, 6)); }
  if (weak && !done) return;
  note.textContent = weak ? 'Nothing here holds this line. These come closest.' : 'In ' + list.length + (list.length === 42 ? ' films and more' : ' films') + (done ? '' : ', still looking');
  wall.classList.toggle('weak', weak);
  const key = h => asked + (h.move ? 'm' : 's') + h.n; const keys = list.map(key).join();
  if (keys === shownKeys) return; shownKeys = keys;
  if (settled) { const have = new Set([...wall.children].map(e => e.dataset.k)); list.filter(h => !have.has(key(h))).forEach(h => wall.append(tile(h, key(h)))); return; }
  wall.replaceChildren(...list.map(h => { const k = key(h), e = tiles.get(k); if (e && e.t === h.t) return e.el; const el = tile(h, k); tiles.set(k, { el, t: h.t }); return el; }));
  for (const k of tiles.keys()) if (!k.startsWith(String(asked))) tiles.delete(k);
}
const NS = 'http://www.w3.org/2000/svg';
const lineOf = h => h.move ? h.p : h.line || (h.line = ask.unit.map(q => [q[0] * h.k + h.x + 1 / 120, q[1] * h.k + h.y + 1 / 120]));
function tile(h, k) {
  const s = shots[h.n], b = document.createElement('button'), im = new Image(), g = document.createElementNS(NS, 'svg'), pts = lineOf(h).map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3));
  b.dataset.k = k; b.style.aspectRatio = s.ar; b.setAttribute('aria-label', s.title); im.alt = ''; im.src = 'data:image/webp;base64,' + imgs[h.k0][h.move ? 'm' : 's'][h.j]; g.setAttribute('viewBox', `0 0 ${s.ar} 1`);
  for (const c of ['under', 'lit']) { const l = document.createElementNS(NS, 'polyline'); l.setAttribute('points', pts.join(' ')); l.setAttribute('class', c); l.setAttribute('pathLength', 1); g.append(l); }
  if (h.move) { b.className = 'move'; const c = document.createElementNS(NS, 'circle'), a = document.createElementNS(NS, 'animateMotion'); c.setAttribute('r', .035); a.setAttribute('path', 'M' + pts.join('L')); a.setAttribute('dur', Math.max(1.6, h.len) + 's'); a.setAttribute('repeatCount', 'indefinite'); c.append(a); g.append(c); }
  b.append(im, g); b.onclick = () => enter(h); return b;
}

/* ---- one film, whole, with the line where it was found. Trace anything in it to go looking for that. ---- */
const packs = new Map();
const clip = n => { const p = shots[n].pack; if (!packs.has(p)) packs.set(p, get('v/' + String(p).padStart(3, '0') + '.json').then(o => { for (const k in o) o[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(o[k]), c => c.charCodeAt(0))], { type: 'video/mp4' })); return o; }).catch(() => { packs.delete(p); return {}; })); return packs.get(p).then(o => o[n]); };
let box = { x: 0, y: 0, w: 0, h: 0 }, trace = null;
function fit() { if (!open) return; const s = shots[open.n], W = innerWidth, H = innerHeight - 120, h = Math.min(H, W / s.ar), w = h * s.ar; box = { x: (W - w) / 2, y: 56 + Math.max(0, (H - h) / 2) * .8, w, h }; for (const e of [film, $('#held')]) Object.assign(e.style, { left: box.x + 'px', top: box.y + 'px', width: w + 'px', height: h + 'px' }); cap.style.top = box.y + h + 12 + 'px'; const d = Math.min(devicePixelRatio || 1, 2); over.width = W * d; over.height = innerHeight * d; over.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
async function enter(h) {
  const me = open = { ...h, line: lineOf(h).map(p => [...p]), since: performance.now(), hold: true }, s = shots[h.n]; view.classList.add('on'); film.classList.remove('on'); film.removeAttribute('src'); $('#held').src = 'data:image/webp;base64,' + imgs[h.k0][h.move ? 'm' : 's'][h.j]; fit();
  cap.replaceChildren(); const a = document.createElement(/^https?:/.test(s.src || '') ? 'a' : 'span'); a.textContent = s.title + (s.year ? ', ' + s.year : ''); if (a.tagName === 'A') { a.href = s.src; a.target = '_blank'; a.rel = 'noopener'; } const tip = document.createElement('span'); tip.className = 't'; tip.textContent = 'Trace anything in the picture to find it elsewhere.'; cap.append(a, tip); requestAnimationFrame(paint);
  const u = await clip(h.n); if (open !== me) return; if (!u) { cap.append(' The film did not load.'); return; }
  film.src = u; film.load(); await new Promise(r => { film.onloadeddata = r; setTimeout(r, 4000); }); if (open !== me) return; film.currentTime = h.t; await new Promise(r => { film.onseeked = r; setTimeout(r, 1500); }); if (open !== me) return; film.classList.add('on');
  await wait(Math.max(0, 1300 - (performance.now() - me.since))); while (open === me) { me.hold = false; await film.play().catch(() => {}); const end = h.move ? h.t + h.len : 1e9; while (open === me && !film.ended && film.currentTime < end) await wait(30); if (open !== me) return; film.pause(); me.hold = true; me.end = true; await wait(h.move ? 700 : 250); if (open !== me) return; film.currentTime = h.move ? h.t : 0; me.end = false; if (!h.move) me.hold = false; else await wait(350); }
}
function shut() { open = null; trace = null; view.classList.remove('on'); film.pause(); film.removeAttribute('src'); film.load(); }
function line(c, p, w, a = 1) { if (p.length < 2) return; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.globalAlpha = a * .55; c.strokeStyle = '#000'; c.lineWidth = w + 3; c.stroke(); c.globalAlpha = a; c.strokeStyle = LINE; c.lineWidth = w; c.stroke(); c.globalAlpha = 1; }
function paint() {
  if (!open) return; requestAnimationFrame(paint); const c = over.getContext('2d'); c.clearRect(0, 0, innerWidth, innerHeight); const P = p => [box.x + p[0] * box.h, box.y + p[1] * box.h];
  if (trace) { line(c, trace.map(p => [p.x, p.y]), 4); return; }
  const t = film.currentTime, L = open.line.map(P);
  if (!open.move) { const near = open.hold && !open.end ? 1 : Math.max(0, 1 - Math.max(0, Math.abs(t - open.t) - .25) / .4); line(c, L, 4, near); return; }
  line(c, L, 2, .8); const u = film.classList.contains('on') ? Math.min(1, Math.max(0, (t - open.t) / open.len)) * 15 : 0, i = Math.min(14, Math.floor(u)), f = u - i, q = [L[i][0] + (L[i + 1][0] - L[i][0]) * f, L[i][1] + (L[i + 1][1] - L[i][1]) * f]; line(c, [...L.slice(0, i + 1), q], 5); c.fillStyle = LINE; c.beginPath(); c.arc(...q, 9, 0, 7); c.fill();
}

/* ---- fingers ---- */
function finger(el, start, move, end) {
  let id = null; const at = e => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() }; };
  el.addEventListener('pointerdown', e => { if (id !== null || e.target.closest('a,button')) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} start(at(e)); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(at(e)); });
  const up = e => { if (e.pointerId === id) { id = null; end(); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
}
const big = r => r && r.length > 4 && span(r.map(p => [p.x, p.y])) > 34;
let ink = null; const pc = pad.getContext('2d');
function sizePad() { const d = Math.min(devicePixelRatio || 1, 2), w = pad.clientWidth, h = pad.clientHeight; pad.width = w * d; pad.height = h * d; pc.setTransform(d, 0, 0, d, 0, 0); padDraw(); }
function padDraw() { const w = pad.clientWidth, h = pad.clientHeight; pc.clearRect(0, 0, w, h); if (ink) { line(pc, ink.map(p => [p.x, p.y]), 5); return; } if (ask) { const u = ask.unit, ux = Math.max(...u.map(p => p[0])), uy = Math.max(...u.map(p => p[1])), z = Math.min((w - 60) / ux, (h - 50) / uy); line(pc, u.map(p => [(w - ux * z) / 2 + p[0] * z, (h - uy * z) / 2 + p[1] * z]), 5); } }
finger(pad, p => { touched = true; ink = [p]; padDraw(); }, p => { ink.push(p); padDraw(); }, () => { const r = ink; ink = null; if (big(r)) seek(r); else padDraw(); });
finger(view, p => { trace = [p]; }, p => trace && trace.push(p), () => { const r = trace; trace = null; if (big(r)) { shut(); touched = true; seek(r); } });
$('#back').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && open) shut(); }); addEventListener('resize', () => { sizePad(); fit(); });

/* it begins by drawing one itself */
async function begin() {
  sizePad(); const w = pad.clientWidth, h = pad.clientHeight, r = Math.min(w, h) * .27, pts = [], t0 = performance.now(); let u = 0;
  while (u < 1 && !touched) { u = Math.min(1, (performance.now() - t0) / 1500); const a = -1.9 + u * 6.28; pts.push({ x: w / 2 + r * Math.cos(a), y: h / 2 + r * Math.sin(a), t: performance.now() }); ink = pts; padDraw(); await new Promise(q => requestAnimationFrame(q)); }
  if (touched) return; ink = null; seek(pts);
}
load().catch(() => { note.textContent = 'The film did not load. Please open this again.'; }); begin();
if (location.hash === '#test') window.__t = { get state() { return { note: note.textContent, tiles: wall.children.length, here, left: waiting.size, names: [...wall.children].slice(0, 6).map(b => b.getAttribute('aria-label') + (b.className ? ' ~' : '')) }; } };
}

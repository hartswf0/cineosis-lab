"use strict";
{
const LINE = '#ffd23c', PARTS = 24, FLOOR = .56, $ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
const pad = $('#pad'), wall = $('#wall'), note = $('#say'), view = $('#view'), film = $('#film'), over = $('#over'), cap = $('#cap');
const get = async (u, tries = 3) => { for (;;) try { const r = await fetch(u); if (!r.ok) throw 0; return await r.json(); } catch (e) { if (!--tries) throw e; await wait(600); } };
let shots = [], pics = [], heads = [], model = null, ask = null, asked = 0, found = [], moved = [], waiting = new Set(), open = null, touched = false, way = 'draw';

/* ---- the archive's lines arrive in parts; each part is searched as soon as it is here. Pictures come only when they are shown. ---- */
const crew = Array.from({ length: Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) }, () => { const w = { w: new Worker('worker.js'), have: [], todo: [], busy: false }; w.w.onmessage = e => heard(w, e.data); return w; });
const jobs = new Map(); let here = 0, job = 0;
function next(w) { if (w.busy || !ask || ask.kind === 'head' || !w.todo.length) return; w.busy = true; const { line, timed, cells, w: wide, tone } = ask; w.w.postMessage({ id: asked, k: w.todo.shift(), line, timed, cells, w: wide, tone }); }
function heard(w, m) {
  if ('done' in m) { jobs.get(m.done)(m); jobs.delete(m.done); return; }
  if ('ready' in m) { if (!w.have.includes(m.ready)) w.have.push(m.ready); if (ask && ask.kind !== 'head') { w.todo.push(m.ready); waiting.add(m.ready); found = found.filter(h => h.k0 !== m.ready); next(w); } return; }
  w.busy = false;
  if (m.id === asked && ask.kind !== 'head') { waiting.delete(m.k); found.push(...m.hits.map(h => ({ ...h, k0: m.k }))); moved.push(...m.moves.map(h => ({ ...h, k0: m.k }))); show(); }
  next(w);
}
async function load() {
  const [s, mean, px] = await Promise.all([get('shots.json'), get('mean.json'), get('pics.json')]); pics = px; shots = s.concat(shots.slice(s.length)); for (const [i, m] of mine.entries()) shots[MINE + i] = m.shot; crew.forEach(w => w.w.postMessage({ mean })); ready(); let k = 0;
  const one = async () => { while (k < PARTS) { const n = k++, p = await get('a/' + String(n).padStart(2, '0') + '.json'); here++; crew[n % crew.length].w.postMessage({ k: n, part: p }); } };
  await Promise.all([one(), one(), one()]);
}
const raw = async (u, tries = 3) => { for (;;) try { const r = await fetch(u); if (!r.ok) throw 0; return await r.arrayBuffer(); } catch (e) { if (!--tries) throw e; await wait(600); } };
const books = new Map(), seen = new Map(), book = b => { if (!books.has(b)) books.set(b, raw('s/' + String(b).padStart(3, '0') + '.webp').catch(() => { books.delete(b); return null; })); return books.get(b); };
async function picture(h) { if (h.n >= MINE) return mine[h.n - MINE].stills[h.j].img; const m = h.move ? 1 : 0, k = h.n + '.' + m + '.' + h.j; if (seen.has(k)) return seen.get(k); const b = await book(Math.floor(h.n / 10)); if (!b) return ''; const [o, l] = pics[h.n][m][h.j]; if (!seen.has(k)) seen.set(k, URL.createObjectURL(new Blob([new Uint8Array(b, o, l)], { type: 'image/webp' }))); return seen.get(k); }

/* ---- the question: a line, a whole picture, or the way a head is turned ---- */
function fresh(q) { ask = q; asked++; found = []; moved = []; waiting = new Set(); wall.scrollTop = 0; shownKeys = ''; settled = false; document.body.classList.add('asked'); }
function send() { note.textContent = 'Looking'; crew.forEach(w => { w.todo = w.have.slice(); w.todo.forEach(k => waiting.add(k)); next(w); }); requestAnimationFrame(sizePad); }
function seek(raw) { // raw: [{x,y,t}]
  const e = even(raw); let l = resample(raw.map(p => [p.x, p.y]), 72);
  const loop = Math.hypot(l[0][0] - l[71][0], l[0][1] - l[71][1]) < .12 * span(l); for (let k = 0; k < 2; k++) l = l.map((v, i) => { const a = l[i - 1] || (loop ? l[70] : v), b = l[i + 1] || (loop ? l[1] : v); return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; });
  walk('draw'); fresh({ kind: 'line', line: l, timed: e.pts, unit: unit(l).p }); send();
}
function build(s) { walk('photo'); const im = new Image(); im.onload = () => { if (ask && ask.im === im) sizePad(); }; fresh({ kind: 'build', cells: s.cells, w: s.w, tone: s.tone, ar: s.ar, im, own: s.own }); im.src = s.img; send(); }
let turnTimer = 0;
function turned() { // every face in the archive, by how far its head is from this one
  if (!model) return; if (!ask || ask.kind !== 'head') fresh({ kind: 'head' }); asked++; settled = false; shownKeys = ''; ask.R = R; wall.scrollTop = 0;
  const best = new Map(); for (const f of heads) { const d = between(R, f.R), s = -d + 30 * Math.min(.45, f.h) - (f.y - f.h * .55 < 0 || f.y + f.h * .5 > 1 ? 9 : 0); const o = best.get(f.n); if (!o || s > o.s) best.set(f.n, { ...f, s, d, head: true }); }
  found = [...best.values()]; moved = []; waiting = new Set(); draw();
}
function walk(w) { way = w; document.querySelectorAll('#ways button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === w)); pad.setAttribute('aria-label', w === 'head' ? 'Turn this head' : 'Draw a line here'); }

/* ---- what was found ---- */
let shownKeys = '', settled = false, timer = 0; const tiles = new Map();
wall.addEventListener('scroll', () => { if (wall.scrollTop > 40) settled = true; }, { passive: true });
function once(list) { const seen = new Set(); return list.filter(h => { const f = shots[h.n].film; return !seen.has(f) && seen.add(f); }); }
function show() { if (!timer) timer = setTimeout(() => { timer = 0; draw(); }, waiting.size ? 220 : 0); }
const NONE = { line: 'Nothing here holds this line. These come closest.', build: 'Nothing here is built quite like this. These come closest.', head: 'No one here looks that way. These come closest.' };
function draw() {
  if (!ask) return; found.sort((a, b) => b.s - a.s); moved.sort((a, b) => a.d - b.d); const kind = ask.kind;
  const top = found.length ? found[0].s : 0, good = h => kind === 'line' ? h.s >= Math.max(FLOOR, top - .36) : kind === 'build' ? h.s >= .3 : h.d <= 20, all = once(found).filter(h => !ask.own || shots[h.n].film !== ask.own), still = all.filter(good), films = new Set(still.slice(0, 30).map(h => shots[h.n].film)), mv = once(moved).filter(h => !films.has(shots[h.n].film)).slice(0, 18);
  let list = []; for (let i = 0, j = 0; list.length < 42 && (i < Math.min(30, still.length) || j < mv.length);) { if (i < still.length && i < 30) list.push(still[i++]); if (i < still.length && i < 30) list.push(still[i++]); if (j < mv.length) list.push(mv[j++]); }
  const own = still.filter(h => h.n >= MINE).slice(0, 4); if (own.length) { list = list.filter(h => !own.includes(h)); list.splice(1, 0, ...own); }
  const done = kind === 'head' || !waiting.size && here === PARTS, weak = list.length < (kind === 'line' ? 2 : 1);
  if (weak && done) { const had = new Set(list); list = list.concat(all.filter(h => !had.has(h)).slice(0, 6)); }
  if (weak && !done) return;
  note.textContent = weak ? NONE[kind] : kind === 'build' ? (top < .48 && done ? NONE.build : 'Built most like this') + (done ? '' : ', still looking') : 'In ' + (kind === 'line' ? list.length : Math.max(list.length, still.length)) + (list.length === 42 && kind === 'line' ? ' films and more' : list.length === 1 ? ' film' : ' films') + (done ? '' : ', still looking');
  wall.classList.toggle('weak', weak);
  const key = h => (h.head ? 'h' + h.j + '.' + h.f + '.' : asked + (h.move ? 'm' : 's')) + h.n; const keys = list.map(key).join();
  if (keys === shownKeys) return; shownKeys = keys;
  if (settled) { const have = new Set([...wall.children].map(e => e.dataset.k)); list.filter(h => !have.has(key(h))).forEach(h => wall.append(tile(h, key(h)))); return; }
  wall.replaceChildren(...list.map(h => { const k = key(h), e = tiles.get(k); if (e && e.t === h.t) return e.el; const el = tile(h, k); tiles.set(k, { el, t: h.t }); return el; }));
  const now = new Set(list.map(key)); for (const k of tiles.keys()) if (!now.has(k)) tiles.delete(k);
}
const NS = 'http://www.w3.org/2000/svg', DIR = [0, 1, 2, 3, 4, 5, 6, 7].map(b => [Math.cos(b * Math.PI / 8) * .8 / 60, Math.sin(b * Math.PI / 8) * .8 / 60]);
/* every answer has its lines, in picture heights: one drawn line, one movement, the strokes two pictures share, or the lines of a face */
function lines(h) {
  if (h.ls) return h.ls; if (h.move) return h.ls = [h.p];
  if (h.seg) { const o = []; for (let i = 0; i < h.seg.length; i += 3) { const x = (h.seg[i] + .5) / 60, y = (h.seg[i + 1] + .5) / 60, d = DIR[h.seg[i + 2]]; o.push([[x - d[0], y - d[1]], [x + d[0], y + d[1]]]); } return h.ls = o; }
  if (h.head) return h.ls = faceLines(model, h.R).map(l => l.map(p => [h.x + p[0] * h.z, h.y + p[1] * h.z]));
  return h.ls = [h.line || (h.line = ask.unit.map(q => [q[0] * h.k + h.x + 1 / 120, q[1] * h.k + h.y + 1 / 120]))];
}
const pen = l => 'M' + l.map(p => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L');
function tile(h, k) {
  const s = shots[h.n], b = document.createElement('button'), im = new Image(), g = document.createElementNS(NS, 'svg'), L = lines(h), d = L.map(pen).join('');
  b.dataset.k = k; b.style.aspectRatio = s.ar; b.setAttribute('aria-label', s.title); im.alt = ''; picture(h).then(u => { if (u) im.src = u; }); g.setAttribute('viewBox', `0 0 ${s.ar} 1`);
  for (const c of ['under', 'lit']) { const l = document.createElementNS(NS, 'path'); l.setAttribute('d', d); l.setAttribute('class', c); if (L.length === 1) l.setAttribute('pathLength', 1); g.append(l); }
  b.className = (h.move ? 'move' : h.seg ? 'build' : h.head ? 'head' : '') + (h.n >= MINE ? ' yours' : '');
  if (h.move) { const c = document.createElementNS(NS, 'circle'), a = document.createElementNS(NS, 'animateMotion'); c.setAttribute('r', .035); a.setAttribute('path', d); a.setAttribute('dur', Math.max(1.6, h.len) + 's'); a.setAttribute('repeatCount', 'indefinite'); c.append(a); g.append(c); }
  b.append(im, g); if (h.n >= MINE) { const y = document.createElement('i'); y.textContent = 'Yours'; b.append(y); } b.onclick = () => enter(h); return b;
}

/* ---- your own pictures and films: read here, kept on this device, never sent anywhere ---- */
const MINE = 1e6, mine = []; let ready; const set = new Promise(r => ready = r);
const read = (g, w) => new Promise(r => { jobs.set(++job, r); crew[job % crew.length].w.postMessage({ job, read: g, w }); });
async function grab(src, w, h) { // one picture -> what the search needs, and a small copy to show
  const W = Math.round(240 * w / h), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = 240; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, 240);
  const p = x.getImageData(0, 0, W, 240).data, g = new Uint8Array(W * 240), tone = new Uint8Array(192), sum = new Float64Array(192), n = new Float64Array(192);
  for (let i = 0; i < g.length; i++) { g[i] = .299 * p[i * 4] + .587 * p[i * 4 + 1] + .114 * p[i * 4 + 2] + .5; const a = (Math.floor(i / W) / 20 | 0) * 16 + Math.floor(i % W * 16 / W); sum[a] += g[i]; n[a]++; }
  for (let i = 0; i < 192; i++) tone[i] = sum[i] / n[i]; const img = c.toDataURL('image/jpeg', .8), e = await read(g, W); return { cells: e.cells, w: e.w, tone, img, ar: w / h };
}
const until = (el, ev, ms = 8000) => new Promise((r, x) => { el.addEventListener(ev, r, { once: true }); el.addEventListener('error', x, { once: true }); setTimeout(x, ms); });
async function take(f, say) {
  const u = URL.createObjectURL(f);
  if (f.type.startsWith('video') || /\.(mp4|mov|m4v|webm)$/i.test(f.name)) {
    const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; const got = until(v, 'loadeddata', 15000); v.src = u; v.load(); await got; const D = Number.isFinite(v.duration) ? v.duration : 30, step = Math.max(1.3, D / 40), o = [];
    for (let t = Math.min(.2, D / 2); t < D && o.length < 40; t += step) { const s = until(v, 'seeked'); v.currentTime = t; try { await s; } catch (_) { break; } o.push({ t, ...await grab(v, v.videoWidth, v.videoHeight) }); say(o.length); }
    v.removeAttribute('src'); v.load(); if (!o.length) throw 0; return { name: f.name, video: true, blob: f, url: u, stills: o };
  }
  const im = new Image(); im.src = u; await im.decode(); const s = await grab(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(u); return { name: f.name, stills: [{ t: 0, ...s }] };
}
async function join(m) { // one of yours goes into the same pool as the films
  await set; const i = mine.length, n = MINE + i; mine.push(m); shots[n] = m.shot = { film: 'yours ' + i, title: m.name || 'Yours', ar: m.stills[0].ar, mine: true }; m.stills.forEach(s => s.own = m.shot.film);
  crew[i % crew.length].w.postMessage({ k: 'mine' + i, mine: m.stills.map((s, j) => ({ n, j, t: s.t, w: s.w, cells: s.cells, tone: s.tone })) }); $('#gone').hidden = false;
}
const keep = f => new Promise(r => { try { const q = indexedDB.open('findthisline', 1); q.onupgradeneeded = () => q.result.createObjectStore('mine', { autoIncrement: true }); q.onerror = () => r(null); q.onsuccess = () => { try { const t = q.result.transaction('mine', 'readwrite'), z = f(t.objectStore('mine')); t.oncomplete = () => r(z && z.result); t.onerror = t.onabort = () => r(null); } catch (e) { r(null); } }; } catch (e) { r(null); } });
$('#file').onchange = async e => {
  const F = [...e.target.files]; e.target.value = ''; if (!F.length) return; touched = true; ink = null; document.body.classList.add('asked'); let first = null, bad = 0, unsaved = 0;
  for (const [i, f] of F.entries()) { const w = F.length > 1 ? 'Reading ' + (i + 1) + ' of ' + F.length : 'Reading your ' + (f.type.startsWith('video') ? 'film' : 'picture'); note.textContent = w; try { const m = await take(f, n => note.textContent = w + ', ' + n + ' moments'); await join(m); const { url, shot, ...r } = m; if (f.size > 6e7) unsaved++; else if (await keep(s => s.add(r)) === null) unsaved++; if (!first) { first = m; if (F.length > 1) build(m.stills[0]); } } catch (_) { bad++; } }
  if (first && F.length === 1) build(first.stills[Math.floor(first.stills.length / 3)]);
  if (bad) { const t = bad === F.length ? 'That could not be opened here. Try a JPEG, a PNG or an MP4.' : bad + ' of these could not be opened here.'; aside(t); if (!first && !ask) note.textContent = ''; } else if (unsaved) aside('Too big to keep. It is here until you close the page.');
};
function aside(t) { const a = $('#aside'); a.textContent = t; clearTimeout(aside.t); aside.t = setTimeout(() => a.textContent = '', 7000); }
$('#gone').onclick = async () => { await keep(s => s.clear()); mine.forEach((m, i) => { crew[i % crew.length].w.postMessage({ k: 'mine' + i, mine: [] }); if (m.url) URL.revokeObjectURL(m.url); m.stills.length = 1; }); found = found.filter(h => h.n < MINE); $('#gone').hidden = true; shownKeys = ''; settled = false; if (ask) draw(); aside('Yours are removed from this device.'); };
keep(s => s.getAll()).then(async o => { for (const m of o || []) { if (m.blob) m.url = URL.createObjectURL(m.blob); await join(m); } });

/* ---- one film, whole, with the line where it was found. Trace anything in it to go looking for that. ---- */
const packs = new Map(), clips = new Map();
async function clip(n) { if (clips.has(n)) return clips.get(n); const p = shots[n].pack; if (!packs.has(p)) packs.set(p, raw('v/' + String(p).padStart(3, '0') + '.mp4').catch(() => { packs.delete(p); return null; })); const b = await packs.get(p); if (!b) return; const [o, l] = shots[n].at; if (!clips.has(n)) clips.set(n, URL.createObjectURL(new Blob([new Uint8Array(b, o, l)], { type: 'video/mp4' }))); return clips.get(n); }
let box = { x: 0, y: 0, w: 0, h: 0 }, trace = null;
function fit() { if (!open) return; const s = shots[open.n], W = innerWidth, H = innerHeight - 168, h = Math.min(H, W / s.ar), w = h * s.ar; box = { x: (W - w) / 2, y: 56 + Math.max(0, (H - h) / 2) * .8, w, h }; for (const e of [film, $('#held')]) Object.assign(e.style, { left: box.x + 'px', top: box.y + 'px', width: w + 'px', height: h + 'px' }); cap.style.top = box.y + h + 12 + 'px'; const d = Math.min(devicePixelRatio || 1, 2); over.width = W * d; over.height = innerHeight * d; over.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
async function enter(h) {
  const me = open = { ...h, ls: lines(h), since: performance.now(), hold: true }, s = shots[h.n]; view.classList.add('on'); film.classList.remove('on'); film.removeAttribute('src'); $('#held').removeAttribute('src'); picture(h).then(u => { if (open === me && u) $('#held').src = u; }); fit();
  cap.replaceChildren(); const a = document.createElement(/^https?:/.test(s.src || '') ? 'a' : 'span'); a.textContent = s.title + (s.year ? ', ' + s.year : ''); if (a.tagName === 'A') { a.href = s.src; a.target = '_blank'; a.rel = 'noopener'; } const tip = document.createElement('span'); tip.className = 't'; tip.textContent = 'Trace anything in the picture to find it elsewhere.'; const like = document.createElement('button'); like.textContent = 'Find pictures built like this'; like.onclick = async () => { const im = new Image(); im.src = await picture(h); await im.decode(); const g = await grab(im, im.naturalWidth, im.naturalHeight); shut(); touched = true; build({ ...g, ar: s.ar, own: s.film }); }; cap.append(a, tip, like); requestAnimationFrame(paint);
  if (h.n >= MINE && !mine[h.n - MINE].url) return; const u = h.n >= MINE ? mine[h.n - MINE].url : await clip(h.n); if (open !== me) return; if (!u) { tip.textContent = 'The film did not load.'; return; }
  film.src = u; film.load(); await new Promise(r => { film.onloadeddata = r; setTimeout(r, 4000); }); if (open !== me) return; film.currentTime = h.t; await new Promise(r => { film.onseeked = r; setTimeout(r, 1500); }); if (open !== me) return; film.classList.add('on');
  await wait(Math.max(0, 1300 - (performance.now() - me.since))); while (open === me) { me.hold = false; await film.play().catch(() => {}); const end = h.move ? h.t + h.len : 1e9; while (open === me && !film.ended && film.currentTime < end) await wait(30); if (open !== me) return; film.pause(); me.hold = true; me.end = true; await wait(h.move ? 700 : 250); if (open !== me) return; film.currentTime = h.move ? h.t : 0; me.end = false; if (!h.move) me.hold = false; else await wait(350); }
}
function shut() { open = null; trace = null; view.classList.remove('on'); film.pause(); film.removeAttribute('src'); film.load(); }
function line(c, p, w, a = 1) { if (p.length < 2) return; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.globalAlpha = a * .55; c.strokeStyle = '#000'; c.lineWidth = w + 3; c.stroke(); c.globalAlpha = a; c.strokeStyle = LINE; c.lineWidth = w; c.stroke(); c.globalAlpha = 1; }
function strokes(c, LL, w, a) { if (LL.length === 1) return line(c, LL[0], w, a); c.lineCap = c.lineJoin = 'round'; for (const [s, z, k] of [['#000', w + 2.5, .5], [LINE, w, 1]]) { c.globalAlpha = a * k; c.strokeStyle = s; c.lineWidth = z; c.beginPath(); for (const l of LL) l.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.stroke(); } c.globalAlpha = 1; }
function paint() {
  if (!open) return; requestAnimationFrame(paint); const c = over.getContext('2d'); c.clearRect(0, 0, innerWidth, innerHeight); const P = p => [box.x + p[0] * box.h, box.y + p[1] * box.h];
  if (trace) { line(c, trace.map(p => [p.x, p.y]), 4); return; }
  const t = film.currentTime, LL = open.ls.map(l => l.map(P)), L = LL[0];
  if (!open.move) { const near = open.hold && !open.end ? 1 : Math.max(0, 1 - Math.max(0, Math.abs(t - open.t) - .25) / .4); strokes(c, LL, open.seg ? 2.5 : open.head ? 2 : 4, near); return; }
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
let R = mul(turnY(.62), turnX(.08)), face = null; // the head begins turned a little away
function padDraw() {
  const w = pad.clientWidth, h = pad.clientHeight; pc.clearRect(0, 0, w, h);
  if (way === 'head') { if (model) drawHead(pc, model, R, w / 2, h * .5, Math.min(h * .47, w * .5)); return; }
  if (ask && ask.kind === 'build' && way === 'photo' && ask.im.naturalWidth) { const z = Math.min(w / ask.ar, h), W = z * ask.ar; pc.drawImage(ask.im, (w - W) / 2, (h - z) / 2, W, z); }
  if (ink) { line(pc, ink.map(p => [p.x, p.y]), 5); return; }
  if (ask && ask.kind === 'line' && way === 'draw') { const u = ask.unit, ux = Math.max(...u.map(p => p[0])), uy = Math.max(...u.map(p => p[1])), z = Math.min((w - 60) / ux, (h - 50) / uy); line(pc, u.map(p => [(w - ux * z) / 2 + p[0] * z, (h - uy * z) / 2 + p[1] * z]), 5); }
}
let last = null;
finger(pad, p => { touched = true; if (way === 'head') last = p; else ink = [p]; padDraw(); }, p => {
  if (way === 'head') { if (!last) return; const k = 3.4 / Math.min(pad.clientWidth, pad.clientHeight * 1.3); R = mul(mul(turnY((p.x - last.x) * k), turnX((p.y - last.y) * k)), R); last = p; if (!turnTimer) turnTimer = setTimeout(() => { turnTimer = 0; turned(); }, 160); } else ink.push(p); padDraw();
}, () => { if (way === 'head') { last = null; turned(); return; } const r = ink; ink = null; if (big(r)) seek(r); else padDraw(); });
document.querySelectorAll('#ways button').forEach(b => b.onclick = async () => {
  touched = true; ink = null; const w = b.dataset.w; if (w === 'photo') { $('#file').click(); return; } walk(w);
  if (w === 'draw') { if (ask && ask.kind !== 'line') { ask = null; asked++; found = []; moved = []; waiting = new Set(); wall.replaceChildren(); shownKeys = ''; note.textContent = 'Draw any line.'; } sizePad(); return; }
  document.body.classList.add('asked'); note.textContent = 'Turn the head.'; requestAnimationFrame(sizePad); try { if (!face) face = Promise.all([get('head.json'), get('heads.json'), set]); const [m, f] = await face; model = m; if (!heads.length) heads = f.map(q => ({ n: q[0], j: q[1], f: q[2], t: q[3], x: q[4], y: q[5], h: q[6], z: q[7], R: [q.slice(8, 11), q.slice(11, 14), q.slice(14, 17)] })); if (way === 'head') { sizePad(); turned(); } } catch (_) { face = null; note.textContent = 'The head did not load. Please try again.'; }
});
finger(view, p => { trace = [p]; }, p => trace && trace.push(p), () => { const r = trace; trace = null; if (big(r)) { shut(); touched = true; seek(r); } });
$('#back').onclick = shut; addEventListener('keydown', e => { if (e.key === 'Escape' && open) shut(); if (way === 'head' && !open && /^Arrow/.test(e.key)) { const a = .12; R = mul(e.key === 'ArrowLeft' ? turnY(-a) : e.key === 'ArrowRight' ? turnY(a) : turnX(e.key === 'ArrowUp' ? -a : a), R); padDraw(); turned(); e.preventDefault(); } }); addEventListener('resize', () => { sizePad(); fit(); });

/* it begins by drawing one itself */
async function begin() {
  sizePad(); const w = pad.clientWidth, h = pad.clientHeight, r = Math.min(w, h) * .27, pts = [], t0 = performance.now(); let u = 0;
  while (u < 1 && !touched) { u = Math.min(1, (performance.now() - t0) / 1500); const a = -1.9 + u * 6.28; pts.push({ x: w / 2 + r * Math.cos(a), y: h / 2 + r * Math.sin(a), t: performance.now() }); ink = pts; padDraw(); await new Promise(q => requestAnimationFrame(q)); }
  if (touched) return; ink = null; seek(pts);
}
load().catch(() => { note.textContent = 'The film did not load. Please open this again.'; }); begin();
if (location.hash === '#test') window.__t = { get state() { return { note: note.textContent, tiles: wall.children.length, here, left: waiting.size, way, heads: heads.length, mine: mine.length, books: books.size, names: [...wall.children].slice(0, 6).map(b => b.getAttribute('aria-label') + (b.className ? ' ~' + b.className.trim() : '')) }; } };
}

"use strict";
{
/* ---- what is on the table ----
   A card is a film. A line is a thing of its own: it came from a film, but it can leave it, wait at the edge, and be laid on another.
   All places inside a picture are in picture heights. */
const $ = q => document.querySelector(q), NS = 'http://www.w3.org/2000/svg', wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const table = $('#table'), under = $('#under'), over = $('#over'), say = $('#say'), hint = $('#hint'), src = $('#src'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const pen = l => 'M' + l.map(p => p[0].toFixed(3) + ' ' + p[1].toFixed(3)).join('L');
const raw = async (u, how, tries = 3) => { for (;;) try { const r = await fetch(u); if (!r.ok) throw 0; return await r[how](); } catch (e) { if (!--tries) throw e; await wait(500); } };
const PARTS = 24, FAR = .62, FAINT = .56;
let W = 0, H = 0, shots = [], moves = [], pool = [], hero = null, cards = [], thread = null, icons = [], past = [], turnNo = 0;

/* ---- films: one small file holds a few films and their stills ---- */
const packs = new Map(), urls = new Map();
const pack = p => { if (!packs.has(p)) packs.set(p, raw('v/' + String(p).padStart(3, '0') + '.mp4', 'arrayBuffer').catch(e => { packs.delete(p); throw e; })); return packs.get(p); };
async function bit(n, at, type) { const k = n + '.' + at[0]; if (!urls.has(k)) { const b = await pack(shots[n].pack); if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([new Uint8Array(b, at[0], at[1])], { type }))); } return urls.get(k); }
const film = n => bit(n, shots[n].film0, 'video/mp4'), picture = h => bit(h.n, (h.move ? shots[h.n].moved : shots[h.n].still)[h.j] || shots[h.n].still[0], 'image/webp');

/* ---- finding ---- */
const crew = Array.from({ length: clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4) }, () => { const w = { w: new Worker('worker.js'), have: 0 }; w.w.onmessage = e => heard(e.data); return w; });
const have = new Set(); let job = 0, open = null, loading = null;
function heard(m) { if ('ready' in m) { have.add(m.ready); if (open) ask(m.ready); return; } if (open && m.id === open.id) { open.hits.push(...m.hits); if (++open.done === PARTS) { open.end(open.hits); open = null; } } }
const ask = k => crew[k % crew.length].w.postMessage({ id: open.id, k, line: open.line });
function loadEdges() { return loading ||= (async () => { let k = 0; const one = async () => { while (k < PARTS) { const n = k++; crew[n % crew.length].w.postMessage({ k: n, part: await raw('a/' + String(n).padStart(2, '0') + '.json', 'json') }); } }; await Promise.all([one(), one()]); })().catch(e => { loading = null; throw e; }); }
function edges(line) { if (open) open.end([]); return new Promise((end, no) => { open = { id: ++job, line, hits: [], done: 0, end }; [...have].forEach(ask); loadEdges().catch(no); }); }
const prepMove = v => { v.a = shape(resample(v.p, N)); v.b = shape(v.p); v.sp = span(v.p); v.lean = {}; return v; };
/* a line made from a movement the camera saw, or from a free drawing */
function lineOf(o) { const p = o.p, l = { kind: o.kind, p, d: o.d || 2, w: o.w || 0, n: o.n, a: shape(resample(p, N)), b: shape(o.timed || p), lean: {}, id: ++turnNo }; return l; }
function movesLike(l, only) { // the hand-checked movements first; the rest have to be closer
  const best = new Map(), home = l.n == null ? '' : shots[l.n].film;
  for (const v of moves) { if (only != null ? v.n !== only : shots[v.n].film === home || l.w && v.w === l.w) continue; if (only == null && !v.w && v.sp < .2) continue;
    const d = nearness(l, v) - .12 * Math.min(.5, v.sp) + (v.w ? 0 : .3), k = v.w || shots[v.n].film; if (!best.has(k) || best.get(k).d > d) best.set(k, { move: true, n: v.n, j: v.j, t: v.t, d, len: v.d, line: v.p, w: v.w, loose: d > FAR }); }
  return [...best.values()].sort((a, b) => a.d - b.d);
}
const asHit = (l, r) => ({ n: r.n, j: r.j, t: r.t, s: r.s, len: 2.2, line: unit(l.p).p.map(q => [q[0] * r.k + r.x + 1 / 120, q[1] * r.k + r.y + 1 / 120]), loose: r.s < FAINT });
const still = l => l.shapes ||= edges(resample(l.p, 72)).then(h => h.sort((a, b) => b.s - a.s)).catch(e => { l.shapes = null; throw e; });
const once = L => { const f = new Set(); return L.filter(h => !f.has(shots[h.n].film) && f.add(shots[h.n].film)); };
async function like(l, skip, most) {
  const other = h => shots[h.n].film !== shots[skip].film; let m = once(movesLike(l).filter(other));
  if (l.kind === 'move') { const good = m.filter(h => !h.loose).slice(0, most); return good.length >= 3 ? good : m.slice(0, Math.max(3, good.length)); }
  const s = once((await still(l)).map(h => asHit(l, h)).filter(other)), sure = s.filter(h => !h.loose); m = m.filter(h => h.d < .3).slice(0, 3);
  const f = new Set(sure.slice(0, most).map(h => shots[h.n].film)); m = m.filter(h => !f.has(shots[h.n].film)); const out = sure.slice(0, most - Math.min(m.length, Math.max(0, most - 4))).concat(m).slice(0, most); return out.length >= 3 ? out : s.slice(0, 4);
}
/* where does this line happen in one film? */
async function within(l, n) {
  const m = movesLike(l, n).map(h => ({ ...h, d: h.w ? h.d : h.d - .3 })), top = m[0]; if (top) top.loose = top.d > .75; if (top && !top.loose) return top; if (l.kind === 'move') return top && top.d < 1.1 ? top : null;
  const s = (await still(l)).find(h => h.n === n), e = s && asHit(l, s); if (e && !e.loose) return e; return top && top.d < 1.05 ? top : e || null;
}
/* say what a line does, plainly */
function says(p) {
  const q = resample(p, 9), a = q.slice(1).map((v, i) => Math.atan2(v[1] - q[i][1], v[0] - q[i][0])); let t = 0; for (let i = 1; i < a.length; i++) { let z = a[i] - a[i - 1]; while (z > Math.PI) z -= 2 * Math.PI; while (z < -Math.PI) z += 2 * Math.PI; t += z; }
  if (Math.abs(t) > 3.8) return t > 0 ? 'Round, clockwise.' : 'Round, the other way.';
  const way = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], X = Math.abs(x), Y = Math.abs(y), h = x > 0 ? 'right' : 'left', w = y > 0 ? 'down' : 'up'; return X > 2.4 * Y ? h : Y > 2.4 * X ? w : w + ' and ' + h; };
  const s = way(q[0], q[3]), e = way(q[5], q[8]), cap = x => x[0].toUpperCase() + x.slice(1); return s === e ? (/^(up|down)$/.test(s) ? 'Straight ' + s + '.' : cap(s) + '.') : cap(s) + ', then ' + (e.split(' and ').filter(x => !s.split(' and ').includes(x))[0] || e) + '.';
}

/* ---- cards ---- */
function card(h) {
  const e = document.createElement('button'), v = document.createElement('video'), g = el('svg', { viewBox: `0 0 ${shots[h.n].ar} 1` }); e.className = 'card'; v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; e.append(v, g);
  const c = { h, e, v, g, x: 0, y: 0, w: 100, ar: shots[h.n].ar, to: { x: 0, y: 0, w: 100 }, seq: -1 }; e._c = c; e.setAttribute('aria-label', shots[h.n].title);
  e.addEventListener('keydown', k => { if (k.key !== 'Enter' && k.key !== ' ') return; k.preventDefault(); if (c !== hero) lift(c); else if (!thread) { const m = own(c.h.n)[0]; if (m) take(c, lineOf({ ...m, kind: 'move' })); } });
  picture(h).then(u => e.style.backgroundImage = `url(${u})`).catch(() => {}); film(h.n).then(u => { v.src = u; v.onloadeddata = () => c.on = true; v.load(); }).catch(() => {}); under.after(e); ink(c); return c;
}
function ink(c, line = c.h.line) { // the line inside a picture
  c.g.replaceChildren(); c.dot = null; c.g.classList.toggle('loose', !!c.h.loose); if (!line) return; const k = c === hero ? 1 : 1.75;
  for (const q of ['u', 'l']) c.g.append(el('path', { d: pen(line), class: q, 'stroke-width': (q === 'u' ? .026 : .015) * k })); c.dot = el('circle', { class: 'd', r: .026 * k, 'stroke-width': .007 * k }); c.g.append(c.dot);
}
const own = n => moves.filter(v => v.n === n).sort((a, b) => (b.w ? 1 : 0) - (a.w ? 1 : 0) || b.sp - a.sp);
const gone = c => { c.v.pause(); c.v.removeAttribute('src'); c.v.load(); c.e.remove(); };

/* ---- where things sit: the big one, and the others along the way the thread runs ---- */
const phone = () => W < 760, gutter = () => icons.length ? 62 : 0;
function sit() {
  const top = 56, foot = 98, w = W - gutter(), h = H - top - foot; if (!hero) return; const n = cards.length;
  if (phone()) {
    let hw = Math.min(w - 20, (n ? h * .37 : h * .62) * hero.ar), hh = hw / hero.ar; hero.to = { x: (w - hw) / 2, y: n ? top + 2 : top + (h - hh) * .42, w: hw };
    const y0 = hero.to.y + hh + 30, rest = H - foot - y0 - 6, rows = n <= 4 ? 2 : 3, per = n <= 4 ? [Math.ceil(n / 2), n >> 1] : n === 5 ? [2, 1, 2] : n === 6 ? [2, 2, 2] : [2, 3, 2]; let i = 0;
    for (let r = 0; r < rows; r++) { const m = per[r], cell = (w - 20) / m, rh = rest / rows; for (let q = 0; q < m; q++, i++) { const c = cards[i]; if (!c) break; const col = r % 2 ? m - 1 - q : q, big = (r + q) % 2 ? .9 : 1, cw = Math.min(cell - 12, (rh - 12) * c.ar) * big; c.slot = { x: 10 + cell * col + (cell - cw) / 2 + (q % 2 ? 4 : -4), y: y0 + rh * r + (rh - cw / c.ar) / 2, w: cw }; } }
  } else {
    const hw = Math.min(w * (n ? .43 : .56), h * (n ? .62 : .84) * hero.ar), hh = hw / hero.ar; hero.to = { x: (w - hw) / 2, y: top + (h - hh) * .42, w: hw };
    const S = [[.86, .16], [.87, .5], [.83, .85], [.5, .91], [.17, .85], [.13, .5], [.14, .16]], use = n === 7 ? [0, 1, 2, 3, 4, 5, 6] : n === 6 ? [0, 1, 2, 4, 5, 6] : n === 5 ? [0, 1, 2, 4, 5] : n === 4 ? [0, 2, 4, 6] : [0, 2, 4];
    cards.forEach((c, i) => { const s = S[use[i % use.length]], cw = Math.min(w * (i % 2 ? .19 : .165), h * .25 * c.ar) * (s[0] === .5 ? .8 : 1); c.slot = { x: clamp(w * s[0] - cw / 2, 12, w - cw - 12), y: clamp(top + h * s[1] - cw / c.ar / 2, top, H - 22 - cw / c.ar), w: cw }; });
    if (n === 7) { const c = cards[3]; c.slot.y = clamp(hero.to.y + hh + 34, 0, H - foot - c.slot.w / c.ar + 4); }
  }
  for (const c of cards) if (!c.kept) c.to = { ...c.slot }; else { c.to.w = c.slot.w; c.to.x = clamp(c.to.x, 4, w - c.to.w - 4); c.to.y = clamp(c.to.y, top, H - 60 - c.to.w / c.ar); }
  icons.forEach((k, i) => { k.to = { x: W - 60, y: 60 + i * 62 }; }); paper();
}
function paper() { // squared paper that swells a little under the big picture
  const g = $('#grid'), d = Math.min(2, devicePixelRatio || 1), x = g.getContext('2d'); g.width = W * d; g.height = H * d; x.scale(d, d); x.strokeStyle = '#d5e4fb'; x.lineWidth = 1; const cx = hero.to.x + hero.to.w / 2, cy = hero.to.y + hero.to.w / hero.ar / 2, R = hero.to.w * .8;
  const at = (a, b) => { const u = a - cx, v = b - cy, q = Math.exp(-(u * u + v * v) / (R * R)) * .32; return [a + u * q, b + v * q]; };
  for (let a = -20; a < W + 40; a += 22) { x.beginPath(); for (let b = -10; b < H + 20; b += 14) x.lineTo(...at(a, b)); x.stroke(); } for (let b = -20; b < H + 40; b += 22) { x.beginPath(); for (let a = -10; a < W + 20; a += 14) x.lineTo(...at(a, b)); x.stroke(); }
}

/* ---- one clock: every film does its movement at the same time ---- */
let began = performance.now(), beat = 0, seq = 0; const GO = () => clamp(thread ? thread.d : hero && hero.h.len || 2.4, 1.7, 3), REST = .75, HOLD = 1;
function play(c, u, now) {
  const { h, v } = c, len = h.len || 2.4, mv = h.move || !h.line, lead = mv ? 0 : HOLD; if (!c.on) return u;
  if (c.seq !== seq) { c.seq = seq; c.run = false; try { v.pause(); v.currentTime = h.t; } catch { /* not ready */ } }
  if (!c.run && now >= lead) { c.run = true; v.playbackRate = clamp(mv ? len / GO() : 1, .4, 2); v.play().catch(() => {}); }
  if (c.run && v.currentTime >= h.t + len) v.pause(); return mv && !v.seeking ? clamp((v.currentTime - h.t) / len, 0, 1) : u;
}
const along = (p, u) => { const i = u * (p.length - 1), a = Math.min(p.length - 2, Math.floor(i)), f = i - a; return [p[a][0] + (p[a + 1][0] - p[a][0]) * f, p[a][1] + (p[a + 1][1] - p[a][1]) * f]; };
const all = () => hero ? [hero, ...cards] : cards;
function frameAll(t) {
  requestAnimationFrame(frameAll); if (!hero) return; let now = (t - began) / 1000, go = GO(); if (now > go + REST) { began = t; now = 0; seq++; } beat = clamp(now / go, 0, 1);
  for (const c of all()) {
    if (drag?.c !== c && t >= (c.after || 0)) { const f = calm ? 1 : .17; c.x += (c.to.x - c.x) * f; c.y += (c.to.y - c.y) * f; } c.w += (c.to.w - c.w) * .2; c.e.style.width = c.w.toFixed(1) + 'px'; c.e.style.height = (c.w / c.ar).toFixed(1) + 'px'; c.e.style.transform = `translate(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px)`;
    const u = play(c, beat, now); if (c.dot) { const l = c.h.line, q = along(l, c.h.move ? u : beat); c.dot.setAttribute('cx', q[0]); c.dot.setAttribute('cy', q[1]); if (!c.h.move) c.g.style.opacity = now < HOLD ? 1 : Math.max(.3, 1 - (now - HOLD) * 2); }
  }
  for (const k of icons) { if (drag?.k !== k) { k.x += (k.to.x - k.x) * .2; k.y += (k.to.y - k.y) * .2; } k.e.style.transform = `translate(${k.x.toFixed(1)}px,${k.y.toFixed(1)}px)`; const q = along(k.p, beat); k.dot.setAttribute('cx', q[0]); k.dot.setAttribute('cy', q[1]); }
  src.style.transform = `translate(${hero.x + 6}px,${hero.y + hero.w / hero.ar - 2}px)`; src.style.maxWidth = hero.w - 10 + 'px'; sew(t);
}
/* the thread goes under the table between pictures, and comes up through each as its line */
const inTable = (c, p) => [c.x + p[0] * c.w / c.ar, c.y + p[1] * c.w / c.ar], unitTo = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const seams = [];
function sew(t) {
  const L = thread && hero.h.line && !(drag && drag.line) ? [hero, ...cards.filter(c => t >= (c.after || 0) && c.h.line)] : []; const need = Math.max(0, L.length - 1);
  while (seams.length < need) { const a = el('path', { class: 'u', 'stroke-width': 5.5 }), b = el('path', { class: 'l', 'stroke-width': 3 }); under.append(a, b); seams.push([a, b]); }
  seams.forEach((s, i) => { let d = ''; if (i < need) { const A = L[i], B = L[i + 1], p = A.h.line, q = B.h.line, a = inTable(A, p.at(-1)), b = inTable(B, q[0]), u = unitTo(p.at(-4) || p[0], p.at(-1)), v = unitTo(q[0], q[3] || q.at(-1)), r = Math.min(140, Math.hypot(a[0] - b[0], a[1] - b[1]) * .5); d = `M${a}C${a[0] + u[0] * r} ${a[1] + u[1] * r} ${b[0] - v[0] * r} ${b[1] - v[1] * r} ${b}`; } s.forEach(e => e.setAttribute('d', d)); });
}

/* ---- laying a line on a film, and what comes ---- */
let told = 0; const tell = (a, b = '') => { say.textContent = a; hint.textContent = b; };
const memo = () => hero && { h: hero.h, thread, hits: cards.map(c => c.h), a: say.textContent, b: '' };
const keepPast = () => { const m = memo(); if (m) past.push(m); if (past.length > 30) past.shift(); $('#undo').hidden = !past.length; };
function credit() { const s = shots[hero.h.n]; src.textContent = s.title + (s.year ? ', ' + s.year : ''); src.href = /^https?:/.test(s.src) ? s.src : '#'; }
function bring(h, from) { // make this film the big one
  let c = from; const old = hero; hero = null; if (!c) { c = card(h); c.x = W / 2 - 60; c.y = -260; c.w = 120; } cards = cards.filter(q => q !== c); c.kept = false; c.h = h; hero = c; if (old && old !== c) { old.e.classList.remove('hero'); gone(old); } c.after = 0; c.e.classList.add('hero'); c.e.style.zIndex = 5; c.seq = -1; ink(c); credit(); return c;
}
let call = 0;
async function take(c, l, h) { // this line, on this film: everything that shares it travels in
  const me = ++call; if (thread && thread !== l && thread.id !== l.id) park(thread, c); thread = l; if (h) bring(h, c); else { c.h = { ...c.h, line: l.p, move: l.kind === 'move', len: l.kind === 'move' ? l.d : 2.4, t: l.t ?? c.h.t, loose: false }; ink(c); } unstart();
  cards.forEach(gone); cards = []; sit(); began = performance.now(); seq++; tell(says(l.p), 'Looking'); let hits;
  try { hits = await like(l, hero.h.n, phone() ? 6 : 7); } catch { if (me === call) tell('The film did not load.', 'Draw it again.'); return; } if (me !== call) return; lay(hits, true);
}
function lay(hits, fly) {
  cards = hits.map((h, i) => { const c = card(h); c.e.style.zIndex = 3; return c; }); sit(); let from = [W + 40, H * .7];
  cards.forEach((c, i) => { const s = c.to, side = s.x + s.w / 2 > W / 2; c.x = side ? W + 30 : -s.w - 30; c.y = s.y + (phone() ? 90 : 60); c.w = s.w * .7; c.after = fly && !calm ? performance.now() + 160 + i * 170 : 0; });
  const loose = hits.length && hits.every(h => h.loose), n = hits.length; tell(says(thread.p), loose ? 'Nothing holds it well. These come closest.' : icons.length ? n + ' other films' : told++ < 2 ? 'Pull the line to the edge to keep it.' : n + ' other films');
}
function lift(c) { if (!thread) return; keepPast(); const h = c.h; const l = thread; take(c, h.move && l.kind === 'move' ? { ...lineOf({ p: h.line, d: h.len, w: h.w, n: h.n, kind: 'move' }), id: l.id, t: h.t } : l, h); }

/* ---- the edge: a line that is pulled there stays, small and alive ---- */
function icon(l, x, y) {
  const e = document.createElement('button'), u = unit(resample(l.p, 40)), z = 34, p = u.p.map(q => [27 - 2 + (q[0] - u.w / 2) * z, 27 - 2 + (q[1] - u.h / 2) * z]), g = el('svg', { viewBox: '0 0 50 50' }), dot = el('circle', { class: 'd', r: 4, 'stroke-width': 1.4 }); e.className = 'icon'; e.setAttribute('aria-label', 'Kept line. ' + says(l.p));
  g.append(el('path', { d: pen(p), class: 'u', 'stroke-width': 6.5 }), el('path', { d: pen(p), class: 'l', 'stroke-width': 3.6 }), dot); e.append(g); table.append(e); const k = { l, e, p, dot, x, y, to: { x, y } }; e._k = k; e.addEventListener('keydown', v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); recall(k); } }); return k;
}
function save() { try { localStorage.setItem('pullathread', JSON.stringify(icons.map(k => ({ kind: k.l.kind, p: k.l.p, d: k.l.d, w: k.l.w, n: k.l.n })))); } catch { /* this visit only */ } }
function park(l, c, x, y) { // returns true if it is new
  if (icons.some(k => k.l.id === l.id)) return false; if (x == null) { const q = hero && hero.h.line ? inTable(hero, along(hero.h.line, .5)) : [W / 2, H / 2]; x = q[0] - 27; y = q[1] - 27; }
  icons.push(icon(l, x, y)); const most = Math.max(3, Math.floor((H - 200) / 62)); while (icons.length > most) icons.shift().e.remove(); save(); sit(); return true;
}
function recall(k) { const best = movesLike(k.l)[0]; if (thread && thread.id === k.l.id) { tell(says(k.l.p), 'Drop it on any picture.'); return; } keepPast(); const go = h => { if (h) { cards.forEach(gone); cards = []; bring(h); take(hero, k.l, h); } else tell('Nothing here holds this line.'); }; if (k.l.kind === 'move') go(best); else { tell(says(k.l.p), 'Looking'); still(k.l).then(s => go(s[0] && asHit(k.l, s[0]))).catch(() => tell('The film did not load.')); } }
async function drop(k, c) { // where does this happen here?
  tell('Where is it here?', 'Looking'); const me = ++call; let h; try { h = await within(k.l, c.h.n); } catch { tell('The film did not load.'); return; } if (me !== call) return;
  if (!h) { tell('Not in this one.', 'Try it on another.'); c.e.animate([{ rotate: '0deg' }, { rotate: '-2deg' }, { rotate: '2deg' }, { rotate: '0deg' }], { duration: 260 }); return; }
  keepPast(); await take(c, k.l, h); if (h.loose && thread === k.l) hint.textContent = 'Only loosely here. The dashed line is a guess.';
}

/* ---- one finger ---- */
let drag = null;
const near = (c, x, y) => c.h.line && Math.min(...resample(c.h.line, 40).map(q => { const z = inTable(c, q); return Math.hypot(z[0] - x, z[1] - y); })) < 24;
const over_ = (x, y, not) => [...cards, hero].filter(c => c && c !== not).find(c => x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.w / c.ar);
const want = c => all().forEach(q => q.e.classList.toggle('want', q === c));
function held(l) { const u = unit(resample(l.p, 40)), g = el('g'); g.append(el('path', { d: pen(u.p), class: 'u' }), el('path', { d: pen(u.p), class: 'l' })); over.append(g); return { g, u }; }
function hold(q, x, y) { const e = clamp((x - (W - 130)) / 110, 0, 1), big = hero.w * span(hero.h.line) / hero.ar, z = big * (1 - e) * .85 + 40 * e; q.g.setAttribute('transform', `translate(${x - q.u.w * z / 2} ${y - q.u.h * z / 2}) scale(${z})`); q.g.children[0].setAttribute('stroke-width', 7 / z); q.g.children[1].setAttribute('stroke-width', 4 / z); q.edge = x > W - 62 || x < 26; }
table.addEventListener('pointerdown', e => {
  if (drag || e.target.closest('a') || e.button) return; const x = e.clientX, y = e.clientY, ic = e.target.closest('.icon'), cd = e.target.closest('.card'); idle = 0; stopDemo();
  if (ic) drag = { k: ic._k, dx: x - ic._k.x, dy: y - ic._k.y }; else if (cd) { const c = cd._c; if (c === hero) { if (thread && near(c, x, y)) drag = { line: held(thread) }; else drag = { ink: [{ x, y, t: e.timeStamp }], on: c }; } else drag = { c, dx: x - c.x, dy: y - c.y }; } else return;
  Object.assign(drag, { x0: x, y0: y, x, y, id: e.pointerId }); try { table.setPointerCapture(e.pointerId); } catch { /* fine */ } if (drag.line) { hold(drag.line, x, y); hero.g.style.opacity = .2; } if (drag.c) drag.c.e.classList.add('held'); if (drag.k) drag.k.e.classList.add('held'); e.preventDefault();
});
table.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const x = e.clientX, y = e.clientY; drag.x = x; drag.y = y; if (Math.hypot(x - drag.x0, y - drag.y0) > 7) drag.far = true;
  if (drag.ink) { for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) drag.ink.push({ x: q.clientX, y: q.clientY, t: q.timeStamp }); if (drag.far) wet(drag.ink); }
  else if (drag.line) { hold(drag.line, x, y); want(null); hint.textContent = drag.line.edge ? 'Let go to keep it.' : 'Pull the line to the edge to keep it.'; }
  else if (drag.c) { drag.c.x = x - drag.dx; drag.c.y = y - drag.dy; } else { drag.k.x = x - drag.dx; drag.k.y = y - drag.dy; if (drag.far) want(over_(x, y)); }
});
const wet = p => { if (!over._w) { over._w = [el('path', { class: 'u', 'stroke-width': 9 }), el('path', { class: 'l', 'stroke-width': 5 })]; over.append(...over._w); } const d = p ? 'M' + p.map(q => q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join('L') : ''; over._w.forEach(q => q.setAttribute('d', d)); };
function up(e, lost) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; want(null); wet(null);
  if (d.ink) { const s = span(d.ink.map(q => [q.x, q.y])); if (!lost && d.far && s > 34) { keepPast(); drawn(d.on, d.ink); } else if (!lost && thread) hint.textContent = 'Follow something else in it, or pull the line.'; }
  else if (d.line) { d.line.g.remove(); hero.g.style.opacity = 1; if (d.line.edge && !lost) { const fresh = park(thread, null, d.x - 27, d.y - 27); hint.textContent = fresh ? 'Kept. Drop it on any picture.' : 'Already kept. Drop it on any picture.'; } }
  else if (d.c) { const c = d.c; c.e.classList.remove('held'); if (lost) return; if (!d.far) lift(c); else if (c.x + c.w / 2 < 6 || c.x + c.w / 2 > W - 6) { cards = cards.filter(q => q !== c); gone(c); sit(); } else { const o = over_(d.x, d.y, c); if (o === hero) lift(c); else { c.kept = true; c.to = { x: c.x, y: c.y, w: c.to.w }; sit(); } } }
  else { const k = d.k; k.e.classList.remove('held'); if (lost) return; if (!d.far) return recall(k); if (d.x > W - 62) return; const o = over_(d.x, d.y); if (o) drop(k, o); else recall(k); }
}
table.addEventListener('pointerup', e => up(e)); table.addEventListener('pointercancel', e => up(e, true));
/* the finger followed something: take hold of what really moved there, or keep the drawing as it is */
function drawn(c, ink) {
  const k = c.ar / c.w, P = ink.map(q => ({ x: (q.x - c.x) * k, y: (q.y - c.y) * k, t: q.t })), q = resample(P.map(p => [p.x, p.y]), N); let best = null;
  for (const v of own(c.h.n)) { const r = resample(v.p, N); for (const z of [q, q.slice().reverse()]) { let d = 0; for (let i = 0; i < N; i++) d += Math.hypot(z[i][0] - r[i][0], z[i][1] - r[i][1]) / N; const need = v.w ? .17 : .1; if (d < need && (!best || d / need < best.d)) best = { v, d: d / need }; } }
  if (best) { const v = best.v, l = lineOf({ ...v, kind: 'move' }); l.t = v.t; take(c, l, { n: v.n, j: v.j, t: v.t, len: v.d, line: v.p, move: true, w: v.w }); return; }
  let l = resample(P.map(p => [p.x, p.y]), 72); for (let r = 0; r < 2; r++) l = l.map((v, i) => { const a = l[i - 1] || v, b = l[i + 1] || v; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; }); take(c, lineOf({ p: l, timed: even(P).pts, kind: 'line', n: c.h.n }));
}

/* ---- a new clip; and if nobody touches it, the line shows how ---- */
const START = [['tree', 'Follow the tree as it falls.'], ['seed', 'Follow the seed as it wakes.'], ['train', 'Follow the train.'], ['windmill', 'Follow one sail.'], ['ride', 'Follow the swinging seats.'], ['clock', 'Follow the hand of the clock.'], ['roundabout', 'Follow one of them round.'], ['drawing', 'Follow the hand.']]; let turn = 0, idle = 0, demo = 0;
function unstart() { document.querySelectorAll('.start').forEach(e => e.remove()); }
function stopDemo() { if (demo) { demo = 0; wet(null); } }
function fresh() {
  const [w, words] = START[turn++ % START.length], v = pool.find(q => q.w === w); if (thread) park(thread); thread = null; call++; cards.forEach(gone); cards = []; bring({ n: v.n, j: v.j, t: v.t, len: v.d, move: true }); sit(); hero.g.append(el('circle', { class: 'start', cx: v.p[0][0], cy: v.p[0][1], r: .05, 'stroke-width': .018 })); began = performance.now(); seq++; tell(words, ''); const me = ++idle * 1e6 + performance.now(); idle = me;
  if (turn === 1) setTimeout(async () => { if (idle !== me || thread) return; demo = me; const p = v.p.map(q => inTable(hero, q)), t0 = performance.now(); while (demo === me) { const u = clamp((performance.now() - t0) / 1300, 0, 1), k = Math.max(2, Math.ceil(u * 40)); wet(Array.from({ length: k }, (_, i) => { const q = along(p, Math.min(u, i / 39)); return { x: q[0], y: q[1] }; })); if (u === 1) break; await new Promise(requestAnimationFrame); } if (demo !== me) return; demo = 0; wet(null); drawn(hero, p.map((q, i) => ({ x: q[0], y: q[1], t: i * 90 }))); }, 5200);
}
$('#next').onclick = () => { if (!shots.length) return; keepPast(); fresh(); };
$('#undo').onclick = () => { const m = past.pop(); $('#undo').hidden = !past.length; if (!m) return; call++; idle = 0; stopDemo(); cards.forEach(gone); cards = []; thread = m.thread; bring(m.h); unstart(); if (thread) { lay(m.hits, false); } else sit(); tell(m.a, m.b); };
const size = () => { W = innerWidth; H = innerHeight; under.setAttribute('viewBox', `0 0 ${W} ${H}`); over.setAttribute('viewBox', `0 0 ${W} ${H}`); sit(); }; addEventListener('resize', size);
document.addEventListener('visibilitychange', () => { began = performance.now(); seq++; });
(async () => {
  const [s, m] = await Promise.all([raw('shots.json', 'json'), raw('moves.json', 'json')]); shots = s.map(q => ({ film: q[0], title: q[1], year: q[2], src: q[3], ar: q[4], pack: q[5], film0: q[6], still: q[7], moved: q[8] })); moves = m.map(q => prepMove({ n: q[0], j: q[1], t: q[2], d: q[3], p: q[4], w: q[5] })); pool = moves.filter(v => v.w);
  size(); try { for (const l of JSON.parse(localStorage.getItem('pullathread') || '[]')) if (shots[l.n] && l.p?.length > 1) icons.push(icon(lineOf(l), W, H / 2)); } catch { /* start clean */ }
  fresh(); requestAnimationFrame(frameAll); setTimeout(() => loadEdges().catch(() => {}), 2500);
})().catch(() => tell('The film did not load.', 'Please open this again.'));
if (location.hash === '#test') window.__t = { get s() { return { say: say.textContent, hint: hint.textContent, hero: hero && { x: hero.x, y: hero.y, w: hero.w, ar: hero.ar, n: hero.h.n, line: hero.h.line, move: hero.h.move, t: hero.v.currentTime, title: shots[hero.h.n].title }, cards: cards.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.w / c.ar, n: c.h.n, d: +(c.h.d ?? c.h.s).toFixed(2), what: c.h.w, move: !!c.h.move, on: !!c.on, rs: c.v.readyState, t: c.v.currentTime })), icons: icons.map(k => ({ x: k.x, y: k.y })), W, H, have: have.size }; }, own: n => own(n).map(v => v.p) };
}

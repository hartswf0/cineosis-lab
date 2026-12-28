"use strict";
{
/* ---- what is on the table ----
   A card is a film or a photo, from the archive or yours; the table treats them the same.
   A line is a thing of its own: it came from a picture, but it can leave it, wait on the shelf, and be laid on another.
   All places inside a picture are in picture heights. */
const $ = q => document.querySelector(q), NS = 'http://www.w3.org/2000/svg', wait = ms => new Promise(r => setTimeout(r, ms)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const table = $('#table'), under = $('#under'), over = $('#over'), src = $('#src'), strip = $('#strip'), shelf = $('#shelf'), add = $('#add'), file = $('#file'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, a = {}) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], along = (p, u) => { const i = clamp(u, 0, 1) * (p.length - 1), a = Math.min(p.length - 2, Math.floor(i)); return mix(p[a], p[a + 1], i - a); };
const pen = (l, u = 1) => { let p = l; if (u < 1) { const n = Math.max(1, Math.floor(u * (l.length - 1)) + 1); p = l.slice(0, n).concat([along(l, u)]); } return 'M' + p.map(q => q[0].toFixed(3) + ' ' + q[1].toFixed(3)).join('L'); };
const sixteen = p => p.length === N ? p : Array.from({ length: N }, (_, i) => along(p, i / (N - 1)));
const buzz = n => { try { navigator.vibrate?.(n); } catch { /* no buzz here */ } };
const raw = async (u, how, tries = 3) => { for (;;) try { const r = await fetch(u); if (!r.ok) throw 0; return await r[how](); } catch (e) { if (!--tries) throw e; await wait(500); } };
const PARTS = 24, FAR = .62, FAINT = .56, MINE = 1e6;
let W = 0, H = 0, safe = 0, shots = [], moves = [], pool = [], hero = null, cards = [], thread = null, icons = [], past = [], turnNo = 0, drag = null, reading = null, eyesOn = null;
const mineOf = n => shots[n]?.mine, isMine = n => n >= MINE;

/* ---- films: one small file holds a few films and their stills ---- */
const packs = new Map(), urls = new Map();
const pack = p => { if (!packs.has(p)) packs.set(p, raw('v/' + String(p).padStart(3, '0') + '.mp4', 'arrayBuffer').catch(e => { packs.delete(p); throw e; })); return packs.get(p); };
async function bit(n, at, type) { const k = n + '.' + at[0]; if (!urls.has(k)) { const b = await pack(shots[n].pack); if (!urls.has(k)) urls.set(k, URL.createObjectURL(new Blob([new Uint8Array(b, at[0], at[1])], { type }))); } return urls.get(k); }
const film = async n => { const o = mineOf(n); return o ? o.kind === 'film' ? o.url : null : bit(n, shots[n].film0, 'video/mp4'); };
const picture = async h => { const o = mineOf(h.n); return o ? o.kind === 'photo' ? o.url : null : bit(h.n, (h.move ? shots[h.n].moved : shots[h.n].still)[h.j] || shots[h.n].still[0], 'image/webp'); };

/* ---- finding ---- */
const crew = Array.from({ length: clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4) }, () => { const w = { w: new Worker('worker.js') }; w.w.onmessage = e => heard(e.data); return w; });
const have = new Set(); let job = 0, open = null, loading = null;
function heard(m) { if ('ready' in m) { have.add(m.ready); if (open) ask(m.ready); return; } if (open && m.id === open.id) { open.hits.push(...m.hits); if (/^Looking/.test(words()[1])) $('#hint').textContent = 'Looking through ' + Math.round(shots.filter(q => q && !q.mine).length * (open.done + 1) / PARTS).toLocaleString('en') + ' clips'; if (++open.done === PARTS) { open.end(open.hits); open = null; } } }
const ask = k => crew[k % crew.length].w.postMessage({ id: open.id, k, line: open.line });
function loadEdges() { return loading ||= (async () => { let k = 0; const one = async () => { while (k < PARTS) { const n = k++; crew[n % crew.length].w.postMessage({ k: n, part: await raw('a/' + String(n).padStart(2, '0') + '.json', 'json') }); } }; await Promise.all([one(), one(), one()]); })().catch(e => { loading = null; throw e; }); }
function edges(line) { if (open) open.end([]); return new Promise((end, no) => { open = { id: ++job, line, hits: [], done: 0, end }; [...have].forEach(ask); loadEdges().catch(no); }); }
const prepMove = v => { v.a = shape(resample(v.p, N)); v.b = shape(sixteen(v.p)); v.sp = span(v.p); v.lean = {}; return v; };
/* a line made from a movement that was seen, or from a drawing or a photo */
const lineOf = o => ({ kind: o.kind, p: o.p, d: o.d || 2, w: o.w || 0, n: o.n, t: o.t, times: o.times, cam: o.cam, a: shape(resample(o.p, N)), b: shape(sixteen(o.timed || o.p)), lean: {}, id: ++turnNo });
const hitOf = (v, d = 0) => ({ move: true, n: v.n, j: v.j, t: v.t, d, len: v.d, line: v.p, times: v.times, cam: v.cam, w: v.w, loose: d > FAR });
function movesLike(l, only) { // the movements checked by eye, and yours; the rest have to be closer
  const best = new Map(), home = l.n == null ? '' : shots[l.n]?.film;
  for (const v of moves) { if (only != null ? v.n !== only : shots[v.n].film === home || l.w && v.w === l.w) continue; if (only == null && !v.w && v.sp < .2) continue;
    const d = nearness(l, v) - .12 * Math.min(.5, v.sp) + (v.w || only != null ? 0 : .3), k = v.w || shots[v.n].film; if (!best.has(k) || best.get(k).d > d) best.set(k, hitOf(v, d)); }
  return [...best.values()].sort((a, b) => a.d - b.d);
}
const asHit = (l, r) => ({ n: r.n, j: r.j, t: r.t, s: r.s, len: 2.2, line: unit(l.p).p.map(q => [q[0] * r.k + r.x + 1 / 120, q[1] * r.k + r.y + 1 / 120]), loose: r.s < FAINT });
const still = l => l.shapes ||= edges(resample(l.p, 72)).then(h => h.sort((a, b) => b.s - a.s)).catch(e => { l.shapes = null; throw e; });
const yours = async (l, only) => (await Promise.all(icons.filter(k => k.o?.cells && (only == null || k.o.n === only)).map(async ({ o }) => { const r = await Own.ask('find', { cells: o.cells, w: o.w, p: resample(l.p, 72) }); return r && { n: o.n, j: 0, t: o.at || 0, ...r }; }))).filter(Boolean);
/* a line found in a picture is laid on the edge that is really there; where there is none to lie on, that picture is no answer */
async function snug(h) {
  if (h.snug || mineOf(h.n)) return h; h.snug = true; try { const im = new Image(); im.src = await picture(h); await im.decode(); const g = Own.pic(im, im.naturalWidth, im.naturalHeight), r = await Own.ask('snap', { ...g, p: h.line }); if (r) { h.line = r.p; h.got = r.got; h.s += (r.got - .45) * .5; } else h.got = 0; } catch { h.got = .3; } return h;
}
const once = L => { const f = new Set(); return L.filter(h => !f.has(shots[h.n].film) && f.add(shots[h.n].film)); };
async function like(l, skip, most, early) {
  const other = h => shots[h.n].film !== shots[skip].film; let m = once(movesLike(l).filter(other));
  if (l.kind === 'move') { const good = m.filter(h => !h.loose).slice(0, most); return good.length >= 3 ? good : m.slice(0, Math.max(3, good.length)); }
  if (early) { const q = m.filter(h => h.d < .34).slice(0, 2); if (q.length) early(q); }
  let s = once((await Promise.all([still(l), yours(l)])).flat().sort((a, b) => b.s - a.s).map(h => asHit(l, h)).filter(other)); m = m.filter(h => h.d < .34).slice(0, 2);
  const near = s.slice(0, most + 5); await Promise.all(near.map(snug)); s = near.sort((a, b) => b.s - a.s); const sure = s.filter(h => !h.loose && (h.got ?? 1) > .3);
  const f = new Set(sure.slice(0, most).map(h => shots[h.n].film)); m = m.filter(h => !f.has(shots[h.n].film)); const a = sure.slice(0, Math.max(most - m.length, 3)), out = []; while (out.length < most && (a.length || m.length)) { if (a.length) out.push(a.shift()); if (out.length % 3 === 2 && m.length || !a.length && m.length) out.push(m.shift()); } // still, still, moving
  return out.length >= 3 ? out.slice(0, most) : s.slice(0, 4);
}
/* every photo of yours gets read, also those that only lie on the shelf */
async function known(o) { if (o.kind === 'photo' && !o.cells) { const r = await Own.read(o); if (r) { o.cells = r.cells; o.w = r.w; o.lines = r.lines; Own.save(o); } } return o; }
/* where does this line happen in one film, or one photo? */
async function within(l, n) {
  const o = mineOf(n); if (o) await known(o); if (o?.kind === 'film' && eyesOn === o.key) { const more = await Own.ask('ways', { key: o.key }); if (more) learn(o, more, 24); }
  if (l.kind !== 'move' && o?.kind !== 'film') { const q = o ? (await yours(l, n))[0] : (await still(l)).find(h => h.n === n), e = q && await snug(asHit(l, q)); if (e && !e.loose && (e.got ?? 1) > .3) return e; if (o) return e || null; }
  const top = movesLike({ ...l, n: null, w: 0 }, n)[0]; if (top) top.loose = top.d > .75; if (top && !top.loose) return top;
  return top && top.d < 1.05 ? top : null;
}
/* say what a line does, plainly; a movement is said as one */
const GOES = { up: 'It rises.', down: 'It drops.', left: 'It runs left.', right: 'It runs right.', 'up and left': 'It climbs to the left.', 'up and right': 'It climbs to the right.', 'down and left': 'It slides down to the left.', 'down and right': 'It slides down to the right.' };
const told_ = l => { const a = says(l.p); if (l.kind !== 'move') return a === 'Left.' || a === 'Right.' ? 'A level line.' : /^Straight/.test(a) ? 'An upright line.' : a; if (/^Round/.test(a)) return a.replace('Round', 'It goes round'); const k = a.replace(/^Straight /, '').replace('.', '').toLowerCase(); return GOES[k] || { 'down, and back': 'It drops and comes back up.', 'up, and back': 'It rises and falls.', 'left, and back': 'It goes left and comes back.', 'right, and back': 'It goes right and comes back.', 'down, then up': 'It drops, then rises.', 'up, then down': 'It rises, then falls.' }[k] || 'It goes ' + k + '.'; };
function says(p) {
  const q = resample(p, 9), a = q.slice(1).map((v, i) => Math.atan2(v[1] - q[i][1], v[0] - q[i][0])); let t = 0, wob = 0; for (let i = 1; i < a.length; i++) { let z = a[i] - a[i - 1]; while (z > Math.PI) z -= 2 * Math.PI; while (z < -Math.PI) z += 2 * Math.PI; t += z; wob += Math.abs(z); }
  if (Math.abs(t) > 3.8) return t > 0 ? 'Round, clockwise.' : 'Round, the other way.';
  const way = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], X = Math.abs(x), Y = Math.abs(y), h = x > 0 ? 'right' : 'left', w = y > 0 ? 'down' : 'up'; return X > 2.4 * Y ? h : Y > 2.4 * X ? w : w + ' and ' + h; };
  const s = way(q[0], q[3]), e = way(q[5], q[8]), cap = x => x[0].toUpperCase() + x.slice(1), opp = { right: 'left', left: 'right', up: 'down', down: 'up' }; if (opp[s] === e) return cap(s) + ', and back.'; return s === e ? (/^(up|down)$/.test(s) ? 'Straight ' + s + '.' : cap(s) + '.') : cap(s) + ', then ' + (e.split(' and ').filter(x => !s.split(' and ').includes(x))[0] || e) + '.';
}

/* ---- cards ---- */
const pxOf = c => c.w / c.ar;
function card(h) {
  const e = document.createElement('button'), g = el('svg', { viewBox: `0 0 ${shots[h.n].ar} 1`, preserveAspectRatio: 'none' }), o = mineOf(h.n), photo = o?.kind === 'photo'; e.className = 'card';
  const v = photo ? null : document.createElement('video'); if (v) { v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; e.append(v); } e.append(g); if (o) { const b = document.createElement('b'); b.textContent = 'Yours'; e.append(b); }
  const c = { h, e, v, g, x: 0, y: 0, w: 100, vx: 0, vy: 0, vw: 0, tilt: 0, ar: shots[h.n].ar, to: { x: 0, y: 0, w: 100 }, seq: -1, draw: 1, born: performance.now() }; e._c = c; e.setAttribute('aria-label', o ? 'Yours' : shots[h.n].title);
  e.addEventListener('keydown', k => { if (k.key !== 'Enter' && k.key !== ' ') return; k.preventDefault(); if (c !== hero) lift(c); else if (!thread) { const m = own(c.h.n)[0]; if (m) take(c, lineOf({ ...m, kind: 'move' }), hitOf(m)); } });
  picture(h).then(u => { if (u) { e.style.backgroundImage = `url(${u})`; if (!h.move && h.line && !o) { const im = new Image(); im.src = u; im.decode().then(() => { c.lit = glow(im); }).catch(() => {}); } } else if (o) e.style.backgroundImage = `url(${o.thumbUrl})`, e.style.backgroundSize = 'cover'; }).catch(() => {});
  c.ready = v ? new Promise(r => film(h.n).then(u => { v.src = u; v.onloadeddata = () => { c.on = true; r(true); }; v.onerror = () => r(false); v.load(); const tick = () => v.requestVideoFrameCallback((_, m) => { c.mt = m.mediaTime; if (!c.out) tick(); }); if (v.requestVideoFrameCallback) tick(); }).catch(() => r(false))) : Promise.resolve(true);
  src.before(e); ink(c); return c;
}
function ink(c, line = c.h.line, grow) { // the line inside a picture
  c.g.replaceChildren(); c.dot = null; c.path = null; c.g.classList.toggle('loose', !!c.h.loose); c.g.style.opacity = 1; const big = c === hero, thin = q => ({ 'vector-effect': 'non-scaling-stroke', ...q }); c.k = el('g'); c.g.append(c.k);
  if (big) for (const m of c.maybe || []) for (const q of ['mu', 'm']) c.k.append(el('path', thin({ d: pen(m.p), class: q, 'stroke-width': q === 'mu' ? 4.5 : 2 })));
  if (!line) return; c.path = ['u', 'l'].map(q => el('path', thin({ d: pen(line, grow ? 0 : 1), class: q, 'stroke-width': (q === 'u' ? 8.4 : 4.8) * (big ? 1 : .62) }))); c.draw = grow ? 0 : 1; c.dot = el('circle', { class: 'd' }); c.holes = [line[0], line.at(-1)].map(q => el('path', thin({ d: `M${q[0]} ${q[1]}h.0001`, class: 'u', 'stroke-width': big ? 14 : 9 }))); c.k.append(...(big ? c.holes.slice(1) : c.holes), ...c.path, c.dot); c.dotAt = 0;
}
const own = n => moves.filter(v => v.n === n).sort((a, b) => (b.w ? 1 : 0) - (a.w ? 1 : 0) || (b.score || b.sp) - (a.score || a.sp));
function gone(c, late = 0) { // leaves the table; does not blink out
  if (c.out) return; c.out = true; const { e, v } = c; if (v) v.pause(); const end = () => { if (v) { v.removeAttribute('src'); v.load(); } e.remove(); }; if (calm) return end(); e.style.pointerEvents = 'none'; const t = e.style.transform; e.animate([{ transform: t, opacity: 1 }, { transform: t + ' scale(.82)', opacity: 0 }], { duration: 200, delay: late, easing: 'cubic-bezier(.4,0,1,.7)', fill: 'both' }).onfinish = end; setTimeout(end, late + 600);
}

/* ---- where things sit: the big one, and the others along the way the thread runs ---- */
const phone = () => W < 760, MOST = () => phone() ? 5 : 7, longFilm = () => { const o = hero && mineOf(hero.h.n); return o?.kind === 'film' && o.dur > 3.4; };
let roll = 0, wordsY = 0;
/* hang the pictures in rows, whole width, in whichever way makes them biggest; every second row runs back the other way so that the thread never doubles over */
function rows(L, x, y, w, h) {
  const g = 12, n = L.length; let best = null; const go = (i, R) => { if (i === n) { const H0 = R.map(r => Math.min(170, (w - g * (r.length - 1)) / r.reduce((a, c) => a + c.ar, 0))), tot = H0.reduce((a, b) => a + b, 0), z = Math.min(1, (h - g * (R.length - 1)) / tot); if (z <= 0) return; const Z = H0.map(q => q * z), area = R.reduce((a, r, k) => a + Z[k] ** 2 * r.reduce((b, c) => b + c.ar, 0), 0) * (Math.min(...Z) < 52 ? .7 : 1); if (!best || area > best.area) best = { area, R, Z }; return; } for (let m = 1; m <= Math.min(3, n - i) && R.length < 4; m++) go(i + m, [...R, L.slice(i, i + m)]); }; go(0, []); if (!best) return null;
  best.put = () => { const { R, Z } = best, used = Z.reduce((a, b) => a + b, 0), vg = R.length > 1 ? Math.min(26, (h - used) / (R.length - 1)) : 0; let yy = y + Math.max(0, h - used - vg * (R.length - 1)) / 2; R.forEach((r, k) => { const q = k % 2 ? [...r].reverse() : r, W0 = r.reduce((a, c) => a + c.ar, 0) * Z[k], free = w - W0, hg = r.length > 1 ? Math.min(44, free / (r.length - 1)) : 0; let xx = x + (free - hg * (r.length - 1)) * (r.length > 1 || R.length === 1 ? .5 : k % 2 ? .25 : .75); for (const c of q) { c.slot = { x: xx, y: yy, w: c.ar * Z[k] }; xx += c.ar * Z[k] + hg; } yy += Z[k] + vg; }); }; return best;
}
function sit() {
  if (!hero) return; const n = cards.length, top = 54, sub = longFilm() ? 42 : 20;
  if (phone()) {
    wordsY = H - safe - 72 - 58; const w = W, end = wordsY - 8, A = end - top, tall = hero.ar < .95, set = (hw, x) => { hero.to = { x: x ?? (w - hw) / 2, y: top, w: hw }; };
    if (!n) { const hw = Math.min(w - 20, (A - sub - 8) * hero.ar), hh = hw / hero.ar; set(hw); hero.to.y = top + Math.max(0, (A - hh - sub) * .4); }
    else if (tall) { // a phone picture stands on the left; the others go down its side and under it
      let best = null; for (let f = .46; f < .64; f += .03) for (let k = Math.min(n, 2); k <= Math.min(n, 4); k++) { const hw = Math.min(w * f, (A * (k < n ? .74 : .95) - sub) * hero.ar), hh = hw / hero.ar + sub, col = cards.slice(0, k), cw = w - hw - 10 - 14 - 10, g = 12, tot = col.reduce((a, c) => a + cw / c.ar, 0), z = Math.min(1, (hh - g * (k - 1)) / tot), low = k < n ? rows(cards.slice(k), 10, top + hh + 12, w - 20, end - top - hh - 12) : { area: 0 }; if (!low) continue; const area = col.reduce((a, c) => a + (cw * z) ** 2 / c.ar, 0) + low.area + hw * hw / hero.ar * .8; if (!best || area > best.area) best = { area, hw, hh, col, cw, z, g, low, tot }; }
      const { hw, hh, col, cw, z, low, tot } = best; set(hw, 10); const g = col.length > 1 ? Math.min(34, (hh - tot * z) / (col.length - 1)) : 0; let y = top + (hh - tot * z - g * (col.length - 1)) / 2; const x0 = 10 + hw + 14; col.forEach((c, i) => { c.slot = { x: x0 + (cw - cw * z) * (i % 2 ? .8 : .2), y, w: cw * z }; y += cw * z / c.ar + g; }); low.put?.();
    } else {
      let best = null; for (const f of [.36, .4, .44, .48]) { const hw = Math.min(w - 20, A * f * hero.ar), y0 = top + hw / hero.ar + sub + 8, low = rows(cards, 10, y0, w - 20, end - y0); if (low && (!best || low.area + hw * hw / hero.ar * .8 > best.area)) best = { hw, low, area: low.area + hw * hw / hero.ar * .8 }; } set(best.hw); best.low.put();
    }
  } else {
    const w = W - 74, foot = 96, h = H - top - foot; wordsY = H - 88; const hw = Math.min(w * (n ? .43 : .56), h * (n ? .6 : .82) * hero.ar), hh = hw / hero.ar; hero.to = { x: (w - hw) / 2, y: top + (h - hh - sub) * (n === 7 ? .2 : .4), w: hw };
    const S = [[.86, .16], [.87, .5], [.83, .85], [.5, .93], [.17, .85], [.13, .5], [.14, .16]], use = n === 7 ? [0, 1, 2, 3, 4, 5, 6] : n === 6 ? [0, 1, 2, 4, 5, 6] : n === 5 ? [0, 1, 2, 4, 5] : n === 4 ? [0, 2, 4, 6] : [0, 2, 4];
    cards.forEach((c, i) => { const s = S[use[i % use.length]], cw = Math.min(w * (i % 2 ? .19 : .165), h * .25 * c.ar); c.slot = { x: clamp(w * s[0] - cw / 2, 12, w - cw - 12), y: clamp(top + h * s[1] - cw / c.ar / 2, top, H - 22 - cw / c.ar), w: cw }; });
    if (n === 7) { const c = cards[3], y = hero.to.y + hh + sub + 10, z = Math.min(c.slot.w, Math.max(60, wordsY - 8 - y) * c.ar); c.slot = { x: (w - z) / 2, y, w: z }; }
  }
  for (const c of cards) if (!c.kept) c.to = { ...c.slot }; else { c.to.w = c.slot.w; c.to.x = clamp(c.to.x, 4, W - c.to.w - 4); c.to.y = clamp(c.to.y, top, wordsY - c.to.w / c.ar); }
  $('#words').style.transform = `translateY(${wordsY}px)`; shelve(); paper(); band();
}
function shelve() { // the shelf: under the thumb on a phone, down the side on a big screen
  const w0 = add.offsetWidth; shelf.style.display = phone() ? '' : 'none'; if (phone()) { const x0 = 12 + w0 + 12, room = W - x0 - 10, all = icons.length * 62 - 10; roll = clamp(roll, Math.min(0, room - all), 0); icons.forEach((k, i) => k.to = { x: x0 + i * 62 + roll, y: H - safe - 64 }); add.style.transform = `translate(12px,${H - safe - 64}px)`; }
  else { icons.forEach((k, i) => k.to = { x: W - 66, y: 60 + i * 62 }); add.style.transform = `translate(${W - w0 - 14}px,${H - 66}px)`; }
}
function paper() { // squared paper that swells a little under the big picture
  const g = $('#grid'), d = Math.min(2, devicePixelRatio || 1), x = g.getContext('2d'); g.width = W * d; g.height = H * d; x.scale(d, d); x.strokeStyle = '#e3ecfb'; x.lineWidth = 1; const cx = hero.to.x + hero.to.w / 2, cy = hero.to.y + hero.to.w / hero.ar / 2, R = Math.max(hero.to.w, hero.to.w / hero.ar) * .8;
  const at = (a, b) => { const u = a - cx, v = b - cy, q = Math.exp(-(u * u + v * v) / (R * R)) * .32; return [a + u * q, b + v * q]; };
  for (let a = -20; a < W + 40; a += 22) { x.beginPath(); for (let b = -10; b < H + 20; b += 14) x.lineTo(...at(a, b)); x.stroke(); } for (let b = -20; b < H + 40; b += 22) { x.beginPath(); for (let a = -10; a < W + 20; a += 14) x.lineTo(...at(a, b)); x.stroke(); }
}

/* ---- one clock: every film does its movement at the same time ---- */
let began = performance.now(), beat = 0, seq = 0, before = performance.now(); const GO = () => clamp(thread ? thread.d : hero && hero.h.len || 2.4, 1.6, 3.1), REST = .7, HOLD = 1;
const restart = () => { began = performance.now(); seq++; };
function melt(c) { if (calm || c.melt || c.v.readyState < 2 || c.v.style.visibility) return; const m = document.createElement('canvas'), k = Math.min(1, c.w * Math.min(2, devicePixelRatio || 1) / c.v.videoWidth); m.width = Math.max(2, c.v.videoWidth * k); m.height = Math.max(2, c.v.videoHeight * k); try { m.getContext('2d').drawImage(c.v, 0, 0, m.width, m.height); } catch { return; } c.v.after(m); c.melt = m; c.melting = false; }
const now0 = () => performance.now();
function play(c, u, now) { // the dot only ever stands where the picture on show has the thing: while a film winds back, the dot is away
  const { h, v } = c; if (!v || !c.on || c.busy) return u; const len = h.len || 2.4, mv = h.move || !h.line, lead = mv ? 0 : HOLD;
  if (c.seq !== seq && now >= (c.lag || 0)) { if (c.run && c.seq >= 0) melt(c); c.seq = seq; c.run = false; try { v.pause(); if (Math.abs(v.currentTime - h.t) > .02) { c.late = now0(); v.currentTime = h.t; } } catch { /* not ready */ } }
  if (!c.run && now >= lead) { c.run = true; v.playbackRate = clamp(mv ? len / GO() : 1, .4, 2); v.play().catch(() => {}); if (c === hero && mv && !c.eyed && !reading) eye(c); }
  if (!mv && c.run && !h.checked && !v.paused) dark(c); const at = c.mt ?? v.currentTime; if (c.run && v.currentTime >= h.t + len) v.pause(); if (c.late && !v.seeking && (Math.abs(at - h.t) < .12 || now0() - c.late > 900)) c.late = 0; if (!c.late && c.melt && !c.melting) { c.melting = true; const m = c.melt; m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, fill: 'forwards' }).onfinish = () => { m.remove(); if (c.melt === m) c.melt = null; }; } return mv ? c.late ? 0 : clamp((at - h.t) / len, 0, 1) : u;
}
/* some shots fade out soon after the picture that was found: stop those before the dark */
const peep = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); peep.canvas.width = peep.canvas.height = 6;
let grid6 = null; const glow = q => { peep.drawImage(q, 0, 0, 6, 6); const p = grid6 = peep.getImageData(0, 0, 6, 6).data; let m = 0; for (let i = 0; i < 144; i += 4) m += p[i] + p[i + 1] + p[i + 2]; return m / 108; };
function dark(c) { const t = performance.now(); if (c.lit == null || t - (c.peeped || 0) < 110) return; c.peeped = t; try { const m = glow(c.v), was = c.six; c.six = grid6; let cut = 0; if (was && c.sixAt < c.v.currentTime) for (let i = 0; i < 144; i++) if (i % 4 < 3) cut += Math.abs(was[i] - grid6[i]) / 108; c.sixAt = c.v.currentTime; if (cut < 27 && m > c.lit * .6 - 1 && m < c.lit * 1.9 + 30) return; c.six = null; const len = c.v.currentTime - c.h.t - .22; c.v.pause(); if (len < .15) { c.h.checked = true; c.v.style.visibility = 'hidden'; } else { c.h.len = len; c.v.currentTime = c.h.t + len; } } catch { /* leave it */ } }
/* the eyes go quietly along with whatever film is big, so that anything in it can be touched */
function eye(c) { c.eyed = true; const key = keyOf(c); if (eyesOn === key && isMine(c.h.n)) return; eyesOn = key; Own.watch({ key, ar: c.ar }, c.v, { from: c.h.t, to: c.h.t + c.h.len, quiet: true, early: false }); }
const keyOf = c => mineOf(c.h.n)?.key ?? 'film' + c.h.n + '.' + c.h.t;
const all = () => hero ? [hero, ...cards] : cards;
const whenIn = (h, u) => { if (!h.times) return u; const t = u * h.len, T = h.times; let a = 0, b = T.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T[m] <= t) a = m; else b = m; } return (a + clamp((t - T[a]) / (T[b] - T[a] || 1), 0, 1)) / (T.length - 1); };
const ease = (c, k, to, dt, s, z) => { const v = 'v' + k; c[v] += (s * (to - c[k]) - z * c[v]) * dt; c[k] += c[v] * dt; };
const still0 = [1, 0, 0, 0], through = (M, p) => [M[0] * p[0] - M[1] * p[1] + M[2], M[1] * p[0] + M[0] * p[1] + M[3]];
function frameAll(t) {
  requestAnimationFrame(frameAll); if (!hero) return; let dt = Math.min(.05, (t - before) / 1000); before = t; let now = (t - began) / 1000; const go = GO(); if (now > go + REST) { began = t; now = 0; seq++; } beat = clamp(now / go, 0, 1);
  for (const c of all()) {
    const held = drag?.c === c && drag.far, waiting = t < (c.after || 0);
    if (calm) { if (!held) { c.x = c.to.x; c.y = c.to.y; } c.w = c.to.w; } else if (!waiting) for (let s = 0, n = Math.max(1, Math.ceil(dt * 120)); s < n; s++) { const q = dt / n; if (!held) { ease(c, 'x', c.to.x, q, 190, 23); ease(c, 'y', c.to.y, q, 190, 23); } ease(c, 'w', c.to.w * (held ? 1.05 : 1), q, 210, 25); }
    c.tilt += ((held ? clamp((drag.speed || 0) * .011, -6, 6) : clamp(-c.vx * .0022, -3, 3)) - c.tilt) * Math.min(1, dt * 12); if (calm) c.tilt = 0; if (held) drag.speed *= .86;
    if (Math.abs((c.sw || 0) - c.w) > .15) { c.sw = c.w; c.e.style.width = c.w.toFixed(1) + 'px'; c.e.style.height = pxOf(c).toFixed(1) + 'px'; if (c.dot) c.dotAt = 0; }
    c.e.style.transform = `translate(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px)` + (Math.abs(c.tilt) > .05 ? ` rotate(${c.tilt.toFixed(2)}deg)` : '');
    const u = play(c, beat, now), h = c.h; c.M = still0;
    if (c.path && c.draw < 1 && !waiting && Math.abs(c.to.w - c.w) < c.to.w * .4) { c.draw = calm ? 1 : Math.min(1, c.draw + dt * 2.2); const d = pen(h.line, c.draw < 1 ? 1 - (1 - c.draw) ** 2 : 1); c.path.forEach(p => p.setAttribute('d', d)); }
    if (c.dot) { const f = h.move ? whenIn(h, u) : beat; if (h.cam) { const i = f * (h.cam.length - 1), a = Math.min(h.cam.length - 2, Math.floor(i)); c.M = h.cam[a].map((v, z) => v + (h.cam[a + 1][z] - v) * (i - a)); const M = c.M; c.k.setAttribute('transform', `matrix(${M[0]} ${M[1]} ${-M[1]} ${M[0]} ${M[2]} ${M[3]})`); }
      const q = along(h.line, f); c.dot.setAttribute('cx', q[0].toFixed(4)); c.dot.setAttribute('cy', q[1].toFixed(4)); { const a = c.draw < 1 || c.late && (h.move || !h.line) ? 0 : 1; c.da = clamp((c.da ?? 0) + (a ? dt * 9 : -dt * 14), 0, 1); if (!a && c.late) { const p = c.dotP || q; c.dot.setAttribute('cx', p[0].toFixed(4)); c.dot.setAttribute('cy', p[1].toFixed(4)); } else c.dotP = q; c.dot.style.opacity = c.da; } if (!c.dotAt) { const px = c === hero ? 7.6 : 4.8; c.dot.setAttribute('r', px / pxOf(c)); c.dot.setAttribute('stroke-width', (c === hero ? 2.1 : 1.5) / pxOf(c)); c.dotAt = 1; }
      if (!h.move && c.v) c.g.style.opacity = now < HOLD ? 1 : Math.max(.55, 1 - (now - HOLD) * 2); }
  }
  for (const k of icons) { if (drag?.k !== k || !drag.up) { if (calm) { k.x = k.to.x; k.y = k.to.y; } else if (t >= (k.after || 0)) for (let s = 0; s < 3; s++) { ease(k, 'x', k.to.x, dt / 3, 260, 27); ease(k, 'y', k.to.y, dt / 3, 260, 27); } } { const f = phone() && !(drag?.k === k && drag.up) ? clamp((k.x - 34) / 34, 0, 1) : 1; if (f !== k.f) { k.f = f; k.e.style.opacity = f; k.e.style.pointerEvents = f < .4 ? 'none' : ''; } } k.e.style.transform = `translate(${k.x.toFixed(1)}px,${k.y.toFixed(1)}px)` + (drag?.k === k && drag.up ? ' scale(1.14)' : ''); if (k.dot) { const q = along(k.p, beat); k.dot.setAttribute('cx', q[0]); k.dot.setAttribute('cy', q[1]); } }
  const y = hero.y + pxOf(hero) + 5; src.style.transform = `translate(${hero.x + 4}px,${y}px)`; src.style.maxWidth = hero.w - 8 + 'px'; src.style.opacity = strip.style.opacity = clamp(1 - Math.abs(hero.to.w - hero.w) / hero.to.w * 6 - Math.abs(hero.to.y - hero.y) / 60, 0, 1); if (strip.o) { strip.style.transform = `translate(${hero.x}px,${y + 1}px)`; strip.style.width = hero.w + 'px'; if (hero.v) strip.now.style.left = (hero.mt ?? hero.v.currentTime) / strip.o.dur * 100 + '%'; } sew(t);
}
/* the thread goes under the table between pictures, and comes up through each as its line */
const inTable = (c, p) => { const q = through(c.M || still0, p), k = c.w / c.ar; return [c.x + q[0] * k, c.y + q[1] * k]; }, unitTo = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
const seams = [];
function sew(t) {
  const L = thread && hero.h.line && !(drag && drag.line) ? [hero, ...cards.filter(c => t >= (c.after || 0) && c.h.line)] : []; const need = Math.max(0, L.length - 1);
  while (seams.length < need) { const a = el('path', { class: 'u', 'stroke-width': 5.2 }), b = el('path', { class: 'l', 'stroke-width': 3 }); under.append(a, b); seams.push([a, b]); }
  seams.forEach((s, i) => { let d = ''; if (i < need) { const A = L[i], B = L[i + 1], p = A.h.line, q = B.h.line, back = Math.max(1, p.length >> 4), a = inTable(A, p.at(-1)), b = inTable(B, q[0]), u = unitTo(p.at(-1 - 3 * back) || p[0], p.at(-1)), v = unitTo(q[0], q[3 * Math.max(1, q.length >> 4)] || q.at(-1)), far = Math.hypot(a[0] - b[0], a[1] - b[1]), r = Math.min(90, far * .34), g = unitTo(a, b), lean = z => { const x = z[0] * .45 + g[0] * .75, y = z[1] * .45 + g[1] * .75, n = Math.hypot(x, y) || 1; return [x / n, y / n]; }, U = lean(u), V = lean(v); d = `M${a}C${a[0] + U[0] * r} ${a[1] + U[1] * r} ${b[0] - V[0] * r} ${b[1] - V[1] * r} ${b}`; } if (s.d !== d) { s.d = d; s.forEach(e => e.setAttribute('d', d)); } });
}

/* ---- laying a line on a film, and what comes ---- */
let told = 0; const tell = (a, b = '') => { if (a != null) $('#say').textContent = a; $('#hint').textContent = b; }, words = () => [$('#say').textContent, $('#hint').textContent];
const down = () => phone() ? 'Pull the line down to keep it.' : 'Pull the line to the edge to keep it.';
const memo = () => hero && { h: hero.h, thread, maybe: hero.maybe, hits: cards.map(c => c.h), a: thread ? told_(thread) : words()[0] };
const keepPast = () => { if (reading) return; const m = memo(); if (m) past.push(m); if (past.length > 30) past.shift(); $('#undo').hidden = !past.length; };
function credit() { const o = mineOf(hero.h.n), s = shots[hero.h.n]; src.style.display = longFilm() ? 'none' : ''; src.textContent = o ? 'Yours. Only on this device.' : s.title + (s.year ? ', ' + s.year : ''); if (!o && /^https?:/.test(s.src)) { src.href = s.src; src.style.pointerEvents = ''; } else { src.removeAttribute('href'); src.style.pointerEvents = 'none'; } icons.forEach(k => k.e.classList.toggle('now', !!k.o && k.o === o)); }
function bring(h, from, at) { // make this the big one
  stopReading(); let c = from; const old = hero; hero = null; if (!c) { c = card(h); Object.assign(c, at || { x: W / 2 - 60, y: -260, w: 120 }); } cards = cards.filter(q => q !== c); c.kept = false; c.h = h; hero = c; if (old && old !== c) gone(old); c.after = 0; c.e.classList.add('hero'); c.e.style.zIndex = 5; c.seq = -1; c.eyed = false; ink(c); credit(); return c;
}
let call = 0;
async function take(c, l, h) { // this line, on this film: everything that shares it travels in
  const me = ++call; if (thread && thread.id !== l.id) park(thread); thread = l; if (h) { const same = c === hero && c.h.n === h.n; if (same) { c.h = h; c.seq = -1; } else bring(h, c); } else c.h = { ...c.h, line: l.p, times: l.times, cam: l.cam, move: l.kind === 'move', len: l.kind === 'move' ? l.d : 2.4, t: l.kind === 'move' ? l.t ?? c.h.t : c.h.t, loose: false };
  ink(hero, hero.h.line, true); unstart(); const o = mineOf(hero.h.n); if (o) { o.last = { kind: l.kind, p: l.p, d: l.d, t: hero.h.t, times: l.times, cam: l.cam }; Own.save(o); }
  cards.forEach((q, i) => gone(q, i * 25)); cards = []; sit(); credit(); restart(); buzz(8); tell(told_(l), 'Looking'); let hits;
  try { hits = await like(l, hero.h.n, MOST(), q => { if (me === call) wait(calm ? 0 : 420).then(() => { if (me === call && !cards.length) { lay(q, true); tell(told_(l), words()[1].startsWith('Looking') ? words()[1] : 'Looking'); } }); }); } catch { if (me === call) tell('The film did not load.', 'Draw it again.'); return; } if (me !== call) return; await wait(calm ? 0 : 260); if (me === call) lay(hits, true);
}
function lay(hits, fly) {
  const had = cards; cards = hits.map(h => { const q = had.find(c => c.h === h); if (q) return q; const c = card(h); c.e.style.zIndex = 3; if (fly) ink(c, h.line, true); return c; }); had.forEach(c => { if (!cards.includes(c)) gone(c); }); sit(); let late = 0;
  cards.forEach((c, i) => { c.lag = calm ? 0 : .05 * (i + 1); if (had.includes(c)) return; const s = c.to, m = (s.x + s.w / 2) / W; if (phone() && m > .36 && m < .64 && cards.filter(q => q !== c && Math.abs(q.to.y - s.y) < 40).length > 1) { c.x = s.x; c.y = H + 20; } else { c.x = m > .5 ? W + 30 : -s.w - 30; c.y = s.y + 24; } c.w = s.w * .8; c.after = fly && !calm ? performance.now() + 60 + late++ * 120 : 0; });
  const loose = hits.length && hits.every(h => h.loose), n = hits.length, f = cards.filter(c => !isMine(c.h.n)).length; tell(told_(thread), loose ? 'Nothing holds it well. These come closest.' : told++ < 2 && !icons.some(k => k.l) ? down() : f + (thread.kind === 'move' ? ' films move like it.' : ' films share it.'));
}
function lift(c) { if (!thread) return; keepPast(); const h = c.h, l = thread; c.e.classList.remove('want'); take(c, h.move && l.kind === 'move' ? { ...lineOf({ p: h.line, d: h.len, w: h.w, n: h.n, times: h.times, cam: h.cam, kind: 'move' }), id: l.id, t: h.t } : l, h); }

/* ---- the shelf: lines and pictures rest there, small and alive ---- */
function iconBase(x, y, cls, label, go) { const e = document.createElement('button'); e.className = 'icon ' + cls; e.setAttribute('aria-label', label); table.append(e); const k = { e, x, y, vx: 0, vy: 0, to: { x, y } }; e._k = k; e.addEventListener('keydown', v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); go(k); } if (v.key === 'Delete' || v.key === 'Backspace') remove(k); }); return k; }
function icon(l, x, y) {
  const k = iconBase(x, y, 'line', 'Kept line. ' + says(l.p), recall), u = unit(resample(l.p, 40)), z = 32, p = u.p.map(q => [24.5 + (q[0] - u.w / 2) * z, 24.5 + (q[1] - u.h / 2) * z]), g = el('svg', { viewBox: '0 0 49 49' }), dot = el('circle', { class: 'd', r: 4, 'stroke-width': 1.4 });
  g.append(el('path', { d: pen(p), class: 'u', 'stroke-width': 6.5 }), el('path', { d: pen(p), class: 'l', 'stroke-width': 3.6 }), dot); k.e.append(g); return Object.assign(k, { l, p, dot });
}
function iconOwn(o, x, y) { const k = iconBase(x, y, 'own', o.kind === 'film' ? 'Your film' : 'Your photo', q => present(q.o)); k.e.style.backgroundImage = `url(${o.thumbUrl})`; if (o.kind === 'film') k.e.append(document.createElement('em')); k.o = o; return k; }
function save() { try { localStorage.setItem('pullathread', JSON.stringify(icons.filter(k => k.l && !isMine(k.l.n)).map(k => ({ kind: k.l.kind, p: k.l.p, d: k.l.d, w: k.l.w, n: k.l.n })).concat(icons.filter(k => k.l && isMine(k.l.n)).map(k => ({ kind: k.l.kind, p: k.l.p, d: k.l.d }))))); } catch { /* this visit only */ } }
function park(l, x, y) { // returns true if it is new
  if (icons.some(k => k.l && k.l.id === l.id)) return false; if (x == null) { const q = hero && hero.h.line ? inTable(hero, along(hero.h.line, .5)) : [W / 2, H / 2]; x = q[0] - 26; y = q[1] - 26; }
  icons.unshift(icon(l, x, y)); const L = icons.filter(k => k.l), most = phone() ? 10 : Math.max(3, Math.floor((H - 260) / 62) - icons.filter(k => k.o).length); L.slice(most).forEach(k => { k.e.remove(); icons = icons.filter(q => q !== k); }); roll = 0; save(); shelve(); return true;
}
function recall(k) { if (thread && thread.id === k.l.id && cards.length) { tell(told_(k.l), 'Drop it on any picture.'); return; } keepPast(); const go = h => { if (h) { cards.forEach(c => gone(c)); cards = []; bring(h); take(hero, k.l, h); } else tell('Nothing here holds this line.'); }; if (k.l.kind === 'move') go(movesLike(k.l)[0]); else { tell(told_(k.l), 'Looking'); still(k.l).then(s => go(s[0] && asHit(k.l, s[0]))).catch(() => tell('The film did not load.')); } }
const shake = c => c.e.animate([{ rotate: '0deg' }, { rotate: '-2.5deg' }, { rotate: '2.5deg' }, { rotate: '-1deg' }, { rotate: '0deg' }], { duration: 300 });
async function drop(k, c) { // where does this happen here?
  stopReading(); tell('Where is it here?', 'Looking'); const me = ++call; let h; try { h = await within(k.l, c.h.n); } catch { tell('The film did not load.'); return; } if (me !== call) return;
  if (!h) { tell('Not in this one.', 'Try it on another.'); shake(c); buzz([10, 40, 10]); return; }
  keepPast(); await take(c, k.l, h); if (h.loose && thread === k.l) tell(null, 'Only loosely here. The dashed line is a guess.');
}
/* yours, dropped on the table while a line is out: does it have this line too? */
async function joinIn(o, at) {
  if (o.kind === 'film' && !o.moves?.length) return present(o, { x: at.x - 30, y: at.y - 30, w: 60 }); const me = ++call, l = thread; tell('Is it in yours?', 'Looking'); const h = await within(l, o.n); if (me !== call || thread !== l) return; if (!h || h.loose && (h.d ?? 1 - h.s) > .9) { tell('Not in yours.', 'Touch it on the shelf to follow something in it.'); buzz([10, 40, 10]); return; }
  keepPast(); if (cards.length >= MOST()) gone(cards.pop()); const old = cards.find(c => c.h.n === o.n); if (old) { cards = cards.filter(c => c !== old); gone(old); } const c = card(h); Object.assign(c, { x: at.x - 30, y: at.y - 30, w: 60 }); c.e.style.zIndex = 4; ink(c, h.line, true); cards.unshift(c); sit(); restart(); buzz(12); tell('It is in yours too.', h.loose ? 'Loosely. The dashed line is a guess.' : says(h.line));
}

/* ---- your own ---- */
const answered = v => { const d = movesLike({ ...v, w: v.w, n: v.n }).filter(h => !isMine(h.n)).slice(0, 5).map(h => h.d); return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 1; };
/* a movement few others share is a dull one to start from */
const worth = a => a < .3 ? 1.5 : a < .5 ? 1.5 - (a - .3) * 2.5 : a < .75 ? 1 - (a - .5) * 2.4 : .4 - Math.min(.25, (a - .75) * .6);
const pick = (n, ok) => own(n).filter(ok).slice(0, 12).map(v => ({ v, s: v.score * worth(answered(v)) })).sort((a, b) => b.s - a.s)[0]?.v;
function learn(o, L, most = 12) { // what was seen moving in it
  const all = (o.moves || []).concat(L.filter(m => !(o.moves || []).some(q => Math.abs(q.t - m.t) < .5 && Math.hypot(q.p[0][0] - m.p[0][0], q.p[0][1] - m.p[0][1]) < .05 && Math.hypot(q.p.at(-1)[0] - m.p.at(-1)[0], q.p.at(-1)[1] - m.p.at(-1)[1]) < .05))); all.sort((a, b) => b.score - a.score); o.moves = all.slice(0, most); moves = moves.filter(v => v.n !== o.n).concat(o.moves.map(m => prepMove({ ...m, n: o.n, w: o.key }))); }
function join(o) { o.n = MINE + (join.i = (join.i || 0) + 1); o.thumbUrl = URL.createObjectURL(o.thumb); o.url ||= URL.createObjectURL(o.blob); shots[o.n] = { film: 'own ' + o.key, title: 'Yours', ar: o.ar, mine: o }; if (o.moves?.length) learn(o, []); return o; }
async function bringIn(files) {
  const F = [...files].filter(f => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif|gif|avif|mp4|mov|m4v|webm)$/i.test(f.name || '')).slice(0, 12); if (!F.length) return; idle = 0; stopDemo(); add.classList.add('small', 'busy'); try { localStorage.setItem('pullathread.own', 1); } catch { /* fine */ } let first = null, bad = 0, unkept = 0; tell('Opening ' + (F.length > 1 ? 'yours' : Own.isFilm(F[0]) ? 'your film' : 'your photo'), 'It stays on this device.'); call++;
  for (const [i, f] of F.entries()) { let o; const sig = [f.name, f.size, f.lastModified].join('|'), twin = icons.find(k => k.o?.sig === sig)?.o; if (twin) { if (!first) { first = twin; present(twin); } continue; } try { o = await Own.open(f); o.sig = sig; } catch { bad++; continue; } o.key = 'own' + Date.now().toString(36) + i; join(o); const k = iconOwn(o, 12, H - safe - 64); k.after = performance.now() + (first ? 0 : 420); k.e.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: first ? 1 : 640 }); icons.unshift(k); roll = 0; shelve(); if (!first) { first = o; present(o, { x: 12, y: H - safe - 64, w: 52 }); } if (await Own.save(o) === null) unkept++; }
  (async () => { for (const k of [...icons]) if (k.o && k.o !== first) { await wait(1500); await known(k.o); } })().catch(() => {});
  add.classList.remove('busy'); setTimeout(shelve, 400); if (bad) tell(first ? null : 'That one will not open here.', bad < F.length ? bad + ' of these would not open here.' : 'Try a JPEG, a PNG or an MP4.'); else if (unkept) setTimeout(() => tell(null, 'Too big to keep. It is here until you close the page.'), 9000);
}
function present(o, at) { // lay it on the table and see what is in it
  const known = o.last; if (hero && mineOf(hero.h.n) === o && !reading && thread) { tell(null, o.kind === 'film' ? 'Touch anything else that moves in it.' : 'Trace any line in it.'); return; } keepPast(); call++; if (thread) { park(thread); thread = null; } cards.forEach((c, i) => gone(c, i * 20)); cards = []; const k = icons.find(q => q.o === o);
  const h = known ? { n: o.n, t: known.t, len: known.d, line: known.p, move: known.kind === 'move', times: known.times, cam: known.cam } : { n: o.n, t: 0, len: Math.min(o.dur || 3, 3), move: o.kind === 'film' }; const c = bring(h, null, at || { x: k.x, y: k.y, w: 52 }); if (known) { maybes(c); take(c, lineOf({ ...known, n: o.n, w: o.key }), h); } else { sit(); o.kind === 'film' ? look2(c, 0) : readPhoto(c); }
}
const maybes = c => { const o = mineOf(c.h.n); c.maybe = !o ? null : o.kind === 'film' ? (o.moves || []).slice(0, 7).filter(m => m.t !== c.h.t && Math.min(m.t + m.d, c.h.t + c.h.len) - Math.max(m.t, c.h.t) > .5 * Math.min(m.d, c.h.len) && !m.cam && !c.h.cam).slice(0, 3) : (o.lines || []).filter(p => !c.h.line || p[0][0] !== c.h.line[0][0]).slice(0, 4).map(p => ({ p })); };
const sheet = c => { if (!c.fx) { c.fx = document.createElement('canvas'); c.g.before(c.fx); } const d = Math.min(3, devicePixelRatio || 1), w = Math.round(c.to.w * d), h = Math.round(c.to.w / c.ar * d); if (c.fx.width !== w || c.fx.height !== h) { c.fx.width = w; c.fx.height = h; } const x = c.fx.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.scale(h, h); x.lineCap = x.lineJoin = 'round'; return [x, 1 / (c.to.w / c.ar)]; };
const unsheet = c => { const f = c.fx; if (!f) return; c.fx = null; f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 1 : 420, fill: 'forwards' }).onfinish = () => f.remove(); };
/* a photo: light runs over every edge in it, and the best line stays */
async function readPhoto(c, from) {
  const o = mineOf(c.h.n), me = ++call; tell('Reading its lines', 'It stays on this device.'); let r; try { r = from || await Own.read(o); } catch { r = null; } if (me !== call) return; if (!r) { tell('It did not open.', 'Try another.'); return; } o.cells = r.cells; o.w = r.w; o.lines = r.lines; Own.save(o);
  await wait(calm ? 0 : Math.max(0, 300 - (performance.now() - c.born))); if (me !== call) return; const L = r.all, start = performance.now(), long = calm ? 1 : 1250, far = Math.hypot(c.ar, 1); let got = false;
  await new Promise(done => { const go = () => { if (me !== call) { unsheet(c); return done(); } const u = (performance.now() - start) / long, [x, px] = sheet(c), front = u * (far + .5), lv = [[], [], [], [], []]; for (const l of L) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = front - Math.hypot(b[0] - c.ar * .5, 1 - b[1]); if (d < 0) continue; const s = d < .06 ? d / .06 : Math.exp(-(d - .06) * 2.6); lv[Math.min(4, Math.floor(s * 5))].push(a, b); } lv.forEach((q, i) => { if (!q.length) return; for (const [w, col] of [[4.2, `rgba(0,0,0,${.1 * (i + 1)})`], [2.1, `rgba(255,212,0,${.2 * (i + 1)})`]]) { x.beginPath(); for (let z = 0; z < q.length; z += 2) { x.moveTo(...q[z]); x.lineTo(...q[z + 1]); } x.lineWidth = w * px; x.strokeStyle = col; x.stroke(); } }); if (u > .74 && !got) { got = true; done(); } if (u < 1) requestAnimationFrame(go); else unsheet(c); }; go(); });
  if (me !== call) return; if (!r.lines.length) { tell('No clear line in it.', 'Draw one on it.'); return; } c.h = { ...c.h, line: r.lines[0], move: false }; maybes(c); take(c, lineOf({ p: r.lines[0], kind: 'line', n: o.n, w: o.key }));
}
/* a film: it plays, the eyes hold on to whatever they can, and what travels leaves a trail */
const TAIL = 11, STEP = 1 + TAIL * 2;
function dots(c, r) { // one soft ribbon for each thing that travels, thick at the head; a speck for what rests
  const [x, px] = sheet(c), dim = [], hot = []; for (let k = 0; k < r.length; k += STEP) (r[k] < .0045 ? dim : hot).push(k); x.fillStyle = 'rgba(255,255,255,.8)'; x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = .8 * px; x.beginPath(); for (const k of dim) { x.moveTo(r[k + 1] + 1.2 * px, r[k + 2]); x.arc(r[k + 1], r[k + 2], 1.2 * px, 0, 7); } x.stroke(); x.fill();
  const P = (k, i) => [r[k + 1 + i * 2], r[k + 2 + i * 2]], H = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; x.lineCap = 'round';
  for (const [w, col] of [[4.6, 'rgba(10,10,10,.5)'], [2.9, '#ffd400']]) { x.strokeStyle = col; for (let i = TAIL - 2; i > 0; i--) { const u = 1 - i / TAIL; x.globalAlpha = (w > 4 ? .5 : 1) * u ** 1.1; x.lineWidth = w * px * (.35 + .65 * u); x.beginPath(); for (const k of hot) { const a = P(k, i + 1), b = P(k, i), d = P(k, i - 1), m = H(a, b), n = i === 1 ? d : H(b, d); x.moveTo(...m); x.quadraticCurveTo(...b, ...n); } x.stroke(); } }
  x.globalAlpha = 1; for (const [q, col] of [[2.9, '#0a0a0a'], [2, '#ffd400']]) { x.fillStyle = col; x.beginPath(); for (const k of hot) { x.moveTo(r[k + 1] + q * px, r[k + 2]); x.arc(r[k + 1], r[k + 2], q * px, 0, 7); } x.fill(); }
}
const stopReading = () => { if (reading) { const r = reading; reading = null; r.run.stop(); r.c.busy = false; unsheet(r.c); } };
async function look2(c, from, ask1) {
  const o = mineOf(c.h.n), me = ++call; stopReading(); tell('Watching it move', 'It stays on this device.'); if (!await c.ready) { tell('This film will not play here.', 'Try an MP4.'); return; } if (me !== call || c !== hero) return; c.busy = true; band();
  const left = o.dur - from, to = Math.min(o.dur, from + (left < 9 ? 9 : 16)), rate = left <= 11 ? 1 : 1.5; c.busy = true; eyesOn = o.key; c.eyed = true; const run = Own.watch(o, c.v, { from, to, rate, dots: r => reading?.run === run && dots(c, r) }); reading = { run, c, o }; const seen = await run.done; if (reading?.run !== run) return; const mine = reading; reading = null; unsheet(c); c.busy = false; if (me !== call) return;
  if (!seen && c.v.paused) { c.asleep = true; tell('Touch your film to play it.', 'Your phone is saving power.'); return; }
  let L = seen > 6 ? await Own.ask('best', { key: o.key, most: 12 }) : []; if (me !== call) return; L = (L || []).filter(m => m.score > .1); if (L.length) { learn(o, L); const m = pick(o.n, v => v.t >= from - .1 && v.t <= to) || own(o.n)[0], h = hitOf(m); c.h = h; maybes(c); take(c, lineOf({ ...m, kind: 'move' }), h); return; }
  try { const g = document.createElement('canvas'); g.width = Math.round(240 * o.ar); g.height = 240; c.v.pause(); o.at = c.v.currentTime; const x = g.getContext('2d'); x.drawImage(c.v, 0, 0, g.width, 240); const p = x.getImageData(0, 0, g.width, 240).data, y = new Uint8Array(g.width * 240); for (let i = 0; i < y.length; i++) y[i] = .299 * p[i * 4] + .587 * p[i * 4 + 1] + .114 * p[i * 4 + 2]; const r = await Own.ask('read', { g: y, w: g.width, key: o.key }); if (me !== call) return; c.h = { ...c.h, t: o.at, move: false, len: 2.2 }; o.g = null; readPhoto(c, r); setTimeout(() => tell('Nothing in it moves far', 'So these are its lines.'), 0); } catch { tell('Nothing in it moves far.', 'Draw a line on it.'); }
}
function remove(k) { icons = icons.filter(q => q !== k); k.e.animate([{ scale: 1, opacity: 1 }, { scale: .3, opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = () => k.e.remove(); buzz(14); if (k.l) save(); else { const o = k.o; Own.drop(o); moves = moves.filter(v => v.n !== o.n); past = past.filter(m => m.h.n !== o.n); cards.filter(c => c.h.n === o.n).forEach(c => gone(c)); cards = cards.filter(c => c.h.n !== o.n); $('#undo').hidden = !past.length; if (hero && hero.h.n === o.n) { thread = null; fresh(); } else sit(); tell(null, 'Removed from this device.'); } shelve(); }

/* the whole of your film in a strip: slide to any moment of it */
function band() { const o = longFilm() ? mineOf(hero.h.n) : null; strip.style.display = o ? 'block' : 'none'; src.style.display = o ? 'none' : ''; if (!o) { strip.o = null; return; }
  if (strip.o !== o) { strip.o = o; strip.replaceChildren(); strip.append(o.film ||= frames(o)); strip.box = document.createElement('i'); strip.now = document.createElement('u'); strip.append(strip.box, strip.now); }
  strip.querySelectorAll('s').forEach(e => e.remove()); const put = []; for (const m of (o.moves || []).slice(0, 9)) { const z = (m.t + m.d / 2) / o.dur; if (put.some(q => Math.abs(q - z) < .035)) continue; put.push(z); const s = document.createElement('s'); s.style.left = (m.t + m.d / 2) / o.dur * 100 + '%'; strip.append(s); } const h = hero.h; strip.box.style.display = hero.busy || drag?.strip && !drag.box ? 'none' : ''; strip.box.style.left = h.t / o.dur * 100 + '%'; strip.box.style.width = Math.max(7, Math.min(h.len || 2, o.dur - h.t) / o.dur * 100) + '%'; strip.setAttribute('aria-valuetext', h.t.toFixed(1) + ' seconds'); }
function frames(o) { const c = document.createElement('canvas'), n = Math.max(4, Math.min(14, Math.round(350 / 34 / o.ar))), fh = 102, fw = Math.round(350 / n * 3); c.width = fw * n; c.height = fh; const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.src = o.url; (async () => { try { const x = c.getContext('2d'), im = new Image(); im.src = o.thumbUrl; await im.decode(); for (let i = 0; i < n; i++) { const k = Math.max(fw, fh); x.globalAlpha = .55; x.drawImage(im, 0, 0, 160, 160, i * fw + (fw - k) / 2, (fh - k) / 2, k, k); x.clearRect((i + 1) * fw, 0, k, fh); } x.globalAlpha = 1; await Own.until(v, 'loadeddata', 9000); for (let i = 0; i < n; i++) { const s = Own.until(v, 'seeked', 2500); v.currentTime = (i + .5) / n * o.dur; await s; const vw = v.videoWidth, vh = v.videoHeight, k = Math.max(fw / vw, fh / vh); x.drawImage(v, (vw - fw / k) / 2, (vh - fh / k) / 2, fw / k, fh / k, i * fw, 0, fw, fh); } } catch { /* a plain strip then */ } v.removeAttribute('src'); v.load(); })(); return c; }
strip.addEventListener('keydown', e => { const o = strip.o, d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!o || !d) return; e.preventDefault(); const L = [...o.moves].sort((a, b) => a.t - b.t), i = L.findIndex(m => m.t === hero.h.t), m = L[clamp(i + d, 0, L.length - 1)]; if (m && m.t !== hero.h.t) moment(m); });
const moment = m => { keepPast(); const v = own(hero.h.n).find(q => q.t === m.t && q.p[0][0] === m.p[0][0]) || own(hero.h.n)[0], h = hitOf(v); hero.h = h; maybes(hero); take(hero, lineOf({ ...v, kind: 'move' }), h); };
function slide(x) { const o = strip.o, t = clamp((x - hero.x) / hero.w, 0, 1) * o.dur, v = hero.v; hero.busy = true; if (!v.paused) v.pause(); if (!v.seeking) v.currentTime = Math.min(t, o.dur - .05); else drag.then = t; drag.t = t; strip.box.style.display = 'none'; }
function slid(t) { const o = strip.o; hero.busy = false; const near = (o.moves || []).filter(m => t > m.t - .35 && t < m.t + m.d + .1).sort((a, b) => b.score - a.score)[0]; if (near) moment(near); else { keepPast(); if (thread) { park(thread); thread = null; } cards.forEach(c => gone(c)); cards = []; hero.h = { ...hero.h, line: null, t }; hero.maybe = null; ink(hero); sit(); look2(hero, Math.max(0, t - .5)); } }

/* ---- one finger ---- */
const near = (c, x, y, p = c.h.line, r = 24) => p && Math.min(...resample(p, 40).map(q => { const z = inTable(c, q); return Math.hypot(z[0] - x, z[1] - y); })) < r;
const over_ = (x, y, not) => [...cards, hero].filter(c => c && c !== not).find(c => x > c.x && x < c.x + c.w && y > c.y && y < c.y + pxOf(c));
const want = c => all().forEach(q => q.e.classList.toggle('want', q === c)), onBin = (x, y) => { const b = add.getBoundingClientRect(); return x < b.right + 14 && x > b.left - 14 && y > b.top - 14 && y < b.bottom + 30; };
const atEdge = (x, y, soft) => phone() ? y > H - safe - (soft ? 150 : 84) : x > W - 74 || x < 26;
function held(l) { const u = unit(resample(l.p, 40)), g = el('g'); g.append(el('path', { d: pen(u.p), class: 'u' }), el('path', { d: pen(u.p), class: 'l' })); over.append(g); return { g, u }; }
function hold(q, x, y) { const e = phone() ? clamp((y - (H - safe - 250)) / 100, 0, 1) : clamp((x - (W - 170)) / 110, 0, 1), big = hero.w * span(hero.h.line) / hero.ar, z = big * (1 - e) * .85 + 34 * e, dy = phone() ? -18 * (1 - e) : 0; q.g.setAttribute('transform', `translate(${x - q.u.w * z / 2} ${y + dy - q.u.h * z / 2}) scale(${z})`); q.g.children[0].setAttribute('stroke-width', 8 / z); q.g.children[1].setAttribute('stroke-width', 4.6 / z); const was = q.edge; q.edge = atEdge(x, y, 1); if (q.edge !== was) { shelf.classList.toggle('on', !!q.edge); if (q.edge) buzz(6); } }
table.addEventListener('pointerdown', e => {
  if (drag || e.target.closest('a') || e.button) return; const x = e.clientX, y = e.clientY, ic = e.target.closest('.icon'), cd = e.target.closest('.card'); idle = 0; stopDemo(); all().forEach(c => { if (c.v && c.run && c.v.paused && c.v.currentTime < c.h.t + (c.h.len || 2) - .1) c.v.play().catch(() => {}); });
  if (e.target.closest('#add')) return; if (hero?.asleep && e.target.closest('.hero')) { hero.asleep = false; hero.v.play().catch(() => {}); look2(hero, 0); return; } if (e.target.closest('#strip')) { stopReading(); call++; drag = { strip: true }; slide(x); }
  else if (ic) drag = { k: ic._k, dx: x - ic._k.x, dy: y - ic._k.y, roll }; else if (cd) { const c = cd._c; if (c.out) return; if (c === hero) { if (thread && !reading && near(c, x, y)) drag = { line: held(thread) }; else drag = { ink: [{ x, y, t: e.timeStamp }], on: c, film: c.v && c.v.currentTime }; } else drag = { c, dx: x - c.x, dy: y - c.y }; } else return;
  Object.assign(drag, { x0: x, y0: y, x, y, speed: 0, id: e.pointerId }); try { table.setPointerCapture(e.pointerId); } catch { /* fine */ } if (drag.line) { drag.line.g.style.opacity = 0; hold(drag.line, x, y); } if (drag.k) { const d = drag; d.long = setTimeout(() => { if (drag === d && !d.far) raise(d); }, 330); } e.preventDefault();
});
const raise = d => { d.up = true; d.k.e.classList.add('held'); add.classList.add('bin', 'small'); buzz(8); if (phone()) d.dy = Math.max(d.dy, 40); };
table.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return; const x = e.clientX, y = e.clientY, d = drag; d.speed = d.speed * .5 + (x - d.x) * 8; d.fall = (d.fall || 0) * .6 + .4 * (y - d.y) / Math.max(4, e.timeStamp - (d.at || e.timeStamp - 16)); d.at = e.timeStamp; d.x = x; d.y = y; const first = !d.far && Math.hypot(x - d.x0, y - d.y0) > 7; if (first) d.far = true;
  if (d.strip) slide(x);
  else if (d.ink) { for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) d.ink.push({ x: q.clientX, y: q.clientY, t: q.timeStamp }); if (d.far) wet(d.ink); }
  else if (d.line) { if (d.far) { d.line.g.style.opacity = 1; hero.k.style.opacity = .2; shelf.classList.add('near'); } hold(d.line, x, y); if (d.far) $('#hint').textContent = d.line.edge ? 'Let go to keep it.' : down(); }
  else if (d.c) { if (first) { d.c.e.classList.add('held'); d.c.e.style.zIndex = 40; d.c.vx = d.c.vy = 0; } if (d.far) { d.c.x = x - d.dx; d.c.y = y - d.dy; want(over_(x, y, d.c) === hero ? hero : null); } }
  else { if (first && !d.up) { clearTimeout(d.long); if (phone() && Math.abs(x - d.x0) > Math.abs(y - d.y0) * 1.1) d.rolling = true; else raise(d); } if (d.rolling) { roll = d.roll + x - d.x0; shelve(); icons.forEach(k => { k.x = k.to.x; }); } else if (d.up) { d.k.x = x - d.dx; d.k.y = y - d.dy; const bin = onBin(x, y); add.classList.toggle('want', bin); want(bin ? null : d.k.o && over_(x, y) !== hero ? null : over_(x, y)); } }
});
const wet = p => { if (!over._w) { over._w = [el('path', { class: 'u', 'stroke-width': 9 }), el('path', { class: 'l', 'stroke-width': 5 })]; over.append(...over._w); } const d = p ? 'M' + p.map(q => q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join('L') : ''; over._w.forEach(q => q.setAttribute('d', d)); };
function up(e, lost) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; want(null); shelf.classList.remove('on', 'near'); clearTimeout(d.long); if (!d.ink) wet(null);
  if (d.strip) return slid(d.t);
  if (d.ink) { const s = span(d.ink.map(q => [q.x, q.y])); if (lost) return wet(null); if (d.far && s > 26) return drawn(d.on, d.ink); wet(null); return touched(d.on, d); }
  if (d.line) { d.line.g.remove(); hero.k.style.opacity = 1; if (!d.far && !lost) return touched(hero, d); if ((d.line.edge || phone() && d.fall > .55 && d.y - d.y0 > 50 && e.timeStamp - d.at < 80) && !lost) { const fresh_ = park(thread, d.x - 26, d.y - 26); buzz(12); tell(null, fresh_ ? 'Kept. Drop it on any picture.' : 'Already kept. Drop it on any picture.'); } else tell(null, down()); }
  else if (d.c) { const c = d.c; c.e.classList.remove('held'); c.e.style.zIndex = 3; if (lost) return; if (!d.far) lift(c); else if (c.x + c.w / 2 < 6 || c.x + c.w / 2 > W - 6) { cards = cards.filter(q => q !== c); gone(c); sit(); } else { const o = over_(d.x, d.y, c); if (o === hero) lift(c); else { c.kept = true; c.to = { x: c.x, y: c.y, w: c.to.w }; sit(); } } }
  else { const k = d.k; k.e.classList.remove('held'); add.classList.remove('bin', 'want'); add.classList.toggle('small', hasOwn()); if (lost || d.rolling) return; if (!d.far) return k.l ? recall(k) : present(k.o); if (onBin(d.x, d.y)) return remove(k); if (atEdge(d.x, d.y)) return reorder(k); const o = over_(d.x, d.y); if (k.l) o ? drop(k, o) : recall(k); else if (thread && o === hero && mineOf(hero.h.n) !== k.o && !reading) joinIn(k.o, d); else present(k.o, { x: k.x, y: k.y, w: 60 }); }
}
const hasOwn = () => { try { return icons.some(k => k.o) || !!localStorage.getItem('pullathread.own'); } catch { return icons.some(k => k.o); } };
function reorder(k) { icons = icons.filter(q => q !== k); const i = icons.findIndex(q => phone() ? q.to.x + 26 > k.x + 26 : q.to.y > k.y); icons.splice(i < 0 ? icons.length : i, 0, k); shelve(); save(); }
table.addEventListener('pointerup', e => up(e)); table.addEventListener('pointercancel', e => up(e, true));
/* a touch, not a trace: another line that is already there, or whatever moves under the finger */
async function touched(c, d) {
  if (c !== hero) return; const x = d.x0, y = d.y0, k = c.ar / c.w, inv_ = c.M || still0, m = (c.maybe || []).filter(m => near(c, x, y, m.p, 22))[0], o = mineOf(c.h.n);
  if (m && !reading) { keepPast(); if (m.t != null) return moment(m); c.h = { ...c.h, line: m.p }; const l = lineOf({ p: m.p, kind: 'line', n: c.h.n, w: o?.key }); thread && park(thread); thread = null; c.h.line = m.p; maybes(c); return take(c, l); }
  if (c.v && eyesOn === keyOf(c)) { const span_ = reading ? [o.eyes.from, o.eyes.to] : [c.h.t, c.h.t + c.h.len], was = !!reading; if (was) { stopReading(); call++; } const me = call, r = await Own.ask('meant', { key: keyOf(c), at: [(x - c.x) * k, (y - c.y) * k], t0: was ? Math.max(span_[0], span_[1] - 3) : span_[0], t1: span_[1] }); if (me !== call) return; if (r) { if (!was) keepPast(); else { const b = await Own.ask('best', { key: o.key, most: 8 }); if (me !== call) return; learn(o, (b || []).filter(m => m.score > .1)); } return grip(c, r); } if (was) { const b = await Own.ask('best', { key: o.key, most: 12 }); if (b?.length) { learn(o, b); return grip(c, pick(o.n, () => true) || b[0]); } tell('Nothing moves there.', 'Touch something that does.'); return; } }
  if (thread) tell(null, c.v ? 'Nothing moves there. Trace it instead.' : 'Trace another line, or pull this one away.');
}
function grip(c, r) { const o = mineOf(c.h.n), v = prepMove({ ...r, score: r.score || .3, n: c.h.n, j: c.h.j, w: o ? o.key : 0 }); if (o) { learn(o, [v]); if (!o.moves.some(m => m.t === v.t && m.p[0][0] === v.p[0][0])) o.moves.push(r); } const h = { ...hitOf(v), j: c.h.j }; c.h = h; maybes(c); take(c, lineOf({ ...v, kind: 'move' }), h); }
/* the finger followed something: take hold of what really moved there, or settle on the edge it meant, or keep the drawing as it is */
async function drawn(c, ink_) {
  const k = c.ar / c.w, B = c.M || still0, P = ink_.map(q => ({ x: (q.x - c.x) * k, y: (q.y - c.y) * k, t: q.t })), q = resample(P.map(p => [p.x, p.y]), N), done = () => wet(null); let best = null; const was = !!reading, o = mineOf(c.h.n), seen = was ? [o.eyes.from, o.eyes.to] : [c.h.t, c.h.t + (c.h.len || 2.4)]; if (was) stopReading(); else keepPast(); const me = ++call; tell(null, 'Looking');
  for (const v of was ? [] : own(c.h.n)) { if (o && Math.min(v.t + v.d, seen[1]) - Math.max(v.t, seen[0]) < .4 * v.d) continue; const r = resample(v.p, N); for (const z of [q, q.slice().reverse()]) { let d = 0; for (let i = 0; i < N; i++) d += Math.hypot(z[i][0] - r[i][0], z[i][1] - r[i][1]) / N; const need = v.w && !o ? .17 : .08; if (d < need && (!best || d / need < best.d)) best = { v, d: d / need }; } }
  if (best) { done(); const v = best.v, h = hitOf(v); c.h = h; maybes(c); return take(c, lineOf({ ...v, kind: 'move' }), h); }
  if (c.v && eyesOn === keyOf(c)) { const r = await Own.ask('meant', { key: keyOf(c), p: q, t0: seen[0], t1: seen[1] }); if (me !== call) return done(); if (r) { done(); return grip(c, r); } }
  let l = resample(P.map(p => [p.x, p.y]), 72); for (let r = 0; r < 2; r++) l = l.map((v, i) => { const a = l[i - 1] || v, b = l[i + 1] || v; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4]; });
  if (o?.kind === 'photo') { let s = await Own.ask('settle', { key: o.key, p: l }); if (!s && !o.fresh) { o.fresh = true; await Own.read(o).catch(() => {}); s = await Own.ask('settle', { key: o.key, p: l }); } if (me !== call) return done(); if (s) l = s; } done(); c.h = { ...c.h, line: l, move: false, times: null, cam: null }; if (o) maybes(c); take(c, lineOf({ p: l, timed: even(P).pts, kind: 'line', n: c.h.n, w: o?.key }));
}

/* ---- yours come in by the button, by dropping, or by pasting ---- */
add.addEventListener('click', () => { loadEdges().catch(() => {}); idle = 0; stopDemo(); file.click(); }); file.addEventListener('change', () => { const f = [...file.files]; file.value = ''; bringIn(f); });
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); loadEdges().catch(() => {}); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); }); addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); if (e.dataTransfer?.files.length) bringIn(e.dataTransfer.files); }); addEventListener('paste', e => { if (e.clipboardData?.files.length) bringIn(e.clipboardData.files); });

/* ---- a new clip; and if nobody touches it, the line shows how ---- */
const START = [['tree', 'Follow the tree as it falls.'], ['seed', 'Follow the seed as it wakes.'], ['train', 'Follow the train.'], ['windmill', 'Follow one sail.'], ['ride', 'Follow the swinging seats.'], ['clock', 'Follow the hand of the clock.'], ['roundabout', 'Follow one of them round.'], ['drawing', 'Follow the hand.']]; let turn = 0, idle = 0, demo = 0;
function unstart() { document.querySelectorAll('.start').forEach(e => e.remove()); }
function stopDemo() { if (demo) { demo = 0; wet(null); } }
function fresh() {
  const [w, text] = START[turn++ % START.length], v = pool.find(q => q.w === w); if (thread) park(thread); thread = null; call++; cards.forEach((c, i) => gone(c, i * 20)); cards = []; bring({ n: v.n, j: v.j, t: v.t, len: v.d, move: true }); sit(); hero.g.append(el('circle', { class: 'start', cx: v.p[0][0], cy: v.p[0][1], r: .05, 'stroke-width': .018 })); restart(); tell(text, ''); const me = ++idle * 1e6 + performance.now(); idle = me;
  if (turn === 1) setTimeout(async () => { if (idle !== me || thread) return; demo = me; const p = v.p.map(q => inTable(hero, q)), t0 = performance.now(); while (demo === me) { const u = clamp((performance.now() - t0) / 1300, 0, 1), k = Math.max(2, Math.ceil(u * 40)); wet(Array.from({ length: k }, (_, i) => { const q = along(p, Math.min(u, i / 39)); return { x: q[0], y: q[1] }; })); if (u === 1) break; await new Promise(requestAnimationFrame); } if (demo !== me) return; demo = 0; drawn(hero, p.map((q, i) => ({ x: q[0], y: q[1], t: i * 90 }))); }, 5200);
}
$('#next').onclick = () => { if (!shots.length) return; keepPast(); fresh(); };
$('#undo').onclick = () => { const m = past.pop(); $('#undo').hidden = !past.length; if (!m) return; call++; idle = 0; stopDemo(); stopReading(); cards.forEach(c => gone(c)); cards = []; thread = m.thread; bring(m.h); hero.maybe = m.maybe; ink(hero); if (thread) lay(m.hits, false); else sit(); restart(); tell(m.a, thread ? down() : ''); };
const size = () => { W = innerWidth; H = innerHeight; safe = parseFloat(getComputedStyle(shelf).height) - 72 || 0; under.setAttribute('viewBox', `0 0 ${W} ${H}`); over.setAttribute('viewBox', `0 0 ${W} ${H}`); sit(); }; addEventListener('resize', size); document.fonts?.ready.then(() => hero && shelve());
document.addEventListener('visibilitychange', restart);
(async () => {
  if (hasOwn()) add.classList.add('small'); const [s, m, mine] = await Promise.all([raw('shots.json', 'json'), raw('moves.json', 'json'), Own.all()]); shots = s.map(q => ({ film: q[0], title: q[1], year: q[2], src: q[3], ar: q[4], pack: q[5], film0: q[6], still: q[7], moved: q[8] })); moves = m.map(q => prepMove({ n: q[0], j: q[1], t: q[2], d: q[3], p: q[4], w: q[5] })); pool = moves.filter(v => v.w);
  W = innerWidth; H = innerHeight; for (const o of Array.isArray(mine) ? mine : []) try { icons.unshift(iconOwn(join(o), 12, H)); } catch { /* skip one that will not open */ }
  try { for (const l of JSON.parse(localStorage.getItem('pullathread') || '[]')) if ((l.n == null || shots[l.n]) && l.p?.length > 1) icons.push(icon(lineOf(l), W, H)); } catch { /* start clean */ }
  add.classList.toggle('small', hasOwn()); size(); fresh(); size(); requestAnimationFrame(frameAll); setTimeout(() => loadEdges().catch(() => {}), 2500);
})().catch(e => { console.error(e); tell('The film did not load.', 'Please open this again.'); });
if (location.hash === '#test') window.__t = { get seen() { return mineOf(hero.h.n)?.seen; }, get picks() { const n = hero.h.n; return own(n).map(v => { const L = movesLike({ ...v }).filter(h => !isMine(h.n)).slice(0, 5); return { t: v.t, d: v.d, s: v.score, f: v.fast, a: answered(v), says: says(v.p), L: L.map(h => (h.what || h.n) + ' ' + h.d.toFixed(2)).join(', ') }; }); }, get s() { const [a, b] = words(); return { say: a, hint: b, reading: !!reading, thread: !!thread, hero: hero && { x: hero.x, y: hero.y, w: hero.w, ar: hero.ar, n: hero.h.n, line: hero.h.line, move: hero.h.move, ht: hero.h.t, len: hero.h.len, t: hero.v && hero.v.currentTime, title: shots[hero.h.n].title, maybe: (hero.maybe || []).map(m => m.p) }, cards: cards.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.w / c.ar, n: c.h.n, d: +(c.h.d ?? c.h.s).toFixed(2), what: c.h.w || 0, move: !!c.h.move, on: !!c.on, loose: !!c.h.loose })), icons: icons.map(k => ({ x: k.x, y: k.y, own: !!k.o })), W, H, moves: hero && mineOf(hero.h.n)?.moves?.length }; }, own: n => own(n).map(v => v.p) };
}

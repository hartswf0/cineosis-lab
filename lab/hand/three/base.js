"use strict";
/* shared by the versions: the clips, a pool of video players, the finger, the line */
const LINE = '#ffd23c', $ = q => document.querySelector(q), wait = ms => new Promise(r => setTimeout(r, ms));
const stage = $('#stage'), ink = $('#ink'), pen = ink.getContext('2d'), who = $('#who'), end = $('#end');
let W = 0, H = 0;
function size() { W = stage.clientWidth; H = stage.clientHeight; const d = Math.min(devicePixelRatio || 1, 2); ink.width = W * d; ink.height = H * d; pen.setTransform(d, 0, 0, d, 0, 0); }
size(); addEventListener('resize', size);
const packs = new Map(), opened = new Set();
function pack(n) {
  if (!packs.has(n)) packs.set(n, fetch('../p/' + String(n).padStart(2, '0') + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(o => { for (const k in o) o[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(o[k]), c => c.charCodeAt(0))], { type: 'video/mp4' })); opened.add(n); return o; }).catch(() => { packs.delete(n); return {}; }));
  return packs.get(n);
}
function makePlayer() { const v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; stage.insertBefore(v, ink); return v; }
/* load a shot into a player, stopped on the frame it will start from */
async function cueUp(v, s, at = 0) {
  const job = v.job = {}, u = (await pack(s.pack))[s.id]; if (!u || v.job !== job) return false; // a newer request for this player wins
  return new Promise(ok => {
    let done = false; const fin = r => { if (!done) { done = true; clearTimeout(t); ok(r && v.job === job); } }, t = setTimeout(() => fin(v.readyState >= 2), 2500);
    v.pause(); v.onerror = () => fin(false);
    v.onloadeddata = () => { if (at < .02) fin(true); else { v.onseeked = () => fin(true); v.currentTime = at; } };
    v.src = u; v.load();
  });
}
const library = fetch('../shots.json').then(r => r.json()).catch(() => { who.textContent = 'The film did not load. Please open this again.'; who.classList.add('on'); return []; });
const name = s => s.title + (s.year ? ', ' + s.year : '');
function sayName(s) { who.classList.toggle('on', !!s); if (s) who.textContent = name(s); }
/* where the thing is, in picture units, at a moment of its phrase; and how fast it is going (units a second) */
function on(s, t) { const k = Math.min(1, Math.max(0, t / s.dur)) * (N - 1), i = Math.min(N - 2, Math.floor(k)), f = k - i, a = s.path[i], b = s.path[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
function going(s, t, d = .16) { const a = on(s, t), t2 = Math.min(s.dur, t + d), b = on(s, t2), z = Math.max(.02, t2 - t); return [(b[0] - a[0]) / z, (b[1] - a[1]) / z]; }
function path(c, p) { c.beginPath(); p.forEach((q, i) => { if (!i) c.moveTo(q[0], q[1]); else { const a = p[i - 1]; c.quadraticCurveTo(a[0], a[1], (a[0] + q[0]) / 2, (a[1] + q[1]) / 2); } }); if (p.length) c.lineTo(...p[p.length - 1]); }
function stroke(p, w, a, c = LINE) { if (p.length < 2) return; path(pen, p); pen.lineCap = pen.lineJoin = 'round'; pen.globalAlpha = a * .5; pen.strokeStyle = '#000'; pen.lineWidth = w + 3; pen.stroke(); pen.globalAlpha = a; pen.strokeStyle = c; pen.lineWidth = w; pen.stroke(); pen.globalAlpha = 1; }
function dot(x, y, r, a = 1) { pen.globalAlpha = a * .5; pen.fillStyle = '#000'; pen.beginPath(); pen.arc(x, y, r + 2, 0, 7); pen.fill(); pen.globalAlpha = a; pen.fillStyle = LINE; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.globalAlpha = 1; }
function credits(list, buttons) {
  end.replaceChildren(); const seen = new Set();
  for (const s of list) { if (seen.has(s.film)) continue; seen.add(s.film); const p = document.createElement('p'), ok = /^https?:/.test(s.src || ''), a = document.createElement(ok ? 'a' : 'span'); a.textContent = s.title; if (ok) { a.href = s.src; a.target = '_blank'; a.rel = 'noopener'; } p.append(a, [s.year, s.by && s.by !== 'Unknown' ? s.by : ''].filter(Boolean).map(x => ', ' + x).join('')); end.append(p); }
  for (const [t, f] of buttons) { const b = document.createElement('button'); b.textContent = t; b.style.margin = '12px 10px 0 0'; b.onclick = () => { end.classList.remove('on'); f(); }; end.append(b); }
  end.scrollTop = 0; end.classList.add('on');
}
/* Each version runs inside its own room. Leaving the room stops its clock, its waiting, its fingers and its film. */
const ROOMS = {}; let leave = null;
function enter(name) {
  if (leave) leave();
  let alive = true; const off = new AbortController(), o = { signal: off.signal }, vids = [], never = new Promise(() => {}), keep = p => p.then(v => alive ? v : never);
  const room = {
    raf: f => requestAnimationFrame(t => { if (alive) f(t); }), wait: ms => keep(wait(ms)), cue: (v, s, at) => keep(cueUp(v, s, at)), library: keep(library), say: s => { if (alive) sayName(s); },
    player: () => { const v = makePlayer(); vids.push(v); return v; },
    finger(down, move, up) { // one finger
      let id = null; const at = e => { const b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() }; };
      stage.addEventListener('pointerdown', e => { if (id !== null || e.target.closest('button,a')) return; e.preventDefault(); id = e.pointerId; try { stage.setPointerCapture(id); } catch (_) {} down(at(e)); }, o);
      stage.addEventListener('pointermove', e => { if (e.pointerId === id) move(at(e)); }, o);
      const u = e => { if (e.pointerId !== id) return; id = null; up(at(e)); };
      stage.addEventListener('pointerup', u, o); stage.addEventListener('pointercancel', u, o);
    } };
  leave = () => { alive = false; off.abort(); vids.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }); pen.clearRect(0, 0, W, H); sayName(null); who.textContent = ''; end.classList.remove('on'); $('#tools').classList.remove('on'); leave = null; };
  document.body.className = 'in ' + name; size(); ROOMS[name](room);
}
stage.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());

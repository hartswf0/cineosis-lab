"use strict";
/* The wall: one tiny picture for each film that still fits, oldest first. While you look, the others fall off and those that stay grow.
   So the count is something you see. The tiny pictures are of the very shots that fit (thumbs.py makes the sheets, 1,024 shots on each). */
const Wall = (() => {
  const TW = 40, TH = 30, PER = 1024, COL = 64, sheets = new Map(), T = new Map(), INKY = '#0a0a0a';
  let e = null, x = null, W = 0, H = 0, dpr = 1, on = false, raf = 0, last = 0, falling = [], dots = null, sweep = 0, calm_ = false, first = true, big = new Map();
  const at = n => { const s = sheets.get(n < Wall.split ? 'a' + (n / PER | 0) : 'b' + ((n - Wall.split) / PER | 0)); return s; }, spot = n => { const i = (n < Wall.split ? n : n - Wall.split) % PER; return [i % COL * TW, (i / COL | 0) * TH]; };
  function sheet(key, url) { const im = new Image(); im.decoding = 'async'; im.src = url; return im.decode().then(() => { sheets.set(key, im); wake_(); }).catch(() => {}); }
  /* the biggest tiles that fit; a few of them do not grow without end */
  function grid(k) { const g = k > 400 ? 1 : k > 120 ? 2 : k > 24 ? 3 : 6, w = W - 16, h = H - 16, top = Math.min(k <= 3 ? 150 : 132, w / 2.3); let b = null; for (let c = 1; c <= k && c <= 90; c++) { const r = Math.ceil(k / c), s = Math.min((w - g * (c - 1)) / c, (h - g * (r - 1)) / r / .75, top); if (!b || s > b.s + .01) b = { c, r, s, g }; } return b; }
  function place() { const L = [...T.values()].sort((a, b) => a.o - b.o), k = L.length; if (!k || !W) return wake_(); const q = grid(k), s = q.s, h = s * .75, y0 = (H - q.r * h - (q.r - 1) * q.g) / 2; L.forEach((t, i) => { const r = i / q.c | 0, m = k > 60 ? q.c : Math.min(q.c, k - r * q.c), x0 = (W - m * s - (m - 1) * q.g) / 2; t.X = x0 + i % q.c * (s + q.g); t.Y = y0 + r * (h + q.g); t.S = s; if (t.s === undefined) { t.x = t.X; t.y = t.Y; t.s = 0; t.wait = first ? i / k * 520 + (i * 7919 % 97) : i * 7919 % 90; } }); first = false; wake_(); }
  const wake_ = () => { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  function tick(now) { raf = 0; const dt = Math.min(48, now - last); last = now; const k = calm_ ? 1 : 1 - Math.exp(-dt / 62); let move = false; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = INKY; x.fillRect(0, 0, W, H); x.imageSmoothingEnabled = true;
    for (const t of T.values()) { if (t.wait > 0 && !calm_) { t.wait -= dt; move = true; continue; } const dx = t.X - t.x, dy = t.Y - t.y, ds = t.S - t.s; if (Math.abs(dx) + Math.abs(dy) + Math.abs(ds) > .25) { t.x += dx * k; t.y += dy * k; t.s += ds * k; move = true; } else { t.x = t.X; t.y = t.Y; t.s = t.S; } draw(t); }
    if (!raf && falling.length) { for (const t of falling) { t.v += dt * .0032; t.y += t.v * dt; t.x += t.u * dt; t.a += t.w * dt; x.save(); x.translate(t.x + t.s / 2, t.y + t.s * .375); x.rotate(t.a); const y = t.y, z = t.x; t.x = -t.s / 2; t.y = -t.s * .375; draw(t); t.x = z; t.y = y; x.restore(); } falling = falling.filter(t => t.y < H + 20); move = true; }
    if (!dots) { const c = document.createElement('canvas'), d = c.width = c.height = Math.round(5 * dpr), g = c.getContext('2d'); g.fillStyle = '#0000003d'; g.beginPath(); g.arc(d / 2, d / 2, d * .23, 0, 7); g.fill(); dots = x.createPattern(c, 'repeat'); } x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = dots; x.fillRect(0, 0, e.width, e.height);
    if (move && on) raf = requestAnimationFrame(tick); }
  function draw(t) { const im = at(t.n); if (t.s < .6) return; if (!im) { x.fillStyle = '#2b2925'; return x.fillRect(t.x, t.y, t.s, t.s * .75); } const b = t.s > 26 && big.get(t.n); if (b) return x.drawImage(b, b.sx, b.sy, b.sw, b.sh, t.x, t.y, t.s, t.s * .75); const [u, v] = spot(t.n); x.drawImage(im, u + .5, v + .5, TW - 1, TH - 1, t.x, t.y, t.s, t.s * .75); }
  return { split: 1e9, count: 0,
    init(node, calm) { e = node; calm_ = calm; x = e.getContext('2d', { alpha: false }); },
    core(n) { for (let i = 0; i * PER < n; i++) sheet('a' + i, `t${i}.webp?1`); }, more(base, n, v) { for (let i = 0; i * PER < n; i++) sheet('b' + i, `${base}t${i}.webp?${v}`); },
    put(l, t, w, h) { Object.assign(e.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' }); const d = Math.min(2, devicePixelRatio || 1); if (w === W && h === H && d === dpr) return; W = w; H = h; dpr = d; dots = null; e.width = Math.round(w * d); e.height = Math.round(h * d); x.fillStyle = INKY; x.fillRect(0, 0, e.width, e.height); place(); },
    /* M: film -> the shot that fits. order: where it stands in time */
    set(M, order) { let drop = 0; for (const [f, t] of T) if (!M.has(f)) { T.delete(f); if (!calm_ && on && t.s > 1 && !(t.wait > 0)) { const h = (f * 7919 + 13) % 100 / 100; if (falling.length < 170 && (T.size < 260 || h < .5)) falling.push({ ...t, v: -.12 - .16 * h, u: (h - .5) * .16, w: (h - .5) * .012, a: 0 }); } drop++; } for (const [f, n] of M) { const t = T.get(f); if (t) t.n = n; else T.set(f, { n, f, o: order(f) }); } this.count = T.size; place(); return drop; },
    sharp(n, im) { if (big.size > 90) big.delete(big.keys().next().value); const w = im.naturalWidth, h = im.naturalHeight, r = w / h > 4 / 3, k = .965; im.sw = r ? h * k * 4 / 3 : w * k; im.sh = r ? h * k : w * k * .75; im.sx = (w - im.sw) / 2; im.sy = (h - im.sh) / 2; big.set(n, im); wake_(); },
    has: n => big.has(n), size: () => T.size ? [...T.values()][0].S : 0,
    show(v) { if (v === on) return; on = v; e.classList.toggle('off', !v); if (v) wake_(); else { cancelAnimationFrame(raf); raf = 0; falling = []; } }, get on() { return on; },
    /* where a film's tile is now, on the table */
    box(f) { const t = T.get(f), r = e; return t && { x: r.offsetLeft + t.x, y: r.offsetTop + t.y, w: t.s, h: t.s * .75 }; },
    /* the same tiny picture as a stand-in, before the film is here */
    still(n) { const im = at(n); if (!im) return null; const c = document.createElement('canvas'), [u, v] = spot(n); c.width = TW; c.height = TH; c.getContext('2d').drawImage(im, u, v, TW, TH, 0, 0, TW, TH); return c; } };
})();

'use strict';
// Page position belongs to the drawn mask. The film and the saved edit only
// change at the end of a successful pull. A partial pull is never saved.
const pulls = new WeakMap(),
  nearby = new Map();
function beside(p, i, step) {
  const dir = Math.sign(step),
    n = p.hits.length;
  for (let k = 0; k < Math.abs(step); k++) {
    for (let j = 0; j < n; j++) {
      i = (i + dir + n) % n;
      if (i === p.index || allowedMatch(p, p.hits[i])) break;
    }
  }
  return i;
}
function releaseDirection(dx, width, speed) {
  const threshold = clamp(width * 0.3, 22, 72);
  return Math.abs(dx) >= threshold ||
    (Math.abs(dx) >= 17 && Math.sign(speed) === Math.sign(dx) && Math.abs(speed) > 0.47)
    ? -Math.sign(dx)
    : 0;
}
function peekSize(g) {
  return Math.min(72, g.w * 0.265, Math.max(33, g.w * 0.205));
}
function canPull(p) {
  return (
    p.obj?.img &&
    p.hits?.length > 1 &&
    !p.searching &&
    !p.loading &&
    !p.error &&
    beside(p, p.index, 1) !== p.index
  );
}
function shownIndex(p) {
  return review?.p === p ? review.sequence[review.index].i : p.index;
}
function adjacentMovie(p, i, warm = false) {
  if (i === p.index) return p.obj;
  const h = p.hits[i];
  let o = nearby.get(h);
  if ((!o || o.failed) && warm) {
    // Only prefetch bounded, packed frame sheets. Remote sources decode on demand.
    o = make(h.k, h.at);
    nearby.set(h, o);
    if (nearby.size > 8) nearby.delete(nearby.keys().next().value);
  }
  return o;
}
function warmEdges(p) {
  if (!canPull(p) || navigator.connection?.saveData) return;
  const i = shownIndex(p);
  for (const j of [beside(p, i, -1), beside(p, i, 1)]) {
    if (p.hits[j].pack) adjacentMovie(p, j, true);
  }
}
function shaping() {
  return (
    fingers.size &&
    [...fingers.values()].some(
      (d) => d.kind === 'link' || d.grip || d.p.open || (d.moved && d.kind !== 'slide'),
    )
  );
}
function pullStart(d) {
  const p = d.p,
    g = p.geom;
  if (!g || d.kind === 'link' || !canPull(p)) return;
  const edge = peekSize(g);
  d.edge = d.x < g.x + edge ? -1 : d.x > g.x + g.w - edge ? 1 : 0;
  if (d.edge && d.kind === 'rim') d.kind = 'move';
  d.page = g.w - 2 * edge;
  d.last = d.stamp;
  d.allowPull = true;
  pulls.delete(p);
  warmEdges(p);
}
function pullMove(d, e) {
  const p = d.p,
    dx = d.x - d.x0,
    dy = d.y - d.y0;
  if (
    !d.moved &&
    d.allowPull &&
    fingers.size === 1 &&
    (!d.lifted || d.edge) &&
    (d.edge || d.inPreview) &&
    Math.abs(dx) > Math.abs(dy) * 1.34 &&
    (d.kind === 'move' || d.edge)
  ) {
    d.kind = 'slide';
    d.slideStart = performance.now();
  }
  if (d.kind !== 'slide') return false;
  const elapsed = e.timeStamp - d.last;
  if (elapsed > 0) d.speed = (dx - (d.shift || 0)) / elapsed;
  d.last = e.timeStamp;
  d.shift = dx;
  const at = clamp(dx / d.page, -1, 1);
  pulls.set(p, { at, started: d.slideStart });
  if (Math.abs(dx) > 13) {
    const i = beside(p, shownIndex(p), -Math.sign(dx));
    adjacentMovie(p, i, true);
  }
  return true;
}
function settlePage(p, at) {
  if (reduce || Math.abs(at) < 0.002) pulls.delete(p);
  else pulls.set(p, { at, from: at, time: performance.now() });
  dirty = true;
}
function releasePage(d, e, cancel) {
  const p = d.p,
    s = review?.p === p ? review : null;
  if (
    d.kind !== 'slide' &&
    !(d.allowPull && d.edge && !d.moved && e.timeStamp - d.stamp < 290) &&
    !d.inPreview
  )
    return false;
  const at = pulls.get(p)?.at || 0;
  const dir =
    d.kind === 'slide'
      ? releaseDirection(d.shift, d.page, e.timeStamp - d.last < 110 ? d.speed : 0)
      : d.moved
        ? 0
        : d.edge || 1;
  if (cancel || !dir || !canPull(p) || (d.inPreview && s !== d.inPreview) || fingers.size) {
    settlePage(p, at);
    return true;
  }
  const i = beside(p, shownIndex(p), dir);
  if (i === shownIndex(p)) {
    settlePage(p, at);
    return true;
  }
  const o = adjacentMovie(p, i, true);
  settlePage(p, at + dir);
  if (s) {
    s.sequence[(s.index + dir + s.sequence.length) % s.sequence.length].o = o;
    stepBrowse(dir, s.direct);
  } else {
    focusInk = p;
    startBrowse(2, dir, null, true);
  }
  return true;
}
function advancePulls(now) {
  for (const p of forms) {
    const a = pulls.get(p);
    if (a?.time == null) continue;
    const t = clamp((now - a.time) / 210, 0, 1);
    a.at = a.from * (1 - t) ** 3;
    if (t === 1) pulls.delete(p);
    dirty = true;
  }
  if (review?.direct && review.phase === 'ready' && !fingers.size) endBrowse(true);
}
// Locate the outer arc of an arbitrary path so each peek shows the middle
// of its film, even on a sloping or S-shaped stroke.
function peekY(g, x, loop) {
  let distance = Infinity,
    y = g.cy;
  const crossings = [];
  for (let i = 0; i < g.nodes.length; i++) {
    const a = g.nodes[i],
      b = g.nodes[(i + 1) % g.nodes.length];
    if (loop || i + 1 < g.nodes.length) {
      if (a.x <= x !== b.x <= x) crossings.push(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x));
    }
    if (Math.abs(a.x - x) < distance) {
      distance = Math.abs(a.x - x);
      y = a.y;
    }
  }
  if (loop && crossings.length > 1) {
    crossings.sort((a, b) => a - b);
    let span = 0;
    for (let j = 1; j < crossings.length; j += 2)
      if (crossings[j] - crossings[j - 1] > span) {
        span = crossings[j] - crossings[j - 1];
        y = (crossings[j] + crossings[j - 1]) / 2;
      }
  } else if (crossings.length)
    y = crossings.reduce((v, a) => (Math.abs(a - g.cy) < Math.abs(v - g.cy) ? a : v));
  return y;
}
function drawPages(p, now, f, o) {
  const g = p.geom,
    w = peekSize(g),
    step = g.w - 2 * w,
    at = pulls.get(p)?.at || 0,
    base = shownIndex(p);
  const pending = review?.p === p && !review.value && review.phase !== 'original';
  const l = g.x - 3,
    r = g.x + g.w + 3,
    top = g.y - 3,
    h = g.h + 6;
  // Each panel is composited through the same ink mask. Source-in would
  // erase its siblings each time a new film was drawn.
  brush.globalCompositeOperation = 'source-atop';
  const lines = [];
  for (let k = -2; k <= 2; k++) {
    const x = g.cx + (k + at) * step,
      lo = Math.max(l, x - step / 2),
      hi = Math.min(r, x + step / 2);
    if (hi <= lo) continue;
    const j = beside(p, base, k);
    const v = !k && !pending ? o : adjacentMovie(p, j);
    const slide = clamp(Math.abs(k + at), 0, 1),
      sign = x < g.cx ? -1 : 1;
    const center = (hi + lo) / 2;
    const cy = peekY(g, center, p.loop);
    const ph = Math.max(hi - lo, ((p.loop ? h * 0.74 : g.thick * 1.15) * 4) / 3);
    const wide = Math.max(step + 4, (h * 4) / 3);
    const scale = slide * slide * (3 - 2 * slide);
    const fw = wide + (ph - wide) * scale,
      fh = fw * 0.75;
    const u = center - fw / 2,
      b = g.cy + (cy - g.cy) * scale - fh / 2;
    brush.save();
    brush.beginPath();
    brush.rect(lo - 0.5, top, hi - lo + 1, h);
    brush.clip();
    if (v?.img) {
      const start = pulls.get(p)?.started;
      const phase =
        k === 0 ? f : !reduce && start && k * at < 0 ? (0.5 + ((now - start) * 0.012) / v.len) % 1 : 0.5;
      const frame = clamp(v.from + Math.floor(phase * v.len), 0, 35);
      const sx = (frame % 6) * 192,
        sy = Math.floor(frame / 6) * 144;
      if (b > top || b + fh < top + h) brush.drawImage(v.img, sx, sy, 192, 144, lo - 1, top, hi - lo + 2, h);
      brush.drawImage(v.img, sx, sy, 192, 144, u, b, fw, fh);
    } else {
      cover(p.hits[j].k, u, b, fw, fh, brush);
    }
    if (slide > 0.01) {
      const shadow = brush.createLinearGradient(lo, 0, hi, 0);
      shadow.addColorStop(sign > 0 ? 0 : 1, 'rgba(0,0,0,' + 0.46 * slide + ')');
      shadow.addColorStop(sign > 0 ? 1 : 0, 'rgba(0,0,0,' + 0.03 * slide + ')');
      brush.fillStyle = shadow;
      brush.fillRect(lo, top, hi - lo, h);
    }
    if (lo > l + 0.5) lines.push(lo);
    if (Math.abs(at) < 0.24 && k && hi - lo > 15) {
      const sr = clamp(w / 46, 0.72, 1);
      brush.save();
      brush.translate(center, cy);
      brush.scale(sign * sr, sr);
      brush.lineCap = 'round';
      brush.lineJoin = 'round';
      brush.globalAlpha = 1 - Math.abs(at) / 0.24;
      brush.beginPath();
      brush.moveTo(-3.5, -7);
      brush.lineTo(3.5, 0);
      brush.lineTo(-3.5, 7);
      brush.strokeStyle = '#090c0ddd';
      brush.lineWidth = 6;
      brush.stroke();
      brush.strokeStyle = 'white';
      brush.lineWidth = 2.8;
      brush.stroke();
      brush.restore();
    }
    brush.restore();
  }
  for (const x of lines) {
    brush.fillStyle = '#0009';
    brush.fillRect(x - 2, top, 4, h);
    brush.fillStyle = '#fff';
    brush.fillRect(x - 1, top, 2, h);
  }
}
// Drag the small caption in any direction to move even a thin, horizontal
// stroke. Reuse the ordinary clay gesture so drops, joins and undo stay intact.
function bindGrip(rail) {
  rail.addEventListener('pointerdown', (e) => {
    if (review || !focusInk || e.button !== 0 || drag || fingers.size || !e.target.closest('.who')) return;
    const p = focusInk;
    previousTable = tableState();
    baseline = revisionOf(previousTable);

    canvas.setPointerCapture(e.pointerId);
    inkDown(e, { p });
    const d = fingers.get(e.pointerId);
    d.allowPull = false;
    d.edge = 0;
    d.grip = true;
    e.preventDefault();
  });
  // A pointer captured by the canvas cannot also click the title on release.
}

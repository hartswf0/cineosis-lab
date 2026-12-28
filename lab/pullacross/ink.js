'use strict';
// The paper and the cutting table share the same archive, sound clock and edits.
let drawing = true,
  forms = [],
  focusInk = null,
  inkNumber = 0,
  paperTime = 0;
const fingers = new Map(),
  sketchKey = 'cineosis.motion-paper.1',
  tones = ['#ffb900', '#0089e4', '#f44e2c', '#009770'];
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = () => Math.min(W, H, 610);
const pX = (p) => p.x * W,
  pY = (p) => p.y * H;
function timedPath(points) {
  // Keep event timestamps. Equal-length resampling alone loses acceleration.
  const last = points.at(-1),
    duration = Math.max(1, last.t - points[0].t);
  let j = 1,
    xy = [],
    vel = [],
    norm = 0;
  for (let i = 0; i <= 6; i++) {
    let at = points[0].t + (duration * i) / 6;
    while (j < points.length - 1 && points[j].t < at) j++;
    let a = points[j - 1],
      b = points[j],
      f = clamp((at - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
    let pos = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    if (i) {
      let x = pos.x - xy[i - 1].x,
        y = pos.y - xy[i - 1].y;
      let gain = 1 / Math.sqrt(1 + Math.hypot(x, y));
      vel.push(x * gain, y * gain);
      norm += (x * x + y * y) * gain * gain;
    }
    xy.push(pos);
  }
  return norm < 1 ? null : vel.map((v) => v / Math.sqrt(norm));
}
function makeShape(points) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  let w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...ys) - Math.min(...ys),
    size = Math.max(w, h);
  let query = timedPath(points);
  if (!query || size < 23) {
    hint('Draw a longer movement');
    return;
  }
  const cx = Math.min(...xs) + w / 2,
    cy = Math.min(...ys) + h / 2;
  const loop = gap(points[0], points.at(-1)) < size * 0.32 && Math.min(w, h) > size * 0.25;
  const scale = clamp(size / unit(), loop ? 0.31 : 0.24, loop ? 0.56 : 0.49) / size;
  let path = points
    .filter((_, i) => i % Math.ceil(points.length / 90) === 0 || i === points.length - 1)
    .map((p) => [
      (p.x - cx) * scale,
      (p.y - cy) * scale,
      (p.t - points[0].t) / Math.max(1, points.at(-1).t - points[0].t),
    ]);
  const p = {
    id: ++inkNumber,
    x: cx / W,
    y: cy / H,
    path,
    query,
    loop,
    color: tones[(inkNumber - 1) % tones.length],
    born: performance.now(),
    index: 0,
  };
  if (forms.length >= 8) removeShape(forms[0]);
  forms.push(p);
  focusInk = p;
  keepOnPaper(p, cx, cy);
  searchInk(p);
  saveInk();
  scratch(0.14);
}
function searchInk(p) {
  p.searching = true;
  p.version = (p.version || 0) + 1;
  worker.postMessage({ inkId: p.id, query: p.query, version: p.version });
}
function receiveInk(d) {
  const p = d.inkId === -1 ? exampleInk : forms.find((s) => s.id === d.inkId);
  if (!p || p.version !== d.version) return;
  p.checked = d.checked;
  p.searching = false;
  // Keep an immediate, frame-accurate sheet within striking distance of the
  // best result. Subsequent pulls also explore moments outside the sheets.
  const top = d.unique[0],
    fast = d.fast[0];
  if (!top) {
    p.error = true;
    dirty = true;
    return;
  }
  let first = top;
  if (fast && (p === exampleInk || fast.score >= top.score - 0.085)) first = fast;
  const seen = new Set();
  const local = d.fast.filter((h) => h.score >= top.score - 0.105);
  const candidates = [
    first,
    ...local.slice(0, 4),
    ...d.unique.slice(0, 4),
    ...local.slice(4, 7),
    ...d.unique,
    ...d.fast,
  ].filter((h) => h && !seen.has(h.family) && seen.add(h.family));
  if (!candidates.length) {
    p.error = true;
    dirty = true;
    return;
  }
  p.hits = candidates;
  let i = p.saved ? candidates.findIndex((h) => h.k === p.saved.k && h.at === p.saved.at) : -1;
  if (i < 0 && p.saved && tracks.lookup.has(p.saved.k)) {
    candidates.unshift(p.saved);
    i = 0;
  }
  if (i < 0)
    i = Math.max(
      0,
      candidates.findIndex((h) => !forms.some((a) => a !== p && a.want?.k === h.k)),
    );
  p.fast = d.fast;
  if (p === exampleInk) {
    playHit(p, 0);
    return;
  }
  playHit(p, i);
}
function playHit(p, idx, attempt = 0) {
  if (!p.hits?.length || p.searching) return;
  let i = (idx + p.hits.length) % p.hits.length;
  if (p.mate?.want?.k === p.hits[i].k && p.hits.length > 1) i = (i + 1) % p.hits.length;
  const hit = p.hits[i],
    o = make(hit.k, hit.at);
  p.want = hit;
  p.index = i;
  p.loading = true;
  p.error = false;
  dirty = true;
  const stamp = (p.stamp = (p.stamp || 0) + 1);
  function win(obj, h) {
    if (stamp !== p.stamp || (p !== exampleInk && !forms.includes(p)) || !p.loading || obj.failed) return;
    p.loading = false;
    p.obj = obj;
    p.hit = p.saved = h;
    p.want = h;
    p.origin = performance.now();
    if (h !== hit) {
      let j = p.hits.findIndex((a) => a.k === h.k && a.at === h.at);
      if (j < 0) {
        p.hits.splice(i, 0, h);
        j = i;
      }
      p.index = j;
    }
    p.pulse = 1;
    dirty = true;
    saveInk();
  }
  o.ready.then((ob) => {
    if (stamp !== p.stamp || (p !== exampleInk && !forms.includes(p)) || !p.loading) return;
    if (!ob.failed) return win(ob, hit);
    if ((p.saved?.k === hit.k && p.saved?.at === hit.at) || attempt >= 3) {
      p.loading = false;
      p.error = true;
      dirty = true;
      return;
    }
    const alt = p.hits.findIndex((h, j) => j > i && h.pack);
    playHit(p, alt < 0 ? i + 1 : alt, attempt + 1);
  });
  // On slow remote seeks race the request against a closely ranked local
  // excerpt. Never display a thumbnail as a moving result.
  if (!hit.pack && !(p.saved?.k === hit.k && p.saved?.at === hit.at))
    setTimeout(() => {
      if (stamp !== p.stamp || (p !== exampleInk && !forms.includes(p)) || !p.loading) return;
      const f = p.hits.find(
        (h, j) =>
          j > i && h.pack && h.k !== p.obj?.k && h.k !== p.mate?.want?.k && h.score > hit.score - 0.17,
      );
      if (f) make(f.k, f.at).ready.then((ob) => win(ob, f));
    }, 1700);
}
function saveInk() {
  try {
    localStorage.setItem(
      sketchKey,
      JSON.stringify(
        forms.map((p) => ({
          id: p.id,
          x: p.x,
          y: p.y,
          path: p.path,
          query: p.query,
          loop: p.loop,
          color: p.color,
          mate: p.mate?.id,
          saved: p.hit || p.saved,
        })),
      ),
    );
  } catch {}
}
function restoreInk() {
  try {
    let raw = JSON.parse(localStorage.getItem(sketchKey) || '[]').slice(-8);
    for (let r of raw) {
      if (!Array.isArray(r.path) || r.path.length < 2 || r.query?.length !== 12) continue;
      inkNumber = Math.max(inkNumber, r.id);
      let p = { ...r, mate: null, index: 0 };
      forms.push(p);
      searchInk(p);
    }
    for (let p of forms) {
      p.mate = forms.find((a) => a.id === raw.find((r) => r.id === p.id).mate);
      keepOnPaper(p, pX(p), pY(p));
    }
    focusInk = forms.at(-1);
  } catch {}
}
function unjoin(p) {
  if (p.mate) {
    p.mate.mate = null;
    p.mate = null;
  }
}
function removeShape(p) {
  unjoin(p);
  forms = forms.filter((q) => q !== p);
  if (focusInk === p) focusInk = forms.at(-1);
  saveInk();
  dirty = true;
}
function inkAudio() {
  if (!focusInk?.obj) return [];
  const p = focusInk;
  if (p.mate?.obj && !p.open) return [p.obj, p.mate.obj];
  return [p.obj];
}
function switchPaper(on) {
  stopVoice();
  drawing = on;
  dirty = true;
  resetFingers();
  msg.style.opacity = 0;
  if (!on) {
    arrange(false);
    hint('Pull clips together · tap the pen to draw', 2400);
  }
}
function resetFingers() {
  for (const d of fingers.values()) clearTimeout(d.timer);
  fingers.clear();
  for (let p of forms) {
    p.open = false;
    p.dx = p.dy = p.z = p.v = 0;
    if (W && H) keepOnPaper(p, pX(p), pY(p));
  }
}
function editPair(p) {
  let b = p.mate;
  if (!b) return;
  if (!p.obj || !b?.obj || p.obj.k === b.obj.k) {
    hint('Wait for two different clips');
    return;
  }
  invalidate();
  const dupe = (q) => ({
    ...q.obj,
    run: true,
    t: q.obj.from,
    dest: null,
    x: pX(q),
    y: pY(q),
    changed: true,
  });
  updateScene(dupe(p), dupe(b));
  study(false);
  switchPaper(false);
}
function keepOnPaper(p, x, y) {
  let r = unit() * 0.145;
  p.x = clamp(x, r, W - r) / W;
  p.y = clamp(y, Math.min(r + 24, H * 0.28), H - r - 15) / H;
}
function strokePath(nodes, closed) {
  const a = new Path2D();
  a.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < nodes.length - 1; i++) {
    let p = nodes[i],
      q = nodes[i + 1];
    a.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  a.lineTo(nodes.at(-1).x, nodes.at(-1).y);
  if (closed) a.closePath();
  return a;
}
function where(x, y) {
  for (let p of forms.slice().reverse()) {
    if (!p.geom) continue;
    let g = p.geom,
      d = Math.hypot(x - pX(p), y - pY(p));
    if (d < 26) return { p, rim: false };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = g.thick + 22;
    let contact = ctx.isPointInStroke(g.path, x, y) || (p.loop && ctx.isPointInPath(g.path, x, y));
    ctx.lineWidth = Math.max(2, g.thick - 38);
    const inner = ctx.isPointInStroke(g.path, x, y) || (p.loop && ctx.isPointInPath(g.path, x, y));
    ctx.restore();
    if (contact) return { p, rim: !inner && d > 35 };
  }
}
function linkCenter(p) {
  const q = p.mate;
  return {
    x: (pX(p) + pX(q)) / 2 + (p.bowX || q.bowX || 0),
    y: (pY(p) + pY(q)) / 2 + (p.bowY || q.bowY || 0),
  };
}
function join(p, q) {
  unjoin(q);
  p.mate = q;
  q.mate = p;
  let dx = pX(p) - pX(q),
    dy = pY(p) - pY(q);
  const m = linkCenter(p),
    u = unit();
  // Make room along the long axis. Both images remain available under a thumb.
  const vertical = H > W;
  const sign = vertical ? (dy < 0 ? -1 : 1) : dx < 0 ? -1 : 1;
  let side = clamp((vertical ? dx : dy) * 0.44, -0.13 * u, 0.13 * u);
  const extent = (v, axis) =>
    Math.max(...v.path.map((t) => Math.abs(t[axis]))) * u + (v.loop ? 0.052 : 0.134) * u;
  let a = extent(p, vertical ? 1 : 0),
    b = extent(q, vertical ? 1 : 0);
  let span = vertical ? H : W,
    first = sign < 0 ? a : b,
    second = sign < 0 ? b : a;
  const pad = vertical ? 62 : 20;
  let interval = clamp(a + b + u * 0.21, u * 0.49, Math.max(u * 0.49, span - 2 * pad - a - b));
  const lo = first + pad,
    hi = span - pad - second;
  const mid =
    lo + interval / 2 > hi - interval / 2
      ? span / 2
      : clamp(vertical ? m.y : m.x, lo + interval / 2, hi - interval / 2);
  const cross = vertical ? W : H;
  const lateral = clamp(vertical ? m.x : m.y, cross * 0.41, cross * 0.59);
  for (const [s, k] of [
    [p, 1],
    [q, -1],
  ]) {
    let a = pX(s),
      b = pY(s);
    const along = mid + (k * sign * interval) / 2,
      across = lateral + k * side;
    keepOnPaper(s, vertical ? across : along, vertical ? along : across);
    s.dx = a - pX(s);
    s.dy = b - pY(s);
    s.pulse = 1;
  }
  if (p.want && p.want.k === q.want?.k) playHit(p, p.index + 1);
  scratch(0.32);
}
function inkDown(e) {
  let x = e.clientX,
    y = e.clientY;
  if (x > W - 91 && y < 55 && !fingers.size) {
    switchPaper(false);
    return;
  }
  msg.style.opacity = 0;
  const knot = forms.find((p) => p.mate && gap({ x, y }, linkCenter(p)) < 22);
  const { p, rim } = knot ? { p: knot } : where(x, y) || {};
  if (p && [...fingers.values()].some((f) => f.p === p)) return;
  let d = {
    x,
    y,
    x0: x,
    y0: y,
    stamp: e.timeStamp,
    began: performance.now(),
    moved: false,
    p,
    kind: knot ? 'link' : p ? (rim ? 'rim' : 'move') : 'draw',
  };
  if (p) {
    focusInk = p;
    d.ox = pX(p);
    d.oy = pY(p);
    d.orig = p.path;
    d.idx = p.index;
    d.base = p.mate ? Math.hypot(pX(p) - pX(p.mate), pY(p) - pY(p.mate)) : 0;
    forms = forms.filter((q) => q !== p).concat(p);
  } else d.line = [{ x, y, t: e.timeStamp }];
  fingers.set(e.pointerId, d);
  dirty = true;
}
function tryNext(d, delta) {
  let p = d.p;
  if (!p.hits || !p.obj || p.searching) return;
  let n = Math.max(0, Math.floor(delta / Math.max(54, unit() * 0.155)));
  if (n === (d.rank || 0)) return;
  d.rank = n;
  scratch(0.13);
  clearTimeout(d.timer);
  d.timer = setTimeout(() => playHit(p, d.idx + n), 90);
}
function inkMove(e) {
  let d = fingers.get(e.pointerId),
    x = e.clientX,
    y = e.clientY,
    p = d.p;
  if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < (d.kind === 'draw' ? 4 : 7)) return;
  d.moved = true;
  dirty = true;
  const dx = x - d.x,
    dy = y - d.y;
  d.x = x;
  d.y = y;
  if (d.kind === 'draw') {
    for (let a of e.getCoalescedEvents?.() || [])
      d.line.push({ x: a.clientX, y: a.clientY, t: a.timeStamp });
    d.line.push({ x, y, t: e.timeStamp });
    if (d.line.length > 900) d.line = d.line.filter((_, i) => i % 2 === 0);
    return;
  }
  p.open = false;
  if (d.kind === 'link') {
    if (!p.mate) return;
    p.bowX = x - d.x0;
    p.bowY = y - d.y0;
    tryNext(d, Math.hypot(p.bowX, p.bowY));
    return;
  }
  if (d.kind === 'rim') {
    let u = unit();
    p.path = d.orig.map(([a, b, t]) => {
      let f = Math.exp(-((d.ox + a * u - d.x0) ** 2 + (d.oy + b * u - d.y0) ** 2) / (u * 0.19) ** 2);
      return [
        clamp(a + ((x - d.x0) * f) / u, -0.53, 0.53),
        clamp(b + ((y - d.y0) * f) / u, -0.53, 0.53),
        t,
      ];
    });
    return;
  }
  keepOnPaper(p, d.ox + x - d.x0, d.oy + y - d.y0);
  p.dx = clamp((p.dx || 0) - dx * 0.7, -48, 48);
  p.dy = clamp((p.dy || 0) - dy * 0.7, -48, 48);
  if (p.mate) tryNext(d, Math.hypot(pX(p) - pX(p.mate), pY(p) - pY(p.mate)) - d.base);
  else {
    d.target = forms.filter((q) => q !== p && !q.mate).sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (d.target && distance(p, d.target) > unit() * 0.38) d.target = null;
  }
}
function distance(p, q) {
  return Math.hypot(pX(p) - pX(q), pY(p) - pY(q));
}
function inkUp(e, cancel = false) {
  const d = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  dirty = true;
  const p = d.p;
  clearTimeout(d.timer);
  if (d.kind === 'draw') {
    if (cancel) return;
    if (!d.moved) {
      if (
        !forms.length &&
        exampleInk?.obj &&
        Math.abs(d.x - W / 2) < unit() * 0.46 &&
        Math.abs(d.y - pY(exampleInk)) < unit() * 0.27
      ) {
        const s = exampleInk;
        let p = { ...s, id: ++inkNumber, obj: s.obj, hit: s.hit, want: s.hit, pulse: 1 };
        forms.push(p);
        focusInk = p;
        saveInk();
        return;
      }
      hint(
        forms.length
          ? 'Hold a shape to enlarge · drag to the filmstrip to remove'
          : 'Draw a line, a turn or a loop',
      );
      return;
    }
    let a = d.line.at(-1);
    if (e.timeStamp - a.t > 40 || gap(a, { x: e.clientX, y: e.clientY }) > 2)
      d.line.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    makeShape(d.line);
    return;
  }
  p.open = false;
  if (cancel) {
    p.path = d.orig;
    keepOnPaper(p, d.ox, d.oy);
    p.bowX = p.bowY = 0;
    return;
  }
  if (d.moved && p.mate && d.kind === 'move' && distance(p, p.mate) < unit() * 0.22) {
    join(p, p.mate);
    saveInk();
    return;
  }
  if (!d.moved) {
    if (d.kind === 'link') {
      if (e.timeStamp - d.stamp > 460) {
        unjoin(p);
        hint('Released', 1000);
      } else editPair(p);
    } else if (e.timeStamp - d.stamp < 340 && p.hits?.length) {
      playHit(p, p.index + 1);
      scratch(0.09);
    }
  } else if (d.kind === 'move' && e.clientY >= H) {
    removeShape(p);
    scratch(0.2);
  } else if (
    d.kind === 'move' &&
    !p.mate &&
    d.target &&
    !d.target.mate &&
    forms.includes(d.target) &&
    distance(p, d.target) < unit() * 0.39
  )
    join(p, d.target);
  else if (d.kind === 'rim') {
    const q = timedPath(p.path.map(([x, y, t]) => ({ x: x * unit(), y: y * unit(), t: t * 1000 })));
    if (q) {
      p.query = q;
      p.hit = p.saved = null;
      p.stamp = (p.stamp || 0) + 1;
      p.error = false;
      searchInk(p);
      scratch(0.14);
    }
  } else if (d.rank != null && p.index !== (d.idx + d.rank) % p.hits.length) playHit(p, d.idx + d.rank);
  saveInk();
}
// Paint the movie through the actual stroke. Open gestures have a soft
// round brush, while a closed contour also includes the enclosed region.
const skin = document.createElement('canvas'),
  brush = skin.getContext('2d');
function shapeGeometry(p, now) {
  let u = unit(),
    z = clamp(p.z || 0, 0, 1.04),
    x = pX(p) * (1 - z) + (W / 2) * z,
    y = pY(p) * (1 - z) + (H / 2) * z;
  const alive = reduce ? 0 : 1;
  const start = p.born ? Math.exp(-Math.max(0, now - p.born) / 155) : 0;
  const grow = 1 + 0.12 * (p.pulse || 0) - 0.24 * start;
  let nodes = p.path.map(([a, b, t]) => {
    const flutter = 1 + alive * 0.021 * Math.sin(6.283 * t * 2 + now * 0.003 + p.id);
    let inertia = alive * (0.2 + 1.8 * Math.hypot(a, b));
    if (p.mate && !p.open) {
      // Pull the near side of the mask into the shared, flexible neck.
      const m = linkCenter(p),
        dx = m.x - x,
        dy = m.y - y,
        len = Math.hypot(dx, dy) || 1;
      const toward = Math.max(0, (a * dx + b * dy) / len);
      let force = Math.min(0.18, (len / u) * 0.31) * Math.min(1, toward * 3.8) ** 2;
      a += (dx / len) * force;
      b += (dy / len) * force;
    }
    return {
      x: x + u * a * grow * flutter + inertia * (p.dx || 0),
      y: y + u * b * grow * flutter + inertia * (p.dy || 0),
      t,
    };
  });
  let thick = u * (p.loop ? 0.104 : 0.267) * grow;
  let xx = nodes.map((a) => a.x),
    yy = nodes.map((a) => a.y);
  let w = Math.max(...xx) - Math.min(...xx) + thick,
    h = Math.max(...yy) - Math.min(...yy) + thick;
  let cx = (Math.max(...xx) + Math.min(...xx)) * 0.5,
    cy = (Math.max(...yy) + Math.min(...yy)) * 0.5;
  let factor = 1 + (Math.min((W * 0.92) / w, (H * 0.81) / h, 2.75) - 1) * z;
  for (let a of nodes) {
    a.x = (a.x - cx) * factor + cx + (W / 2 - cx) * z;
    a.y = (a.y - cy) * factor + cy + (H / 2 - cy) * z;
  }
  cx += (W / 2 - cx) * z;
  cy += (H / 2 - cy) * z;
  w *= factor;
  h *= factor;
  thick *= factor;
  p.geom = { path: strokePath(nodes, p.loop), nodes, thick, x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
}
function imprint(c, p, width, color) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = p.geom.thick + width;
  if (p.loop) c.fill(p.geom.path);
  c.stroke(p.geom.path);
}
function textInk(t, x, y, size = 12, color = '#151515', align = 'center', font = 'system-ui') {
  ctx.font = '650 ' + size + 'px ' + font;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}
function dotInk(x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function traceInk(g, f, color) {
  let path = g.path,
    pts = g.nodes;
  let j = 1;
  while (j < pts.length - 1 && pts[j].t < f) j++;
  let a = pts[j - 1],
    b = pts[j],
    u = clamp((f - a.t) / (b.t - a.t || 1), 0, 1),
    x = a.x + (b.x - a.x) * u,
    y = a.y + (b.y - a.y) * u;
  ctx.save();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#0009';
  ctx.stroke(path);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#fff';
  ctx.setLineDash([3, 5]);
  ctx.stroke(path);
  ctx.restore();
  dotInk(x, y, 6, '#fff');
  dotInk(x, y, 4.6, '#111');
  dotInk(x, y, 3.5, color);
}
function phaseInk(p, now) {
  if (voice && sig.startsWith('ink') && (p === focusInk || p === focusInk?.mate))
    return (ac.currentTime - clock) % 1;
  return reduce && !p.open ? 0 : ((now - (p.origin || 0)) / 1000) % 1;
}
function paintShape(p, now, example = false) {
  const g = p.geom,
    f = phaseInk(p, now),
    o = p.obj;
  let ratio = Math.min(2, devicePixelRatio || 1, 900 / Math.max(g.w, g.h));
  let width = Math.ceil((g.w + 6) * ratio),
    height = Math.ceil((g.h + 6) * ratio);
  if (skin.width < width || skin.height < height) {
    skin.width = Math.max(skin.width, width + 64);
    skin.height = Math.max(skin.height, height + 64);
  }
  let a = g.x - 3,
    b = g.y - 3;
  brush.setTransform(ratio, 0, 0, ratio, -a * ratio, -b * ratio);
  brush.clearRect(a - 2, b - 2, skin.width / ratio + 4, skin.height / ratio + 4);
  imprint(brush, p, 0, '#181815');
  brush.globalCompositeOperation = 'source-in';
  if (o?.img) {
    let j = Math.min(35, o.from + Math.floor(f * 12));
    let w = Math.max(g.w + 6, ((g.h + 6) * 4) / 3),
      h = w * 0.75;
    brush.drawImage(
      o.img,
      (j % 6) * 192,
      Math.floor(j / 6) * 144,
      192,
      144,
      g.cx - w / 2,
      g.cy - h / 2,
      w,
      h,
    );
  } else {
    let shade = brush.createLinearGradient(a, b, a + g.w, b + g.h);
    shade.addColorStop(0, '#15191a');
    shade.addColorStop(0.5, '#414744');
    shade.addColorStop(1, '#191919');
    brush.fillStyle = shade;
    brush.fillRect(a, b, g.w + 6, g.h + 6);
  }
  brush.globalCompositeOperation = 'source-over';
  ctx.save();
  imprint(ctx, p, 11, '#fff');
  imprint(ctx, p, 7, p.color);
  ctx.drawImage(skin, 0, 0, width, height, a, b, width / ratio, height / ratio);
  if (!p.open) traceInk(g, f, p.color);
  if (!example) {
    let label = p.error
      ? 'Unavailable · tap for next'
      : p.loading || p.searching
        ? 'Finding motion…'
        : o?.name || '';
    if (label) {
      const cap = Math.max(118, Math.min(210, W * 0.49, g.w + 50));
      ctx.font = '650 11px system-ui';
      if (ctx.measureText(label).width > cap - 32) {
        while (label.length && ctx.measureText(label + '…').width > cap - 32) label = label.slice(0, -1);
        label += '…';
      }
      let bw = ctx.measureText(label).width + 26,
        x = clamp(g.cx, bw / 2 + 3, W - bw / 2 - 3),
        y = clamp(g.y + g.h + 18, 26, H - 44);
      if (p.mate && pY(p.mate) > pY(p) + 45) y = clamp(g.y - 17, 68, H - 35);
      if (p.mate && Math.abs(pY(p) - pY(p.mate)) < 50) y = clamp(g.y + g.h + 18, 60, H - 42);
      if (p.open) y = H - 30;
      ctx.fillStyle = '#151716';
      box(ctx, x - bw / 2, y - 11, bw, 22, 11);
      ctx.fill();
      dotInk(x - bw / 2 + 10, y, 3.7, p.color);
      textInk(label, x + 5, y + 4, 11, 'white');
    }
  }
  ctx.restore();
}
function neck(p, q, m, pre = false) {
  let a = { x: pX(p), y: pY(p) },
    b = { x: pX(q), y: pY(q) };
  let length = gap(a, m) + gap(b, m),
    radius = unit() * 0.117;
  const waist = clamp((radius * radius * 1.8) / Math.max(1, length), 5, radius * 0.65);
  function strand(k) {
    let path = new Path2D();
    let dir = Math.atan2(b.y - a.y, b.x - a.x);
    let angleA = Math.atan2(m.y - a.y, m.x - a.x),
      angleB = Math.atan2(b.y - m.y, b.x - m.x);
    function edge(v, ang, r) {
      return [v.x - Math.sin(ang) * r, v.y + Math.cos(ang) * r];
    }
    function step(v, t, d) {
      return [v[0] + d * Math.cos(t), v[1] + d * Math.sin(t)];
    }
    for (let s of [1, -1]) {
      let u = s > 0 ? a : b,
        v = s > 0 ? b : a,
        al = s > 0 ? angleA : angleB,
        be = s > 0 ? angleB : angleA;
      let l = edge(u, al, s * (radius + k)),
        c = edge(m, dir, s * (waist + k)),
        r = edge(v, be, s * (radius + k));
      let h = gap(u, m) * s * 0.45,
        j = gap(v, m) * s * 0.45;
      path.lineTo(...l);
      path.bezierCurveTo(...step(l, al, h), ...step(c, dir, -h * 0.65), ...c);
      path.bezierCurveTo(...step(c, dir, j * 0.65), ...step(r, be, -j), ...r);
    }
    path.closePath();
    return path;
  }
  let gr = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  gr.addColorStop(0, p.color);
  gr.addColorStop(1, q.color);
  ctx.save();
  ctx.globalAlpha = pre ? 0.62 : 1;
  ctx.fillStyle = '#fff';
  ctx.fill(strand(3));
  ctx.fillStyle = gr;
  ctx.fill(strand(0));
  // Carry the footage all the way into the bridge on both sides.
  if (!pre && p.obj?.img && q.obj?.img) {
    ctx.clip(strand(-3));
    ctx.globalAlpha = 0.63;
    for (const [o, v] of [
      [p, a],
      [q, b],
    ]) {
      const t = Math.atan2(v.y - m.y, v.x - m.x),
        dist = gap(m, v) + radius;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(t);
      ctx.beginPath();
      ctx.rect(0, -dist, dist, dist * 2);
      ctx.clip();
      ctx.rotate(-t);
      film(
        o.obj,
        o.obj.from + phaseInk(o, performance.now()) * 12,
        -dist * 1.25,
        -dist,
        dist * 2.5,
        dist * 2,
      );
      ctx.restore();
    }
  }
  ctx.restore();
}
function joinDot(m, pre) {
  let { x, y } = m;
  dotInk(x, y, 18, 'white');
  dotInk(x, y, 15, '#141715');
  if (pre) textInk('+', x, y + 6, 20, '#fff');
  else {
    ctx.beginPath();
    for (let j = -8; j <= 8; j++) ctx.lineTo(x + j, y + Math.sin(j * 0.52) * 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'white';
    ctx.stroke();
  }
}
function penHit(x, y) {
  return x > W - 54 && y < 49;
}
function penTab() {
  ctx.save();
  ctx.translate(W - 27, 25);
  dotInk(0, 0, 21, '#fff');
  dotInk(0, 0, 19, '#161716');
  ctx.beginPath();
  ctx.moveTo(-11, 7);
  ctx.bezierCurveTo(3, -13, 4, 11, -4, 5);
  ctx.quadraticCurveTo(-8, -1, 10, -7);
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();
  dotInk(9, -7, 3.6, tones[0]);
  ctx.restore();
}
function cutTab() {
  ctx.save();
  let x = W - 84,
    y = 9;
  ctx.fillStyle = '#131616';
  box(ctx, x, y, 75, 37, 19);
  ctx.fill();
  ctx.save();
  box(ctx, x + 5, y + 5, 31, 27, 13);
  ctx.clip();
  const o = parts[0];
  film(o, o.from, x + 3, y + 5, 36, 27);
  ctx.restore();
  textInk('Cut', x + 53, y + 23, 13, 'white');
  ctx.restore();
}
function backdrop() {
  const step = clamp(Math.round(unit() / 14), 21, 38);
  ctx.fillStyle = '#f9f8f2';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#89a3b269';
  for (let y = (H / 2) % step; y < H; y += step)
    for (let x = (W / 2) % step; x < W; x += step) ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
}
function intro(now) {
  // The moving example is a real result, produced with the same query as touch.
  const u = unit(),
    y = H < 430 ? H * 0.39 : H * 0.425;
  const p = exampleInk;
  if (p) {
    p.x = 0.5;
    p.y = y / H;
    shapeGeometry(p, now);
    if (p.obj) paintShape(p, now, true);
    else {
      const g = p.geom;
      ctx.save();
      ctx.lineWidth = 8;
      ctx.strokeStyle = tones[0];
      ctx.lineCap = 'round';
      ctx.stroke(g.path);
      traceInk(g, reduce ? 0.65 : (now / 1400) % 1, tones[0]);
      ctx.restore();
    }
  }
  let ty = Math.min(H - 37, y + u * 0.29 + 44);
  textInk('Draw a movement', W / 2, ty, clamp(u * 0.069, 21, 34));
  textInk('A matching film plays inside your line.', W / 2, ty + 24, clamp(u * 0.034, 12, 16), '#42494a');
}
let exampleInk;
function startExample() {
  let path = [];
  for (let i = 0; i <= 54; i++) {
    let t = i / 54;
    path.push([0.342 * (2 * t - 1), -0.154 * Math.sin((2 * t - 0.52) * Math.PI), t]);
  }
  let query = timedPath(path.map(([x, y, t]) => ({ x: x * 360, y: y * 360, t: t * 950 })));
  exampleInk = { id: -1, path, query, color: tones[0], x: 0.5, y: 0.47, index: 0 };
  searchInk(exampleInk);
}
function paintPaper() {
  let now = performance.now();
  backdrop();
  ctx.save();
  textInk('Pullacross', 16, 32, 19, '#151615', 'left');
  cutTab();
  const touches = [...fingers.values()];
  if (!forms.length && !touches.length) intro(now);
  let dots = [],
    held;
  for (let p of forms) {
    shapeGeometry(p, now);
    if (p.z > 0.07) held = p;
    if (p.mate && p.id < p.mate.id) {
      let m = linkCenter(p);
      neck(p, p.mate, m);
      dots.push([m, false]);
    }
  }
  for (let d of touches)
    if (d.target && !d.p.mate && !d.target.mate) {
      let m = { x: (pX(d.p) + pX(d.target)) / 2, y: (pY(d.p) + pY(d.target)) / 2 };
      neck(d.p, d.target, m, true);
      dots.push([m, true]);
    }
  for (let p of forms) if (p !== held) paintShape(p, now);
  for (let [m, pre] of dots) joinDot(m, pre);
  if (held) {
    ctx.fillStyle = 'rgba(249,248,242,' + Math.min(0.92, held.z * 0.93) + ')';
    ctx.fillRect(0, 0, W, H);
    paintShape(held, now);
  }
  for (let d of touches)
    if (d.line && d.line.length > 1) {
      let path = strokePath(d.line, false);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = 13;
      ctx.strokeStyle = '#fff';
      ctx.stroke(path);
      ctx.lineWidth = 8;
      ctx.strokeStyle = tones[inkNumber % tones.length];
      ctx.stroke(path);
      dotInk(d.x, d.y, 8, '#171919');
      dotInk(d.x, d.y, 4, 'white');
    }
  if (forms.length && !touches.some((d) => d.line)) {
    let p = focusInk || forms.at(-1);
    let guide = p.open
      ? 'Release to return'
      : touches.some((d) => d.y >= H - 5)
        ? 'Release to remove'
        : forms.length === 1
          ? 'Tap for another · draw a second movement'
          : p.mate
            ? 'Stretch for matches · tap the join to cut'
            : 'Pull two shapes together';
    if (touches.some((d) => d.kind === 'link' && !d.moved)) guide = 'Hold to separate';
    if (touches.some((d) => d.kind === 'rim')) guide = 'Release to search the new shape';
    if (!held) textInk(guide, W / 2, H - 17, clamp(W / 31, 11, 14));
    if (p.obj && !held)
      textInk(
        p.index + 1 + ' / ' + p.hits.length + '   ·   ' + (enabled ? kind(p.obj) : 'Muted'),
        16,
        50,
        11,
        '#424a4b',
        'left',
        'monospace',
      );
  }
  ctx.restore();
}
function inkTick(now, dt) {
  if (!forms.length && !exampleInk) startExample();
  let anim = false;
  for (let p of forms) {
    let d = [...fingers.values()].find((d) => d.p === p);
    p.open = d && d.kind !== 'link' && !d.moved && now - d.began > 290;
    let delta = Math.min(dt, 0.032);
    p.z ??= 0;
    p.v ??= 0;
    let target = p.open ? 1 : 0;
    p.v = (p.v + (target - p.z) * 365 * delta) * Math.exp(-17 * delta);
    p.z = reduce ? target : p.z + p.v * delta;
    for (let key of ['dx', 'dy', 'pulse', 'bowX', 'bowY']) {
      if (key.startsWith('bow') && d?.kind === 'link') continue;
      p[key] = (p[key] || 0) * Math.exp(-dt * 13);
      if (Math.abs(p[key]) < 0.005) p[key] = 0;
      if (p[key]) anim = true;
    }
    if (Math.abs(p.z - target) > 0.001 || d) anim = true;
  }
  if (dirty || anim || now - paperTime > (reduce ? 250 : 40)) {
    paint();
    dirty = false;
    paperTime = now;
  }
}

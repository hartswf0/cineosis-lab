'use strict';
// Motion queries live at table coordinates, along with their frame ranges.
let penArmed = false,
  listening = null,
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
function makeShape(points, anchor = null, auto = false) {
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
  const scale = clamp(size / unit(), 0.13, 1.2) / size;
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
  listening = focusInk = p;
  keepOnPaper(p, cx, cy);
  beginThread(p, anchor, auto);
  searchInk(p);
  saveInk();
  scratch(0.14);
}
let requestID = 0;
function searchInk(p) {
  p.searching = true;
  p.version = ++requestID;
  worker.postMessage({ inkId: p.id, query: p.query, version: p.version });
}
function receiveInk(d) {
  const p = forms.find((s) => s.id === d.inkId);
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
  if (fast && fast.score >= top.score - 0.085) first = fast;
  const seen = new Set();
  const local = d.fast.filter((h) => h.score >= top.score - 0.105);
  const candidates = [
    first,
    ...local.slice(0, 4),
    ...d.unique.slice(0, 4),
    ...local.slice(4, 7),
    ...d.unique,
    ...d.fast,
  ].filter((h) => h && h.family !== p.seed && !seen.has(h.family) && seen.add(h.family));
  if (!candidates.length) {
    p.error = true;
    dirty = true;
    return;
  }
  // Keep the last few films reachable by swiping back, and lead with unseen matches.
  if (p.recent?.length) {
    const visited = new Set(p.recent);
    candidates.sort((a, b) => Number(visited.has(a.k)) - Number(visited.has(b.k)));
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
  playHit(p, i);
}
function playHit(p, idx, attempt = 0) {
  if (!p.hits?.length || p.searching) return;
  let i = (idx + p.hits.length) % p.hits.length;
  if (p.mate?.want?.k === p.hits[i].k && p.hits.length > 1 && !(p.range && p.mate.range))
    i = (i + 1) % p.hits.length;
  const hit = p.hits[i],
    o = make(hit.k, hit.at);
  p.want = hit;
  if (p.range && (p.range.k !== hit.k || p.range.at !== hit.at)) p.range = null;
  p.index = i;
  p.loading = true;
  p.error = false;
  dirty = true;
  const stamp = (p.stamp = (p.stamp || 0) + 1);
  function win(obj, h) {
    if (stamp !== p.stamp || !forms.includes(p) || !p.loading || obj.failed) return;
    p.loading = false;
    if (p.range && p.range.k === h.k && p.range.at === h.at) {
      obj.from = p.range.from;
      obj.len = p.range.len;
      obj.t = obj.from;
      obj.changed = true;
    }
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
    warmEdges(p);
    resolveThread(p);
    dirty = true;
    saveInk();
  }
  o.ready.then((ob) => {
    if (stamp !== p.stamp || !forms.includes(p) || !p.loading) return;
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
      if (stamp !== p.stamp || !forms.includes(p) || !p.loading) return;
      const f = p.hits.find(
        (h, j) =>
          j > i && h.pack && h.k !== p.obj?.k && h.k !== p.mate?.want?.k && h.score > hit.score - 0.17,
      );
      if (f) make(f.k, f.at).ready.then((ob) => win(ob, f));
    }, 1700);
}
function freezeClay() {
  return forms.map((p) => ({
    id: p.id,
    pin: p.pin,
    seed: p.seed,
    recent: p.recent,
    auto: p.auto,
    x: p.x,
    y: p.y,
    path: p.path,
    query: p.query,
    loop: p.loop,
    color: p.color,
    mate: p.mate?.id,
    saved: p.want || p.hit || p.saved,
    range: p.range,
    frame: p.obj?.from,
    duration: p.obj?.len,
    choice: p.choice || 0,
    layout: 3,
    port,
    small: p.small,
  }));
}
function saveInk() {
  try {
    localStorage.setItem(sketchKey, JSON.stringify(freezeClay()));
  } catch {}
}
function restoreInk(saved) {
  try {
    const raw = saved || JSON.parse(localStorage.getItem(sketchKey) || '[]').slice(-8);
    const old = forms;
    forms = [];
    focusInk = null;
    listening = null;
    for (const r of raw) {
      if (!Array.isArray(r.path) || r.path.length < 2 || r.query?.length !== 12) continue;
      inkNumber = Math.max(inkNumber, r.id);
      const last = old.find(
        (p) =>
          p.query === r.query &&
          p.hit &&
          !p.loading &&
          !p.searching &&
          p.hit.k === r.saved?.k &&
          p.hit.at === r.saved?.at,
      );
      const p = { ...(last || { index: 0 }), ...r, mate: null, open: false, dx: 0, dy: 0, z: 0, v: 0 };
      forms.push(p);
      if (!last) searchInk(p);
      else if (r.frame != null) {
        p.obj = { ...last.obj, from: r.frame, len: r.duration, t: r.frame };
      }
    }
    for (let p of forms) {
      p.mate = forms.find((a) => a.id === raw.find((r) => r.id === p.id).mate);
      keepOnPaper(p, pX(p), pY(p));
    }
    if (raw.some((r) => !r.layout || r.port !== port)) gatherClay();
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
  if (listening === p) listening = null;
  saveInk();
  dirty = true;
}
function inkAudio() {
  if (!listening?.obj) return [];
  const p = listening;
  if (p.mate?.obj && !p.open) {
    const first = Math.abs(pX(p) - pX(p.mate)) > 40 ? pX(p) < pX(p.mate) : pY(p) < pY(p.mate);
    return first ? [p.obj, p.mate.obj] : [p.mate.obj, p.obj];
  }
  return [p.obj];
}
function resetFingers() {
  for (const d of fingers.values()) clearTimeout(d.timer);
  fingers.clear();
  for (const p of forms) pulls.delete(p);
  for (let p of forms) {
    p.open = false;
    p.dx = p.dy = p.z = p.v = 0;
    if (W && H) keepOnPaper(p, pX(p), pY(p));
  }
}
function editPair(p) {
  let b = p.mate;
  if (!b) return;
  if (Math.abs(pX(p) - pX(b)) > 40 ? pX(p) > pX(b) : pY(p) > pY(b)) [p, b] = [b, p];
  if (
    !p.obj ||
    !b?.obj ||
    p.loading ||
    b.loading ||
    p.searching ||
    b.searching ||
    (p.obj.k === b.obj.k && !(p.range && b.range && p.obj.from !== b.obj.from))
  ) {
    hint('Wait for two different clips');
    return;
  }
  invalidate();
  const dupe = (q) => ({
    ...q.obj,
    linked: q.id,
    run: true,
    t: q.obj.from,
    dest: null,
    x: pX(q),
    y: pY(q),
    changed: true,
  });
  updateScene(dupe(p), dupe(b));
  study(false);
  listening = null;
  penArmed = false;
  scratch(0.18);
  return true;
}
function keepOnPaper(p, x, y) {
  let r = clamp(unit() * 0.08, 26, 54);
  p.x = clamp(x, r, W - r) / W;
  p.y = clamp(y, r, H - r) / H;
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
    if (p.pin || !p.geom) continue;
    let g = p.geom,
      d = Math.hypot(x - pX(p), y - pY(p));
    if (d < 21 && (p.loop || Math.min(...g.nodes.map((a) => gap(a, { x, y }))) < g.thick * 0.5 + 8))
      return { p, rim: false };
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = g.thick + 13;
    let contact = ctx.isPointInStroke(g.path, x, y) || (p.loop && ctx.isPointInPath(g.path, x, y));
    ctx.lineWidth = Math.max(2, g.thick - 21);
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
  const m = linkCenter(p);
  const z = freeArea();
  const horizontal = port || z.w > z.h;
  const cross = horizontal ? m.y : m.x;
  const mid = horizontal ? m.x : m.y;
  const extent = horizontal ? W : H;
  const span = Math.min(extent * 0.49, unit() * 0.56);
  const at = clamp(mid, span * 0.5 + unit() * 0.245, extent - span * 0.5 - unit() * 0.245);
  const direction = horizontal ? dx : dy;
  const sign = Math.abs(direction) < 5 ? (p.id < q.id ? -1 : 1) : Math.sign(direction);
  for (const [s, k] of [
    [p, sign],
    [q, -sign],
  ]) {
    const x = pX(s),
      y = pY(s);
    const along = at + (k * span) / 2,
      across = cross + clamp((horizontal ? y : x) - cross, -22, 22);
    keepOnPaper(s, horizontal ? along : across, horizontal ? across : along);
    s.dx = x - pX(s);
    s.dy = y - pY(s);
    s.pulse = 1;
  }
  if (p.want && p.want.k === q.want?.k && !(p.range && q.range)) playHit(p, p.index + 1);
  scratch(0.32);
}
function pickClay(x, y) {
  const knot = forms.find((p) => !p.pin && p.mate && !p.mate.pin && gap({ x, y }, linkCenter(p)) < 22);
  return knot ? { p: knot, knot: true } : where(x, y);
}
function inkDown(e, { p, rim, knot }) {
  const x = e.clientX,
    y = e.clientY;
  msg.style.opacity = 0;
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
    kind: knot ? 'link' : rim ? 'rim' : 'move',
  };
  if (p) {
    listening = focusInk = p;
    d.ox = pX(p);
    d.oy = pY(p);
    d.orig = p.path;
    d.idx = p.index;
    d.base = p.mate ? Math.hypot(pX(p) - pX(p.mate), pY(p) - pY(p.mate)) : 0;
    forms = forms.filter((q) => q !== p).concat(p);
  }
  if (review?.p === p) d.inPreview = review;
  pullStart(d);
  fingers.set(e.pointerId, d);
  dirty = true;
}
function tryNext(d, delta) {
  let p = d.p;
  if (!p.hits || !p.obj || p.searching) return;
  let n = Math.max(0, Math.floor(delta / Math.max(34, unit() * 0.113)));
  if (n === (d.rank || 0)) return;
  d.rank = n;
  scratch(0.13);
  clearTimeout(d.timer);
  p.choice = (d.originalChoice ??= p.choice || 0) + n;
  d.timer = setTimeout(() => playHit(p, d.idx + n), 90);
}
function inkMove(e) {
  let d = fingers.get(e.pointerId),
    x = e.clientX,
    y = e.clientY,
    p = d.p;
  if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 6) return;
  dirty = true;
  const dx = x - d.x,
    dy = y - d.y;
  d.x = x;
  d.y = y;
  p.open = false;
  const sliding = pullMove(d, e);
  d.moved = true;
  if (sliding || d.inPreview) return;
  if (d.kind === 'link') {
    if (!p.mate) return;
    p.bowX = x - d.x0;
    p.bowY = y - d.y0;
    tryNext(d, Math.hypot(p.bowX, p.bowY));
    return;
  }
  if (d.kind === 'rim') {
    let u = p.geom?.scale || unit();
    p.path = d.orig.map(([a, b, t]) => {
      let f = Math.exp(-((d.ox + a * u - d.x0) ** 2 + (d.oy + b * u - d.y0) ** 2) / (u * 0.19) ** 2);
      return [clamp(a + ((x - d.x0) * f) / u, -0.72, 0.72), clamp(b + ((y - d.y0) * f) / u, -0.72, 0.72), t];
    });
    return;
  }
  if (parkInk(d)) return;
  keepOnPaper(p, (d.startIcon?.x ?? d.ox) + x - d.x0, (d.startIcon?.y ?? d.oy) + y - d.y0);
  p.dx = clamp((p.dx || 0) - dx * 0.7, -48, 48);
  p.dy = clamp((p.dy || 0) - dy * 0.7, -48, 48);
  if (p.mate) tryNext(d, Math.hypot(pX(p) - pX(p.mate), pY(p) - pY(p.mate)) - d.base);
  else {
    d.target = forms
      .filter((q) => q !== p && !q.mate && !q.pin)
      .sort((a, b) => distance(p, a) - distance(p, b))[0];
    if (d.target && distance(p, d.target) > joinDistance()) d.target = null;
  }
}
function distance(p, q) {
  return Math.hypot(pX(p) - pX(q), pY(p) - pY(q));
}
function inkUp(e, cancel = false) {
  const d = fingers.get(e.pointerId);
  if (!cancel && d.allowPull && (!d.moved || d.kind === 'slide') && Math.abs(e.clientX - d.x) > 4) inkMove(e);
  fingers.delete(e.pointerId);
  dirty = true;
  const p = d.p;
  clearTimeout(d.timer);
  p.open = false;
  if (releasePage(d, e, cancel)) return;
  if (cancel) {
    p.pin = d.wasPin;
    p.path = d.orig;
    keepOnPaper(p, d.ox, d.oy);
    p.bowX = p.bowY = 0;
    return;
  }
  if (d.kind === 'move' && d.moved && discardAt(e.clientX, e.clientY)) {
    removeShape(p);
    return;
  }
  if (d.startIcon && !d.moved) {
    p.pin = null;
    saveInk();
    return;
  }
  if (d.kind === 'move' && d.moved && edgeAt(e.clientX, e.clientY)) {
    d.x = e.clientX;
    d.y = e.clientY;
    parkInk(d);
  }
  if (d.kind === 'move' && d.moved && p.pin) {
    unjoin(p);
    saveInk();
    listening = null;
    return;
  }
  if (
    d.moved &&
    !p.mate &&
    !d.target &&
    d.kind === 'move' &&
    paperTarget(e.clientX, e.clientY) >= 0 &&
    paperTarget(d.x0, d.y0) !== paperTarget(e.clientX, e.clientY)
  ) {
    keepOnPaper(p, d.ox, d.oy);
    pasteDrawing(p, paperTarget(e.clientX, e.clientY));
    saveInk();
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
      } else if (editPair(p)) {
        parkPair(p);
        hint('In the cut · trim the colored edges', 1350);
      }
    } else if (e.timeStamp - d.stamp < 340 && p.hits?.length) {
      startBrowse(2, 1, null, true);
      scratch(0.09);
    }
  } else if (
    d.kind === 'move' &&
    !p.mate &&
    d.target &&
    !d.target.mate &&
    forms.includes(d.target) &&
    distance(p, d.target) <= joinDistance()
  ) {
    join(p, d.target);
    hint('Stretch for matches · swipe across the join to cut', 1900);
  } else if (d.kind === 'rim') {
    const q = timedPath(p.path.map(([x, y, t]) => ({ x: x * unit(), y: y * unit(), t: t * 1000 })));
    if (q) {
      p.query = q;
      p.hit = p.want = p.saved = p.range = null;
      p.loading = false;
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
  const full = unit();
  const reach = Math.max(0.12, ...p.path.map((t) => Math.max(Math.abs(t[0]), Math.abs(t[1])))) * 2;
  let u = full * (p.mate ? Math.min(0.74, 0.245 / reach) : p.small ? Math.min(0.82, 0.294 / reach) : 1),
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
      let force = Math.min(0.115, (len / u) * 0.22) * Math.min(1, toward * 3.8) ** 2;
      a += (dx / len) * force;
      b += (dy / len) * force;
    }
    return {
      x: x + u * a * grow * flutter + inertia * (p.dx || 0),
      y: y + u * b * grow * flutter + inertia * (p.dy || 0),
      t,
    };
  });
  const moving = [...fingers.values()].find((d) => d.p === p && d.kind === 'move' && d.moved);
  let thick = Math.max(p.loop ? 19 : 43, full * (p.loop ? 0.062 : p.mate || p.small ? 0.155 : 0.203)) * grow;
  let xx = nodes.map((a) => a.x),
    yy = nodes.map((a) => a.y);
  let w = Math.max(...xx) - Math.min(...xx) + thick,
    h = Math.max(...yy) - Math.min(...yy) + thick;
  let cx = (Math.max(...xx) + Math.min(...xx)) * 0.5,
    cy = (Math.max(...yy) + Math.min(...yy)) * 0.5;
  let factor = 1 + (Math.min((W * 0.92) / w, (H * 0.81) / h, 2.75) - 1) * z;
  if (moving && !p.pin) {
    const edge = Math.min(moving.x, moving.y, W - moving.x, H - moving.y);
    const f = clamp((edge - 26) / 50, 0, 1);
    const small = Math.min(1, 52 / Math.max(w, h));
    factor *= small + (1 - small) * f * f * (3 - 2 * f);
  }
  for (let a of nodes) {
    a.x = (a.x - cx) * factor + cx + (W / 2 - cx) * z;
    a.y = (a.y - cy) * factor + cy + (H / 2 - cy) * z;
  }
  cx += (W / 2 - cx) * z;
  cy += (H / 2 - cy) * z;
  w *= factor;
  h *= factor;
  thick *= factor;
  p.geom = {
    scale: u,
    path: strokePath(nodes, p.loop),
    nodes,
    thick,
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
    cx,
    cy,
  };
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
  const dur = (p.obj?.len || 12) / 12;
  if (voice && sig.startsWith('ink') && (p === listening || p === listening?.mate)) {
    let t = ac.currentTime - clock;
    const first = inkAudio()[0];
    if (first && first !== p.obj) t -= first.len / 12;
    return (((t % dur) + dur) % dur) / dur;
  }
  return reduce && !p.open ? 0 : (((((now - (p.origin || 0)) / 1000) % dur) + dur) % dur) / dur;
}
function paintShape(p, now, example = false) {
  const g = p.geom,
    trial = review?.p === p && review.value,
    f = trial ? review.offset / trial.len : phaseInk(p, now),
    o = trial || p.obj;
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
  const pages = !example && canPull(p) && !p.open && !(p.z > 0.05);
  if (pages) drawPages(p, now, f, o);
  else if (o?.img) {
    let j = Math.min(35, o.from + Math.floor(f * o.len));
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
  if (!p.open && !pulls.has(p)) {
    ctx.save();
    if (pages) {
      const edge = peekSize(g);
      ctx.beginPath();
      ctx.rect(g.x + edge + 1, g.y, g.w - 2 * edge - 2, g.h);
      ctx.clip();
    }
    traceInk(g, f, p.color);
    ctx.restore();
  }
  if (!example && !review && (p.open || p.error || p.searching || p.loading)) {
    let label = p.error
      ? 'Unavailable · tap for next'
      : p.loading || p.searching
        ? 'Finding motion…'
        : o
          ? (p.range ? o.len + 'f' : p.index + 1 + '/' + p.hits.length) + ' · ' + o.name
          : '';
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
      else y = clamp(y, 18, H - 18);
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
        o.obj.from + phaseInk(o, performance.now()) * o.obj.len,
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
  else scissors(x, y);
}
function paintClay() {
  let now = performance.now();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  const touches = [...fingers.values()];
  if (!forms.some((p) => !p.pin) && !ink.length && !drag && !review && !atlasOpen) guideStroke(now);
  let dots = [],
    held;
  for (let p of forms) {
    if (p.pin) continue;
    shapeGeometry(p, now);
    if (p.z > 0.07) held = p;
    if (p.mate && !p.mate.pin && p.id < p.mate.id) {
      let m = linkCenter(p);
      neck(p, p.mate, m);
      dots.push([m, false]);
    }
  }
  for (let d of touches)
    if (d.target && !d.p.pin && !d.target.pin && !d.p.mate && !d.target.mate) {
      let m = { x: (pX(d.p) + pX(d.target)) / 2, y: (pY(d.p) + pY(d.target)) / 2 };
      neck(d.p, d.target, m, true);
      dots.push([m, true]);
    }
  for (let p of forms) if (!p.pin && p !== held) paintShape(p, now);
  for (const d of touches) {
    if (!d.moved || d.kind !== 'move' || d.p.mate || d.target) continue;
    const k = paperTarget(d.x, d.y);
    if (k >= 0 && k !== paperTarget(d.x0, d.y0)) outlineTarget(k);
  }
  for (let [m, pre] of dots) joinDot(m, pre);
  if (held) {
    ctx.fillStyle = 'rgba(249,248,242,' + Math.min(0.54, held.z * 0.55) + ')';
    ctx.fillRect(0, 0, W, H);
    paintShape(held, now);
  }

  ctx.restore();
}
function inkTick(now, dt) {
  advancePulls(now);
  let anim = false;
  for (let p of forms) {
    let d = [...fingers.values()].find((d) => d.p === p);
    p.open =
      !p.pin &&
      d &&
      !d.edge &&
      !d.grip &&
      !d.inPreview &&
      d.kind !== 'link' &&
      !d.moved &&
      now - d.began > 350;
    let delta = Math.min(dt, 0.032);
    p.z ??= 0;
    p.v ??= 0;
    let target = p.open ? 1 : 0;
    p.v = (p.v + (target - p.z) * 365 * delta) * Math.exp(-17 * delta);
    p.z = reduce ? target : p.z + p.v * delta;
    // Lock the move gesture only once the lift has actually been drawn.
    if (p.open && p.z > 0.15) d.lifted = true;
    for (let key of ['dx', 'dy', 'pulse', 'bowX', 'bowY']) {
      if (key.startsWith('bow') && d?.kind === 'link') continue;
      p[key] = (p[key] || 0) * Math.exp(-dt * 13);
      if (Math.abs(p[key]) < 0.005) p[key] = 0;
      if (p[key]) anim = true;
    }
    if (Math.abs(p.z - target) > 0.001 || d) anim = true;
  }
  if (anim || (!reduce && now - paperTime > (forms.length ? 50 : 78))) {
    dirty = true;
    paperTime = now;
  }
}
// Measure free table space from the gathered films. No region is reserved:
// strokes, clips, and saved edits can pass through these bounds freely.
function freeArea() {
  const bottom = home()[2][1] + oh / 2 + 20;
  return port ? { x: 0, y: bottom, w: W, h: H - bottom } : { x: 0.566 * W, y: 0, w: 0.3 * W, h: H };
}
function joinDistance() {
  return Math.min(unit() * 0.27, 116);
}
function gatherClay() {
  const z = freeArea(),
    n = forms.length;
  const cols = port ? Math.min(n, Math.max(2, Math.ceil(n / 2))) : n > 3 ? 2 : 1;
  let list = [];
  for (const p of forms) {
    if (p.pin || list.includes(p)) continue;
    list.push(p);
    if (p.mate) list.push(p.mate);
  }
  list.forEach((p, i) => {
    keepOnPaper(
      p,
      z.x + (((i % cols) + 0.5) * z.w) / cols,
      z.y + ((Math.floor(i / cols) + 0.5) * z.h) / Math.ceil(n / cols),
    );
    p.small = n > 1;
  });
}
function parkPair(p) {
  const z = freeArea(),
    q = p.mate;
  const first = Math.abs(pX(p) - pX(q)) > 40 ? pX(p) < pX(q) : pY(p) < pY(q);
  for (let [v, f] of [
    [p, first ? 0.24 : 0.76],
    [q, first ? 0.76 : 0.24],
  ]) {
    const x = pX(v),
      y = pY(v);
    keepOnPaper(v, z.x + z.w * (port ? f : 0.5), z.y + z.h * (port ? 0.5 : f));
    v.dx = x - pX(v);
    v.dy = y - pY(v);
    v.small = true;
  }
}
function scissors(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'white';
  ctx.lineCap = 'round';
  for (let dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(-5, dir * 4, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, dir * 2.7);
    ctx.lineTo(7, -dir * 5);
    ctx.stroke();
  }
  ctx.restore();
}
function guideStroke(now) {
  const z = freeArea(),
    cx = z.x + z.w / 2,
    cy = z.y + z.h * 0.46;
  const a = Math.min(z.w * 0.32, 145),
    b = Math.min(z.h * 0.113, 33);
  const nodes = Array.from({ length: 73 }, (_, i) => {
    const t = i / 72;
    return { x: cx + (t * 2 - 1) * a, y: cy + b * Math.sin(t * 6.283 + 0.3), t };
  });
  ctx.save();
  guideLine = nodes;
  const path = strokePath(nodes, false);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#52697599';
  ctx.setLineDash([1, 6]);
  ctx.lineWidth = 2.5;
  ctx.stroke(path);
  ctx.setLineDash([]);
  dotInk(nodes.at(-1).x, nodes.at(-1).y, 5, '#171916');
  textInk(
    'Draw the next shot’s movement',
    cx,
    Math.min(H - 16, cy + b + 32),
    clamp(z.w * 0.04, 13, 17),
    '#38443f',
  );
  ctx.restore();
}
function crossSegment(a, b, c, d) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    ex = d.x - c.x,
    ey = d.y - c.y;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-5) return;
  const u = ((c.x - a.x) * ey - (c.y - a.y) * ex) / den;
  const v = ((c.x - a.x) * dy - (c.y - a.y) * dx) / den;
  if (u < 0 || u > 1 || v < 0 || v > 1) return;
  return { x: a.x + u * dx, y: a.y + u * dy, v };
}
// A straight transverse stroke is a blade only if it traverses existing clay.
// The pen override lets another path cross the exact same spot as a search.
function crossing(points) {
  if (penArmed || points.length < 2 || !forms.length) return;
  const a = points[0],
    b = points.at(-1);
  const length = gap(a, b);
  if (length < 40) return;
  const travel = points.slice(1).reduce((s, v, i) => s + gap(v, points[i]), 0);
  if (travel > length * 1.14) return;
  for (const p of forms) {
    if (!p.mate || p.id > p.mate.id) continue;
    const c = { x: pX(p), y: pY(p) },
      d = { x: pX(p.mate), y: pY(p.mate) };
    const hit = crossSegment(a, b, c, d);
    if (hit && gap(hit, linkCenter(p)) < Math.max(25, gap(c, d) * 0.232) && gap(hit, b) > 14)
      return { p, hit, pair: true };
  }
  for (const p of forms.slice().reverse()) {
    if (p.pin || p.mate || !p.geom || !p.obj || p.obj.len < 2 || p.loading || p.searching) continue;
    const g = p.geom;
    for (let j = 1; j < g.nodes.length; j++) {
      const u = g.nodes[j - 1],
        v = g.nodes[j],
        hit = crossSegment(a, b, u, v);
      if (!hit || gap(hit, b) < g.thick * 0.32 || gap(hit, a) < g.thick * 0.36) continue;
      const t = u.t + (v.t - u.t) * hit.v;
      if (t > 0.06 && t < 0.94) return { p, hit, t, j };
    }
  }
}
function splitClay({ p, hit, t, j }) {
  const o = p.obj;
  if (forms.length >= 8) {
    hint('Drag a shape to the bottom strip to make room');
    return;
  }
  const n = clamp(Math.round(o.len * t), 1, o.len - 1);
  const a = p.path[j - 1],
    b = p.path[j],
    pivot = [a[0] + (b[0] - a[0]) * hit.v, a[1] + (b[1] - a[1]) * hit.v, t];
  const pieces = [p.path.slice(0, j).concat([pivot]), [pivot, ...p.path.slice(j)]];
  const stamp = performance.now();
  const halves = pieces.map((raw, i) => {
    const xs = raw.map((q) => q[0]),
      ys = raw.map((q) => q[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2,
      y = (Math.min(...ys) + Math.max(...ys)) / 2;
    const path = raw.map(([u, v, f]) => [u - x, v - y, clamp((f - (i ? t : 0)) / (i ? 1 - t : t), 0, 1)]);
    const from = o.from + (i ? n : 0),
      len = i ? o.len - n : n;
    const range = { k: p.hit.k, at: p.hit.at, from, len };
    const q = {
      ...p,
      id: i ? ++inkNumber : p.id,
      color: i ? tones[(inkNumber - 1) % tones.length] : p.color,
      path,
      range,
      loop: false,
      small: true,
      geom: null,
      obj: { ...o, from, len, t: from, changed: true },
      origin: stamp,
      dx: 0,
      dy: 0,
      z: 0,
      v: 0,
      pulse: 0.65,
    };
    keepOnPaper(q, pX(p) + x * unit(), pY(p) + y * unit());
    return q;
  });
  const [l, r] = halves;
  let x = pX(r) - pX(l),
    y = pY(r) - pY(l);
  if (Math.hypot(x, y) < 8) {
    x = 1;
    y = 0;
  }
  const shift = Math.max(21, (Math.max(joinDistance() + 24, unit() * 0.51) - Math.hypot(x, y)) / 2);
  const norm = Math.hypot(x, y);
  for (const [v, s] of [
    [l, -1],
    [r, 1],
  ]) {
    const u = pX(v),
      w = pY(v);
    keepOnPaper(v, u + (s * x * shift) / norm, w + (s * y * shift) / norm);
    v.dx = u - pX(v);
    v.dy = w - pY(v);
  }
  forms = forms.filter((o) => o !== p).concat(halves);
  for (const card of parts) if (card.linked === p.id) delete card.linked;
  listening = focusInk = r;
  saveInk();
  scratch(0.28);
  hint(n + ' + ' + (o.len - n) + ' frames · drag either piece into the cut', 2100);
}
function tableStroke(points, over) {
  if (points.length < 2) return;
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...ys) - Math.min(...ys);
  if (Math.max(w, h) < 23) return;
  const closed = w >= 23 && h >= 23 && gap(points[0], points.at(-1)) <= Math.max(26, Math.hypot(w, h) * 0.33);
  if (
    !over &&
    closed &&
    (points.some((p) => inside(p.x, p.y, cut.g)) ||
      (Math.min(...xs) < cut.x &&
        Math.max(...xs) > cut.x &&
        Math.min(...ys) < cut.y &&
        Math.max(...ys) > cut.y)) &&
    keepInk()
  )
    return;
  const blade = !over && !closed && crossing(points);
  if (blade) {
    if (!blade.pair) return splitClay(blade);
    const p = blade.p;
    if (editPair(p)) {
      parkPair(p);
      unjoin(p);
      saveInk();
      hint('Cut made · drag the colored edges to trim', 1850);
    }
    return;
  }
  const side = paperTarget(points[0].x, points[0].y);
  makeShape(points, over && side >= 0 ? parts[side] : null);
}
let guideLine = [];
function takeExample(x, y) {
  if (forms.length || !guideLine.some((pt) => Math.hypot(pt.x - x, pt.y - y) < 24)) return false;
  makeShape(guideLine.map((p) => ({ ...p, t: p.t * 1000 })));
  return true;
}
// While the finger is down, audition a measured second from the decoded table.
// On lift the worker evaluates the entire gesture against every indexed window.
function glimpse(d, line) {
  if (line.length < 3) return;
  const now = performance.now();
  if (!d.checkedAt || now - d.checkedAt > 235) {
    const q = timedPath(line);
    if (!q) return;
    let best = 0,
      source = null,
      frame = 0;
    const { floor, scale } = tracks.meta;
    for (const o of sources) {
      if (!o.field || !o.img) continue;
      for (let j = 0; j <= 12; j++) {
        let dot = 0,
          norm = 0;
        for (let i = 0; i < 6; i++) {
          const offset = (j + i) * 9;
          const value = (k) => Math.sinh(o.field[offset + k] * scale[k]) * floor[k];
          let x = value(1) + value(3),
            y = value(2) + value(4);
          const weight = 1 / Math.sqrt(0.2 + Math.hypot(x, y));
          dot += (x * q[2 * i] + y * q[2 * i + 1]) * weight;
          norm += (x * x + y * y) * weight * weight;
        }
        const score = dot / Math.sqrt(norm + 0.02);
        if (score > best) {
          best = score;
          source = o;
          frame = j * 2;
        }
      }
    }
    if (source && (source !== d.peek?.source || Math.abs(frame - d.peek.frame) > 4))
      d.peek = { source, frame, at: now };
    d.checkedAt = now;
  }
  if (!d.peek) return;
  const xs = line.map((a) => a.x),
    ys = line.map((a) => a.y);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    h = Math.max(...ys) - y;
  if (Math.max(w, h) < 28) return;
  const { source, frame, at } = d.peek;
  const thick = clamp(unit() * 0.145, 40, 76);
  const g = {
    path: strokePath(line, false),
    nodes: line,
    thick,
    x: x - thick / 2,
    y: y - thick / 2,
    w: w + thick,
    h: h + thick,
    cx: x + w / 2,
    cy: y + h / 2,
  };
  paintShape(
    {
      geom: g,
      open: true,
      origin: at,
      obj: { img: source.img, from: frame, len: 12 },
      color: tones[inkNumber % tones.length],
    },
    now,
    true,
  );
  return true;
}
function paintStroke() {
  const blade = crossing(ink),
    path = strokePath(ink, false);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  if (!blade && drag && glimpse(drag, ink)) ctx.globalAlpha = 0.53;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 11;
  ctx.stroke(path);
  ctx.strokeStyle = blade ? '#ef482a' : tones[inkNumber % tones.length];
  ctx.lineWidth = 6;
  ctx.stroke(path);
  ctx.globalAlpha = 1;
  const end = ink.at(-1);
  dotInk(end.x, end.y, 7, '#161714');
  dotInk(end.x, end.y, 3.8, 'white');
  if (blade) {
    dotInk(blade.hit.x, blade.hit.y, 16, '#121312');
    scissors(blade.hit.x, blade.hit.y);
  }
  ctx.restore();
}

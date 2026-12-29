'use strict';
// A gesture binds two time ranges. Only a release commits a replacement.
let alignedGesture = null;
let seq = 0,
  hits = [],
  pair = null,
  pending = false,
  stretch = null,
  showUntil = 0,
  relation = '',
  selected = -1;
function invalidate() {
  seq++;
  pair = null;
  hits = [];
  stretch = null;
  pending = false;
  showUntil = 0;
  relation = '';
  selected = -1;
}
function updateScene(a, b) {
  let rest = sources.filter((o) => o !== a && o !== b && o.k !== a.k && o.k !== b.k);
  parts = [a, b];
  // Two independent ranges may reference the same film after a slice.
  const picked = new Set([a.k, b.k]);
  let shelf = rest.filter((o) => !picked.has(o.k) && picked.add(o.k));
  if (shelf.length < 6)
    for (const index of [603, 516, 535, 672, 633, 673, 6, 9]) {
      const k = catalog.byMatch[index];
      if (!picked.has(k)) {
        shelf.push(make(k));
        picked.add(k);
      }
      if (shelf.length === 6) break;
    }
  sources = [a, b, ...shelf].slice(0, 8);
  items = [...sources, cut];
  arrange(true);
  retainStash();
  for (const o of items) {
    if (!isFinite(o.x)) place(o, W / 2, H / 2, false);
  }
  cut.run = true;
  cut.t = 0;
  stopVoice();
  dirty = true;
}
function insert(o, k) {
  invalidate();
  let a = parts.slice();
  a[k] = o;
  if (a[0].k === a[1].k) {
    hint('Pull together two different shots.');
    arrange(true);
    return;
  }
  o.x ??= W / 2;
  o.y ??= H;
  updateScene(...a);
  study(false);
}
async function study(align) {
  invalidate();
  let tag = seq,
    [a, b] = parts;
  pending = true;
  alignedGesture = align ? previousTable : null;
  if (!a.field || !b.field) {
    hint('Reading the movement…');
    await Promise.all([a.ready, b.ready]);
    if (tag !== seq) return;
  }
  if (!a.field || !b.field) {
    pending = false;
    relation = 'Picture neighbors';
    let seen = new Set(parts.map((o) => o.k));
    for (const o of parts)
      if (near)
        for (const k of near.slice(32 * o.k, 32 * o.k + 32))
          if (!seen.has(k)) {
            seen.add(k);
            hits.push({ k });
          }
    if (align) hint('No shared motion data · stretch for pictures');
    dirty = true;
    return;
  }
  if (align) hint('Finding their shared second…', 1500);
  worker.postMessage({
    seq,
    a: a.field,
    b: b.field,
    exclude: parts.map((o) => family(o.k)),
    hashes: parts.map((o) => o.track?.sha).filter(Boolean),
  });
  selected = align ? 1 : 0;
}
function motionResult({ data: d }) {
  if (d.seq !== seq) return;
  if (d.pair) {
    pair = d.pair;
    if (selected && pair.score > 0.12) {
      parts.forEach((o, k) => {
        o.from = 2 * (k ? pair.bt : pair.at);
        o.len = 12;
        o.t = o.from;
        o.run = true;
      });
      cut.t = 0;
      cut.run = true;
      stopVoice();
      showUntil = performance.now() + 6600;
      rememberTable(alignedGesture !== null && historyStack.at(-1) === alignedGesture);
    }
    relation = pair.score > 0.38 ? 'Shared motion' : pair.score > 0.12 ? 'Loose match' : 'Little overlap';
    if (selected) hint(relation + ' · stretch the bridge', 3000);
  } else {
    hits = d.hits;
    pending = false;
    if (drag?.mode === 'bridge' && drag.moved) pullBridge(drag);
    if (!hits.length && selected) hint('Little motion · try another pair');
  }
  dirty = true;
}
function together(a, b) {
  if (a === b || a.k === b.k) return;
  const order = parts.includes(a)
    ? parts.indexOf(a)
    : parts.includes(b)
      ? 1 - parts.indexOf(b)
      : a.x < b.x
        ? 0
        : 1;
  updateScene(...(order ? [b, a] : [a, b]));
  study(true);
}
function target(d) {
  if (d.o.cut) return null;
  let best = null,
    min = Infinity;
  for (const o of sources)
    if (o !== d.o && !o.g.dock) {
      let r = o.g,
        dist = Math.hypot((d.x - (r.x + r.w / 2)) / r.w, (d.y - (r.y + r.h / 2)) / r.h);
      if (dist < 0.54 && dist < min) {
        best = o;
        min = dist;
      }
    }
  return best;
}
function bridgeHit(x, y) {
  if (cut.g.dock) return;
  const dot = knot();
  if (Math.hypot(x - dot.x, y - dot.y) < 23) return { k: 1, u: 0.5, knot: true };
  for (let k = 0; k < 2; k++) {
    if (parts[k].g.dock) continue;
    let a = sourceBand(parts[k]),
      b = split(k),
      t = (y - a.y - a.h) / (b.y - a.y - a.h);
    if (t > 0 && t < 1) {
      let lo = 0,
        hi = 1;
      for (let n = 0; n < 10; n++) {
        let j = (lo + hi) / 2;
        if (j * (1.5 - 1.5 * j + j * j) < t) lo = j;
        else hi = j;
      }
      let f = lo * lo * (3 - 2 * lo),
        left = a.x + (b.x - a.x) * f,
        w = a.w + (b.w - a.w) * f;
      if (x >= left - 5 && x <= left + w + 5) return { k, u: clamp((x - left) / w, 0, 0.999) };
    }
  }
}
function knot() {
  let a = sourceBand(parts[0]),
    b = sourceBand(parts[1]),
    c = split(1);
  return { x: (a.x + a.w + b.x + 2 * c.x) / 4, y: (a.y + a.h + b.y + b.h + 2 * c.y) / 4 };
}
function pullBridge(d) {
  let dist = Math.hypot(d.x - d.x0, d.y - d.y0);
  // Pulling back to the origin always cancels. Tracing a wider arc
  // adds travel without needing a larger display.
  if (dist > 12) {
    let dir = Math.atan2(d.y - d.y0, d.x - d.x0);
    if (d.angle != null) {
      let delta = dir - d.angle;
      d.turn = (d.turn || 0) + Math.atan2(Math.sin(delta), Math.cos(delta));
    }
    d.angle = dir;
    dist += Math.abs(d.turn || 0) * 92;
  } else {
    d.angle = null;
    d.turn = 0;
  }
  if (dist < 12) {
    stretch = null;
    return;
  }
  if (!hits.length) {
    hint(pending ? 'Looking for matches…' : 'Bring two moving clips together first', 1000);
    return;
  }
  let step = clamp(W * 0.064, 24, 44),
    rank = Math.min(hits.length - 1, Math.floor((dist - 12) / step));
  if (rank === stretch?.rank) return;
  let h = hits[rank];
  scratch(0.11);
  const next = { obj: null, rank, k: d.k, h };
  stretch = next;
  msg.style.opacity = 0;
  setTimeout(() => {
    if (stretch === next) {
      next.obj = make(h.k, h.at ?? null);
      dirty = true;
    }
  }, 155);
}
function bridgeArt() {
  if (cut.g.dock || parts.some((o) => o.g.dock)) return;
  let { x, y } = knot();
  let d = drag?.mode === 'bridge' && drag.moved ? drag : null;
  ctx.save();
  ctx.lineCap = 'round';
  if (d) {
    for (let k = 0; k < 2; k++) {
      let r = sourceBand(parts[k]);
      ctx.strokeStyle = colors[k];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r.x + r.w / 2, r.y + r.h);
      ctx.quadraticCurveTo(x, y, d.x, d.y);
      ctx.stroke();
    }
    x = d.x;
    y = d.y;
  }
  ctx.fillStyle = '#171916';
  ctx.beginPath();
  ctx.arc(x, y, 15, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let j = -8; j <= 8; j++) ctx.lineTo(x + j, y + Math.sin(j * 0.52) * 4);
  ctx.stroke();
  if (pair && performance.now() < showUntil) {
    for (let k = 0; k < 2; k++) {
      let r = split(k),
        a = k ? pair.B : pair.A;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.strokeStyle = '#141816';
      for (let i = 0; i < 6; i++) {
        let z = 9 * i;
        ctx.lineTo(
          r.x + 6 + (i * (r.w - 12)) / 5,
          r.y - 6 - clamp(Math.hypot(a[z + 3], a[z + 4], a[z + 8]) * 0.22, 0, 20),
        );
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}
function audition() {
  if (!stretch) return;
  let { obj, rank, k } = stretch,
    w = Math.min(218, W * 0.42),
    h = w * 0.75;
  let x = clamp(drag.x - w / 2, 7, W - w - 7),
    y = clamp(drag.y - h - 45, 25, H - h - 35);
  if (drag.y < h + 50) y = drag.y + 30;
  ctx.save();
  box(ctx, x - 3, y - 3, w + 6, h + 6, 12);
  ctx.fillStyle = colors[k];
  ctx.fill();
  box(ctx, x, y, w, h, 10);
  ctx.clip();
  if (obj) film(obj, obj.from + (Math.floor(performance.now() * 0.012) % obj.len), x, y, w, h);
  else cover(hits[rank].k, x, y, w, h);
  ctx.fillStyle = '#101010cf';
  ctx.fillRect(x, y + h - 23, w, 23);
  ctx.fillStyle = 'white';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(
    rank +
      1 +
      '  ' +
      (obj?.failed ? 'Still' : hits[rank].at == null ? 'Picture' : 'Motion') +
      ' · ' +
      (obj?.name || clean(shot(hits[rank].k).title)),
    x + 7,
    y + h - 7,
    w - 14,
  );
  ctx.restore();
  for (let j = -2; j <= 2; j++)
    if (j && hits[rank + j]) {
      let xx = x + w / 2 + j * 40 - 18;
      cover(hits[rank + j].k, xx, y + h + 5, 36, 25);
    }
}
// A drawn loop records source references and ranges, never a flattened screenshot.
let portals = [],
  ink = [],
  slot = 1;
const storeKey = 'cineosis.pullacross.v1';
function snapshot() {
  return parts.map((o) => ({ id: o.s.id, start: o.start, pack: !!o.row, from: o.from, len: o.len }));
}
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(portals.map(({ pts, x, y, ref }) => ({ pts, x, y, ref }))));
  } catch {
    hint('This browser keeps loops for this visit only');
  }
}
function recall(ref) {
  return ref.map((r) => {
    let k = catalog.byId.get(r.id);
    return make(k, null, r);
  });
}
function restore() {
  try {
    for (let v of JSON.parse(localStorage.getItem(storeKey) || '[]').slice(-10)) {
      if (v.ref.every((r) => catalog.byId.has(r.id)) && v.pts.length > 5) portals.push({ ...v, pair: null });
    }
  } catch {}
}
function keepInk() {
  if (ink.length < 6) return false;
  let X = ink.map((v) => v.x),
    Y = ink.map((v) => v.y),
    x = Math.min(...X),
    y = Math.min(...Y),
    w = Math.max(...X) - x,
    h = Math.max(...Y) - y;
  let end = ink.at(-1),
    start = ink[0];
  if (
    w < 23 ||
    h < 23 ||
    Math.hypot(start.x - end.x, start.y - end.y) > Math.max(42, Math.hypot(w, h) * 0.54)
  ) {
    hint('Close your loop to keep the cut.');
    return false;
  }
  let pts = ink
    .filter((p, i) => i % Math.ceil(ink.length / 96) === 0)
    .map((p) => [(p.x - x) / w - 0.5, (p.y - y) / h - 0.5]);
  let portal = {
    pts,
    x: clamp((x + w / 2) / W, 0.09, 0.91),
    y: clamp((y + h / 2) / H, 0.07, 0.93),
    ref: snapshot(),
    pair: parts.slice(),
    born: performance.now(),
    size: Math.max(w, h),
  };
  portals.push(portal);
  if (portals.length > 10) portals.shift();
  persist();
  scratch(0.2);
  hint('Tap your loop to return · pull its rim to reshape');
  return true;
}
function loopPath(p, x, y, w, h, phase) {
  let a = p.pts,
    l = a.length,
    path = new Path2D();
  const xy = (i) => {
    let [u, v] = a[(i + l) % l],
      t = 1 + 0.035 * Math.sin(phase + (i * 12.566) / l);
    return [x + u * w * t, y + v * h * t];
  };
  for (let i = 0; i <= l; i++) {
    let [u, v] = xy(i),
      [u2, v2] = xy(i + 1);
    if (i === 0) path.moveTo((u + u2) / 2, (v + v2) / 2);
    else path.quadraticCurveTo(u, v, (u + u2) / 2, (v + v2) / 2);
  }
  path.closePath();
  return path;
}
function drawPortals() {
  let now = performance.now();
  const active = drag?.mode === 'portal' && drag.portal;
  for (let p of active ? [...portals.filter((o) => o !== active), active] : portals) {
    let f = p.born ? Math.exp(-(now - p.born) / 160) : 0,
      w = clamp(W * 0.155, 56, 99) * (1 - f) + (p.size || 80) * f,
      h = w * 0.91,
      x = p.x * W,
      y = p.y * H;
    p.w = w;
    p.h = h;
    // The ink inflates from the original contour and relaxes like a spring.
    const inflate = active === p && now - drag.began > 210 && !drag.moved;
    if (inflate && !p.pair) p.pair = recall(p.ref);
    const target = inflate ? 1 : 0;
    p.z ??= 0;
    p.v ??= 0;
    const dt = Math.min(2, (now - (p.last || now)) / 16.7);
    p.last = now;
    p.v = (p.v + 0.095 * (target - p.z) * dt) * Math.pow(0.66, dt);
    p.z += p.v * dt;
    const z = reduce ? target : clamp(p.z, 0, 1.05);
    if (z > 0.005) {
      w += (Math.min(W * 0.96, H * 1.08) - w) * z;
      h += (Math.min(H * 0.8, W * 0.78) - h) * z;
      x += (W / 2 - x) * z;
      y += (H / 2 - y) * z;
      ctx.fillStyle = 'rgba(249,248,242,' + Math.min(0.88, z * 0.8) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    let path = loopPath(p, x, y, w, h, reduce ? 0 : now * 0.003);
    ctx.save();
    ctx.fillStyle = '#18201a';
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    let n =
        (inflate && voice && sig.startsWith('hold')
          ? (ac.currentTime - clock) * 12
          : (reduce && !inflate ? 0 : now) * 0.012) %
        (p.ref[0].len + p.ref[1].len),
      k = n >= p.ref[0].len ? 1 : 0;
    if (p.pair)
      film(p.pair[k], p.ref[k].from + n - k * p.ref[0].len, x - w * 0.58, y - h * 0.58, w * 1.16, h * 1.16);
    else cover(catalog.byId.get(p.ref[k].id), x - w * 0.8, y - h * 0.8, w * 1.6, h * 1.6);
    ctx.restore();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'white';
    ctx.stroke(path);
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors[k];
    ctx.stroke(path);
    ctx.restore();
  }
  if (ink.length > 1) paintStroke();
}
function deform(d) {
  let p = d.portal;
  if (!d.rim) {
    p.x = clamp(d.x / W, 0.04, 0.96);
    p.y = clamp(d.y / H, 0.04, 0.96);
    return;
  }
  p.pts = d.orig.map(([x, y]) => {
    let weight = Math.exp(-7 * ((x - d.u) ** 2 + (y - d.v) ** 2));
    return [
      clamp(x + (weight * (d.x - d.x0)) / p.w, -0.78, 0.78),
      clamp(y + (weight * (d.y - d.y0)) / p.h, -0.78, 0.78),
    ];
  });
}
// The lower film edge opens onto the whole contact sheet. It folds back
// into the same strip, retaining the last group and scroll position.
let atlasOpen = false,
  group = -1,
  scrollYpx = 0,
  rootY = 0,
  atlasRects = [],
  viewH = 0,
  bar = 48,
  scrollMax = 0;
function bead() {
  ctx.save();
  let y = H + 4,
    w = !atlasOpen ? toolsLeft() - 4 : W - 58,
    h = bar - 8;
  ctx.fillStyle = '#111511';
  box(ctx, 5, y, w - 4, h, 8);
  ctx.fill();
  ctx.clip();
  let count = Math.ceil(w / 53),
    slot = w / count;
  for (let j = 0; j < count; j++)
    cover(groups.covers[Math.floor((120 * (j + 0.5)) / count)], 5 + j * slot, y, slot - 2, h);
  ctx.font = 'bold 13px Arial';
  ctx.fillStyle = '#151712ee';
  ctx.fillRect(4, y, 86, h);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(
    atlasOpen ? (group < 0 ? '↓  Close' : '‹   120') : '↑   ' + catalog.meta.n.toLocaleString('en-US'),
    16,
    y + h / 2 + 5,
  );
  ctx.restore();
  ctx.save();
  if (!atlasOpen) tableTools();
  ctx.translate(W - 29, H + bar / 2);
  ctx.fillStyle = '#181b18';
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, 7);
  ctx.fill();
  ctx.strokeStyle = enabled ? '#ffdb45' : 'white';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -3);
  ctx.lineTo(-6, -3);
  ctx.lineTo(-1, -8);
  ctx.lineTo(-1, 8);
  ctx.lineTo(-6, 3);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.stroke();
  if (enabled) {
    for (const r of [5, 9]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.8, 0.8);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(10, 3);
    ctx.moveTo(10, -3);
    ctx.lineTo(4, 3);
    ctx.stroke();
  }
  ctx.restore();
}
function trayEdge() {
  return Math.round(H * (port ? 0.55 : 0.48));
}
function sheet() {
  const ks = group < 0 ? groups.covers : groups.groups[group],
    cols = clamp(Math.floor(W / (group < 0 ? 86 : 100)), 3, 12),
    w = W / cols,
    h = w * 0.78,
    top = trayEdge();
  scrollMax = Math.max(0, Math.ceil(ks.length / cols) * h - (H - top) + 4);
  scrollYpx = clamp(scrollYpx, 0, scrollMax);
  ctx.save();
  ctx.fillStyle = '#171815';
  ctx.fillRect(0, top - 4, W, 4);
  ctx.beginPath();
  ctx.rect(0, top, W, H - top);
  ctx.clip();
  ctx.fillStyle = '#f8f7f2';
  ctx.fillRect(0, 0, W, H);
  atlasRects = [];
  for (let j = cols * Math.floor(scrollYpx / h); j < ks.length; j++) {
    let x = (j % cols) * w,
      y = top + Math.floor(j / cols) * h - scrollYpx;
    if (y > H) break;
    let k = ks[j];
    atlasRects.push({ x, y, w, h, j, k });
    ctx.save();
    box(ctx, x + 2, y + 2, w - 4, h - 4, 6);
    ctx.clip();
    cover(k, x + 2, y + 2, w - 4, h - 4);
    const label = group < 0 ? groups.groups[j].length : tracks.lookup.has(k) ? '≈' : null;
    if (label) {
      ctx.fillStyle = '#141413dd';
      ctx.fillRect(x + 2, y + h - 21, 34, 19);
      ctx.fillStyle = group < 0 ? '#fff' : '#ffdf40';
      ctx.font = group < 0 ? '12px Arial' : 'bold 18px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + 18, y + h - 7);
    }
    ctx.restore();
  }
  if (scrollMax > 0) {
    ctx.fillStyle = '#ffcf0c';
    ctx.fillRect(W - 5, top + ((H - top - 45) * scrollYpx) / scrollMax, 5, 45);
  }
  ctx.restore();
}
function fold() {
  if (atlasOpen && group >= 0) {
    group = -1;
    scrollYpx = rootY;
    hint('Tap a group of shots. Pull down to return.', 1700);
  } else {
    atlasOpen = !atlasOpen;
    group = -1;
    scrollYpx = rootY;
    dirty = true;
    if (atlasOpen) {
      listening = null;
      penArmed = false;
      msg.style.opacity = 0;
    } else msg.style.opacity = 0;
  }
  dirty = true;
}
function chooseTile(d) {
  if (!d.tile) return;
  if (group < 0) {
    group = d.tile.j;
    rootY = scrollYpx;
    scrollYpx = 0;
    hint('Tap to bring in a shot · ≈ measured motion', 1400);
    return;
  }
  const o = make(d.tile.k);
  atlasOpen = false;
  group = -1;
  if (o.k === parts[1 - slot].k) slot = 1 - slot;
  insert(o, slot);
  slot = 1 - slot;
  hint(o.name + ' · ' + (o.field ? 'Motion indexed' : 'Opening preview…'));
}

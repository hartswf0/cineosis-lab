'use strict';
// A drawing owns a search, and a source can point back to that drawing.
// Keep the two playback clocks independent. Only committed matches edit the cut.
const threadJobs = new Map();
function linkedForm(o) {
  return forms.find((p) => p.id === o.linked && p.obj?.k === o.k);
}
function allowedMatch(p, h) {
  const side = parts.findIndex((o) => o.linked === p.id);
  return h.k !== p.mate?.obj?.k && h.k !== parts[side === 0 ? 1 : 0].k;
}
function beginThread(p, anchor, auto) {
  const a = anchor || (linkedForm(parts[1]) ? parts[1] : parts[0]);
  p.seed = family(a.k);
  p.recent = [
    ...new Set([
      ...parts.map((o) => o.k),
      ...historyStack.slice(-6).flatMap((t) => t.cards.slice(0, 2).map((c) => catalog.byId.get(c.id))),
    ]),
  ];
  p.auto = auto;
  p.color = tones[1];
  if (auto) {
    for (const old of forms.slice())
      if (old !== p && old.auto && old.id !== a.linked && !old.mate) removeShape(old);
  }
  if (anchor) gatherClay();
  // The latest stroke owns the next cut. Older searches can still fill their masks.
  threadJobs.clear();
  threadJobs.set(p, { anchor: a, pair: parts.slice() });
}
function resolveThread(p) {
  let job = threadJobs.get(p);
  if (!job) {
    const card = parts.find((o) => o.linked === p.id);
    if (!card || (card.k === p.obj.k && card.start === p.obj.start)) return;
    job = { pair: parts.slice() };
    threadJobs.set(p, job);
  }
  job.ready = true;
  flushThreads();
}
function flushThreads() {
  if (drag || fingers.size || review || atlasOpen || penArmed) return;
  for (const [p, job] of threadJobs) {
    if (!forms.includes(p) || p.error || job.pair.some((o, i) => parts[i] !== o)) {
      threadJobs.delete(p);
      continue;
    }
    if (!job.ready || p.loading || p.searching) continue;
    threadJobs.delete(p);
    cutFromDrawing(p, job.anchor);
    rememberTable(true);
  }
}
function cutFromDrawing(p, anchor) {
  let side = anchor ? 1 : parts.findIndex((o) => o.linked === p.id);
  if (side < 0) side = 1;
  let a = anchor || parts[1 - side];
  if (a.k === p.obj.k) return;
  const b = {
    ...p.obj,
    linked: p.id,
    t: p.obj.from,
    changed: true,
    run: true,
    dest: null,
    x: pX(p),
    y: pY(p),
  };
  invalidate();
  updateScene(...(side ? [a, b] : [b, a]));
  for (const o of sources) {
    if (!parts.includes(o)) {
      delete o.linked;
      continue;
    }
    const q = linkedForm(o);
    if (q) q.color = tones[parts.indexOf(o)];
  }
  listening = null;
  activeSide = side;
  cut.t = side ? a.len : 0;
  study(false);
  saveInk();
  write(
    el('announce'),
    parts[0].name + ' then ' + parts[1].name + '. Choose another match or follow either film.',
  );
}
// Integrate six signed flow samples from within the selected range. Short
// trims are resampled within their bounds. Fit a single scale to both axes.
const traces = new WeakMap();
function traceOf(o) {
  if (!o?.img || !o.field || o.failed) return;
  const tag = o.from + '/' + o.len;
  const last = traces.get(o);
  if (last?.tag === tag) return last.value;
  let best = 0,
    value;
  const n = Math.min(6, Math.max(1, Math.ceil(o.len / 2)));
  const first = clamp(Math.floor(o.from / 2), 0, 18 - n);
  for (
    let start = first;
    start <= Math.max(first, Math.min(18 - n, Math.floor((o.from + o.len) / 2) - n));
    start++
  ) {
    for (const camera of [false, true]) {
      let x = 0,
        y = 0,
        energy = 0,
        pts = [[0, 0]];
      for (let j = 0; j < 6; j++) {
        const off = 9 * (start + Math.floor((j * n) / 6));
        const read = (i) => Math.sinh(o.field[off + i] * tracks.meta.scale[i]) * tracks.meta.floor[i];
        const dx = read(1) + (camera ? 0 : read(3)),
          dy = read(2) + (camera ? 0 : read(4));
        energy += Math.hypot(dx, dy);
        x += dx;
        y += dy;
        pts.push([x, y]);
      }
      if (energy <= best) continue;
      best = energy;
      const xs = pts.map((v) => v[0]),
        ys = pts.map((v) => v[1]),
        l = Math.min(...xs),
        t = Math.min(...ys),
        w = Math.max(...xs) - l,
        h = Math.max(...ys) - t;
      if (Math.max(w, h) > 0)
        value = pts.map(([x, y]) => [(x - l - w / 2) / Math.max(w, h), (y - t - h / 2) / Math.max(w, h)]);
    }
  }
  traces.set(o, { tag, value });
  return value;
}
function followFilm(side) {
  const a = parts[side],
    line = traceOf(a);
  if (!line || drag || fingers.size || review || atlasOpen || penArmed) return;
  prepSound();
  previousTable = tableState();
  baseline = revisionOf(previousTable);
  const z = freeArea(),
    scale = Math.max(
      40,
      Math.min(
        z.w * 0.64,
        (z.h * 0.56) / Math.max(0.25, ...line.map((v) => 2 * Math.abs(v[1]))),
        unit() * 0.64,
      ),
    );
  makeShape(
    line.map(([x, y], i) => ({
      x: z.x + z.w / 2 + x * scale,
      y: z.y + z.h / 2 + y * scale,
      t: (i * 1000) / 6,
    })),
    a,
    true,
  );
  rememberTable();
}
function threadButton(type, i) {
  const b = document.createElement('button');
  b.className = type;
  b.id = type + i;
  b.hidden = true;
  el('controls').appendChild(b);
  return b;
}
const traceButtons = [0, 1].map((i) => {
  const b = threadButton('trace', i);
  b.innerHTML =
    '<span><svg width="22" height="17" viewBox="0 0 22 18" aria-hidden="true"><polyline fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="' +
    (i ? '#75ceff' : '#ffce30') +
    '"/></svg></span>';
  b.onclick = () => followFilm(i);
  return b;
});
const branchButtons = [0, 1, 2, 3].map((i) => {
  const b = threadButton('branch', i);
  b.onclick = () => {
    const item = b.item;
    if (!item || !forms.includes(item.p) || !allowedMatch(item.p, item.h)) return;
    focusInk = item.p;
    startBrowse(2, 0, { k: item.h.k }, true);
  };
  return b;
});
let branches = {};
function optionsFor(p) {
  const other = parts[parts[0].linked === p.id ? 1 : 0].k;
  if (
    branches.p === p &&
    branches.hits === p.hits &&
    branches.index === p.index &&
    branches.other === other &&
    branches.mate === p.mate?.obj?.k
  )
    return branches.list;
  const list = [];
  for (let j = 1; j < p.hits.length && list.length < 4; j++) {
    const i = (j + p.index) % p.hits.length,
      h = p.hits[i];
    if (!h.pack || !allowedMatch(p, h)) continue;
    const o = adjacentMovie(p, i, !navigator.connection?.saveData);
    list.push({ p, h, o });
  }
  branches = { p, hits: p.hits, index: p.index, other, mate: p.mate?.obj?.k, list };
  return list;
}
function paintThread() {
  const busy = review || atlasOpen || penArmed || drag || shaping();
  traceButtons.forEach((b, i) => {
    const a = parts[i],
      g = a.g.pic,
      // A button must never claim a parked icon or an adjacent film's drag area.
      line =
        !busy &&
        !a.g.dock &&
        g.w >= 96 &&
        g.y >= 44 &&
        g.h > 54 &&
        canShowBranch(g.x + g.w - 44, g.y - 44, 44, 43.5) &&
        traceOf(a);
    setHidden(b, !line);
    if (!line) return;
    boxAt(b, g.x + g.w - 44, g.y - 44, 44);
    if (b.line !== line) {
      b.line = line;
      b.setAttribute('aria-label', 'Follow movement in ' + a.name);
      b.querySelector('polyline').setAttribute(
        'points',
        line.map(([x, y]) => [11 + x * 16, 9 + y * 16].join(',')).join(' '),
      );
    }
  });
  const p = focusInk,
    r = cut.g;
  const width = Math.min(
    114,
    (r.h - 10) * 0.61,
    r.x - (port ? 0 : W * 0.125) - 13,
    (port ? W : W * 0.56) - r.x - r.w - 13,
  );
  const list = !busy && !r.dock && width >= 44 && p && !p.pin && canPull(p) ? optionsFor(p) : [];
  const height = Math.min((r.h - 12) * 0.5, Math.max(44, width * 0.81));
  branchButtons.forEach((b, i) => {
    const item = list[i];
    setHidden(b, !item);
    if (!item) {
      b.item = null;
      return;
    }
    const { h, o } = item;
    const right = i % 2,
      x = right ? r.x + r.w + 8 : r.x - 8 - width,
      y = r.y + r.h * 0.5 + (i < 2 ? -height - 5 : 5);
    if (!canShowBranch(x, y, width, height)) {
      setHidden(b, true);
      return;
    }
    b.bounds = { x, y, w: width, h: height };
    boxAt(b, x, y, width);
    if (b.item !== item) {
      b.item = item;
      b.setAttribute('aria-label', 'Try ' + clean(shot(h.k).title) + ' in the cut');
    }
    if (b.style.height !== px(height)) b.style.height = px(height);
    ctx.save();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(right ? r.x + r.w : r.x, r.y + r.h / 2);
    ctx.lineTo(right ? x : x + width, y + height / 2);
    ctx.stroke();
    box(ctx, x, y, width, height, 8);
    ctx.clip();
    if (o?.img) film(o, o.from + (cut.t % o.len), x, y, width, height);
    else cover(h.k, x, y, width, height);
    const path = traceOf(o);
    if (path) {
      ctx.fillStyle = '#0b1013c9';
      box(ctx, x + 3, y + height - 23, 24, 20, 6);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.beginPath();
      for (const [dx, dy] of path) ctx.lineTo(x + 15 + dx * 15, y + height - 13 + dy * 15);
      ctx.stroke();
    }
    ctx.restore();
  });
}
// Displaced shots double as return points. The picture still previews and
// drags like any spare. Only its marked strip restores a complete earlier cut.
function priorCut(o) {
  if (o.cut || parts.includes(o) || !o.g || o.g.scale >= 0.75) return -1;
  return historyStack.findLastIndex((s) => s.cards[0].id === o.s.id || s.cards[1].id === o.s.id);
}
function paintReturn(o) {
  if (priorCut(o) < 0) return;
  const r = o.g.strip;
  ctx.save();
  ctx.fillStyle = '#111713df';
  box(ctx, r.x, r.y, r.w, r.h, 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'white';
  ctx.font = 'bold 11px Arial';
  ctx.fillText('↶ Back', r.x + r.w / 2, r.y + r.h / 2, r.w - 2);
  ctx.restore();
}
function returnToCut(o) {
  const index = priorCut(o);
  if (index < 0) return false;
  const previous = historyStack[index];
  if (!validTable(previous)) return false;
  futureStack.push(tableState(), ...historyStack.splice(index + 1).reverse());
  historyStack.pop();
  restoreTable(previous, true);
  storeTable(previousTable);
  study(false);
  write(el('announce'), 'Restored ' + parts[0].name + ' then ' + parts[1].name + '. Redo available.');
  return true;
}
function syncRanges() {
  let changed = false;
  for (let side = 0; side < 2; side++) {
    const a = parts[side],
      p = linkedForm(a);
    if (!p || p.loading || p.searching || !p.hit) continue;
    p.color = tones[side];
    if (a.start !== p.obj.start || (a.from === p.obj.from && a.len === p.obj.len)) continue;
    p.obj.from = a.from;
    p.obj.len = a.len;
    p.obj.t = a.from;
    p.range = { k: p.hit.k, at: p.hit.at, from: a.from, len: a.len };
    changed = true;
  }
  if (changed) saveInk();
}

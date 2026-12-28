'use strict';
// The table owns the edit. The drawing surface can audition clips without
// disturbing the table, even when an earlier cut is parked on the edge.
const workspaceKey = 'cineosis.pullacross.table.v1';
let historyStack = [],
  futureStack = [],
  baseline = '',
  restoringTable = false;
function positionOf(o) {
  const a = o.dest || o;
  return { x: a.x / W, y: a.y / H, run: o.run, t: o.t };
}
function tableState() {
  const lineup = [...parts, ...sources.filter((o) => !parts.includes(o)), cut];
  return {
    cards: lineup.slice(0, -1).map((o) => ({
      id: o.s.id,
      pack: !!o.row,
      start: o.start,
      from: o.from,
      len: o.len,
      ...positionOf(o),
    })),
    cut: positionOf(cut),
    layers: order.map((o) => lineup.indexOf(o)),
    port,
    loops: portals.map(({ x, y, pts, ref }) => ({ x, y, pts, ref })),
  };
}
function revisionOf(t) {
  // Playback and z-order alone do not consume an undo step.
  return JSON.stringify([
    t.cards.map((o) => [o.id, o.start, o.from, o.len, o.x, o.y]),
    t.cut.x,
    t.cut.y,
    t.loops,
  ]);
}
function validTable(t) {
  return (
    t &&
    Array.isArray(t.cards) &&
    t.cards.length === 8 &&
    new Set(t.cards.map((o) => o.id)).size === 8 &&
    t.cards.every(
      (o) =>
        catalog.byId.has(o.id) &&
        Number.isFinite(o.x + o.y + o.start + o.from + o.len) &&
        o.from >= 0 &&
        o.len > 0 &&
        o.len + o.from <= 36,
    ) &&
    t.layers?.length === 9 &&
    new Set(t.layers).size === 9 &&
    t.layers.every((i) => i >= 0 && i < 9) &&
    t.cut &&
    Array.isArray(t.loops)
  );
}
function storeTable(t) {
  try {
    localStorage.setItem(workspaceKey, JSON.stringify(t));
  } catch {}
}
function rememberTable(related = false) {
  if (!ready || restoringTable || sources.length !== 8) return;
  const now = tableState(),
    sig = revisionOf(now);
  if (!related && baseline && sig !== baseline && previousTable) {
    historyStack.push(previousTable);
    historyStack = historyStack.slice(-24);
    futureStack = [];
  }
  previousTable = now;
  baseline = sig;
  storeTable(now);
  dirty = true;
}
let previousTable = null;
function restoreTable(state, fromHistory = false) {
  if (!validTable(state)) return false;
  restoringTable = true;
  invalidate();
  stopVoice();
  const nodes = recall(state.cards);
  sources = nodes;
  parts = nodes.slice(0, 2);
  items = [...nodes, cut];
  const all = [...state.cards, state.cut];
  for (let i = 0; i < items.length; i++) {
    const o = items[i],
      v = all[i];
    o.t = v.t || 0;
    o.run = !!v.run && (fromHistory || !reduce);
    let x = v.x,
      y = v.y;
    if (state.port !== port) [x, y] = [y, x];
    place(o, x * W, y * H, false);
  }
  order = state.layers.map((i) => items[i]);
  if (state.port !== port) reorient(state);
  if (fromHistory) {
    portals = state.loops.map((p) => ({ ...p, pts: p.pts.map((t) => t.slice()), pair: null }));
    persist();
  }
  for (let o of items) geom(o);
  restoringTable = false;
  dirty = true;
  previousTable = tableState();
  baseline = revisionOf(previousTable);
  return true;
}
function resumeTable() {
  try {
    return restoreTable(JSON.parse(localStorage.getItem(workspaceKey) || 'null'));
  } catch {
    return false;
  }
}
function goBack(redo = false) {
  if (drag || fingers.size || atlasOpen || drawing) return;
  const from = redo ? futureStack : historyStack,
    to = redo ? historyStack : futureStack;
  if (!from.length) {
    hint(redo ? 'Nothing to redo' : 'Nothing to undo', 950);
    return;
  }
  const state = from.pop();
  to.push(tableState());
  if (!restoreTable(state, true)) return;
  storeTable(previousTable);
  study(false);
  hint(redo ? 'Redone' : 'Undone · hold the arrow to redo', 1600);
}
function reorient(state, lineup = items) {
  // Keep edge widgets docked when portrait becomes landscape.
  arrange(false);
  [...state.cards, state.cut].forEach((o, i) => {
    const edge = state.port ? o.y : o.x;
    if (edge < 0.037 || edge > 0.963) {
      const along = state.port ? o.x : o.y;
      place(lineup[i], (port ? along : edge) * W, (port ? edge : along) * H, false);
    }
  });
}
function resizeLayout(state) {
  if (!state) {
    arrange(false);
  } else {
    const lineup = [...parts, ...sources.filter((o) => !parts.includes(o)), cut];
    if (state.port !== port) reorient(state, lineup);
    else [...state.cards, state.cut].forEach((o, i) => place(lineup[i], o.x * W, o.y * H, false));
  }
  for (let item of items) geom(item);
  previousTable = tableState();
  baseline = revisionOf(previousTable);
}
function paperWidth() {
  return W < 350 ? 78 : 94;
}
function toolsLeft() {
  return W - 53 - paperWidth() - 46;
}
function tableTools() {
  const x = W - 53 - paperWidth(),
    y = H + bar / 2;
  ctx.save();
  const center = x - 23;
  dotInk(center, y, 19, historyStack.length || futureStack.length ? '#151715' : '#e4e5e0');
  ctx.strokeStyle = historyStack.length || futureStack.length ? 'white' : '#858984';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(center - 9, y - 4);
  ctx.lineTo(center + 2, y - 4);
  ctx.bezierCurveTo(center + 12, y - 4, center + 12, y + 8, center + 2, y + 8);
  ctx.lineTo(center - 3, y + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(center - 3, y - 10);
  ctx.lineTo(center - 9, y - 4);
  ctx.lineTo(center - 3, y + 2);
  ctx.stroke();
  ctx.fillStyle = '#171916';
  box(ctx, x + 1, y - 19, paperWidth() - 3, 38, 20);
  ctx.fill();
  const p = focusInk || forms.at(-1);
  const u = x + 20;
  if (p?.path) {
    let xy = p.path.map(([a, b]) => ({ x: u + a * 32, y: y + b * 32 }));
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.color;
    ctx.stroke(strokePath(xy, p.loop));
  } else {
    ctx.beginPath();
    ctx.moveTo(u - 10, y + 5);
    ctx.bezierCurveTo(u + 5, y - 13, u + 6, y + 9, u - 2, y + 4);
    ctx.quadraticCurveTo(u - 7, y - 2, u + 9, y - 6);
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2.1;
    ctx.stroke();
    dotInk(u + 8, y - 6, 3.2, tones[0]);
  }
  textInk('Draw', x + paperWidth() * 0.665, y + 4, 13, 'white');
  ctx.restore();
}
function tableStroke(points) {
  // A closed loop on the cutting table keeps the original snapshot gesture.
  // An open stroke starts a motion search with the exact pointer timestamps.
  if (points.length < 2) return;
  const a = points[0],
    b = points.at(-1),
    xs = points.map((v) => v.x),
    ys = points.map((v) => v.y);
  const w = Math.max(...xs) - Math.min(...xs),
    h = Math.max(...ys) - Math.min(...ys);
  if (w >= 23 && h >= 23 && gap(a, b) <= Math.max(28, Math.hypot(w, h) * 0.36) && keepInk()) return;
  if (Math.max(w, h) < 23) return;
  switchPaper(true);
  makeShape(points);
}
function paperTarget(x, y) {
  if (y > 60 || x < 0 || x > W - 84) return -1;
  return x < (W - 84) / 2 ? 0 : 1;
}
function pasteDrawing(p, k) {
  if (!p.obj || p.obj.loading || p.loading || p.searching || p.error) {
    hint('Wait for the matching clip');
    return;
  }
  const other = parts[1 - k];
  if (p.obj.k === other.k) {
    hint('That shot is already on the other side');
    return;
  }
  const o = { ...p.obj, t: p.obj.from, run: true, changed: true, dest: null, x: pX(p), y: pY(p) };
  insert(o, k);
  switchPaper(false);
  rememberTable();
  hint(k ? 'Right shot replaced' : 'Left shot replaced', 1200);
}
function cutTargets() {
  const dragHint = [...fingers.values()].find(
    (d) => d.moved && d.kind === 'move' && !d.p.mate && d.y < 110,
  );
  const dst = dragHint ? paperTarget(dragHint.x, dragHint.y) : -1;
  const w = (W - 84) / 2;
  for (let k = 0; k < 2; k++) {
    const left = k * w + 5,
      bw = w - 9,
      chosen = dst === k,
      o = parts[k];
    ctx.save();
    box(ctx, left, 6, bw, 46, 10);
    ctx.clip();
    const t = o.from + (Math.floor(performance.now() * 0.012) % o.len);
    film(o, t, left, 6, 64, 48);
    ctx.fillStyle = chosen ? colors[k] : '#161816';
    ctx.fillRect(left + 56, 6, bw - 56, 46);
    ctx.fillStyle = colors[k];
    ctx.fillRect(left, 47, bw, 5);
    textInk(k ? 'Right' : 'Left', left + 56 + (bw - 56) / 2, 32, 12, chosen ? '#080808' : 'white');
    ctx.restore();
  }
  cutTab();
  if (dragHint)
    textInk(
      dst < 0 ? 'Drop on either shot' : dst ? 'Replace right shot' : 'Replace left shot',
      W / 2,
      71,
      12,
    );
}

// A replacement borrows a free space from the incoming clip. Never gather
// or reorder unrelated films just because the editor changed one passage.
function retainStash() {
  if (!previousTable || previousTable.port !== port) return;
  const places = previousTable.cards.slice(2);
  const occupied = new Set();
  const homeless = [];
  for (let o of sources.filter((o) => !parts.includes(o))) {
    const place = places.find((p) => p.id === o.s.id);
    if (place) {
      occupied.add(place);
      put(o, place);
    } else homeless.push(o);
  }
  const free = places.filter((p) => !occupied.has(p));
  homeless.forEach((o, i) => {
    if (free[i]) put(o, free[i]);
  });
  function put(o, t) {
    place(o, t.x * W, t.y * H);
  }
}

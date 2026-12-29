'use strict';
// One undo record for each completed gesture, including both fingers of a stretch.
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
    layout: 3,
    clay: freezeClay(),
    width: W,
    height: H,
    places: [...home().slice(0, 2), ...Array.from({ length: 6 }, (_, i) => spare(i)), home()[2]],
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
    t.clay
      .slice()
      .sort((a, b) => a.id - b.id)
      .map((p) => [p.id, p.x, p.y, p.path, p.mate, p.range, p.choice]),
  ]);
}
function validTable(t) {
  return (
    t &&
    Array.isArray(t.cards) &&
    t.cards.length === 8 &&
    new Set(t.cards.map((o) => o.id)).size >= 7 &&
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
    place(o, ...moveWithTable(state, v, i, x, y), false);
  }
  order = state.layers.map((i) => items[i]);
  if (state.port !== port) reorient(state);
  else if (!state.layout) upgrade(state);
  listening = null;
  penArmed = false;
  if (fromHistory) {
    portals = state.loops.map((p) => ({ ...p, pts: p.pts.map((t) => t.slice()), pair: null }));
    persist();
    restoreInk(state.clay || []);
    saveInk();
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
  if (drag || fingers.size || atlasOpen) return;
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
// Migrate the original two banks only if still at their default coordinates.
// Preserve cards the editor moved or docked.
function upgrade(state) {
  const h = home();
  const mid = H * (port ? 0.483 : 0.473);
  const previousS = Math.min(port ? W * 0.455 : W * 0.256, H * (port ? 0.235 : 0.363), 470);
  const previousO = Math.min(W * (port ? 0.69 : 0.314), H * (port ? 0.312 : 0.428), 545);
  const sh = previousS * 0.75 + Math.max(30, previousS * 0.142);
  const oh = previousO * 0.75 + Math.max(35, previousO * 0.146);
  const gap = port ? Math.min(H * 0.073, 100) : Math.min(0.109 * H, 145);
  [...state.cards, state.cut].forEach((v, i) => {
    let at;
    if (i < 2 || i === 8) {
      const x = i === 8 ? W / 2 : W / 2 + (i ? 1 : -1) * previousS * (port ? 0.54 : 0.545);
      const y = mid + (i === 8 ? (sh + gap) / 2 : -(oh + gap) / 2);
      if (Math.hypot(v.x * W - x, v.y * H - y) < 16) at = h[i === 8 ? 2 : i];
    } else {
      for (let j = 0; j < 6; j++) {
        const along = [0.183, 0.495, 0.814][j % 3] + (j < 3 ? -0.008 : 0.013);
        const side = port
          ? [0.079, 0.099, 0.072, 0.867, 0.897, 0.863][j]
          : [0.077, 0.126, 0.067, 0.902, 0.937, 0.888][j];
        if (Math.hypot(v.x - (port ? along : side), v.y - (port ? side : along)) < 0.006) at = spare(j);
      }
    }
    if (at) place(items[i], ...at, false);
  });
}
function moveWithTable(state, v, i, x = v.x, y = v.y) {
  if (state.places && (state.width !== W || state.height !== H)) {
    const [u, w] = state.places[i];
    if (Math.hypot(v.x * state.width - u, v.y * state.height - w) < 2)
      return i < 2 || i === 8 ? home()[i === 8 ? 2 : i] : spare(i - 2);
  }
  return [x * W, y * H];
}
function resizeLayout(state) {
  if (!state) {
    arrange(false);
  } else {
    const lineup = [...parts, ...sources.filter((o) => !parts.includes(o)), cut];
    if (state.port !== port) {
      reorient(state, lineup);
      gatherClay();
    } else
      [...state.cards, state.cut].forEach((o, i) => place(lineup[i], ...moveWithTable(state, o, i), false));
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
  ctx.fillStyle = penArmed ? '#ffcb14' : '#171916';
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
  textInk(penArmed ? 'Ready' : 'Draw', x + paperWidth() * 0.665, y + 4, 13, penArmed ? '#111' : 'white');
  ctx.restore();
}
function readyPen(on) {
  penArmed = on;
  dirty = true;
  if (on) hint('Draw over any picture or line', 1800);
  else msg.style.opacity = 0;
}
function paperTarget(x, y) {
  // Target the real pictures or the actual halves of the output strip.
  if (y >= H) return -1;
  const side = which(x, y);
  return side >= 0 ? side : parts.findIndex((o) => inside(x, y, o.g));
}
function pasteDrawing(p, k) {
  if (!p.obj || p.obj.loading || p.loading || p.searching || p.error) {
    hint('Wait for the matching clip');
    return;
  }
  const other = parts[1 - k];
  if (p.obj.k === other.k && !(p.range && (p.obj.from !== other.from || p.obj.start !== other.start))) {
    hint('That shot is already on the other side');
    return;
  }
  const o = { ...p.obj, t: p.obj.from, run: true, changed: true, dest: null, x: pX(p), y: pY(p) };
  if (o.k === other.k) {
    const pair = parts.slice();
    pair[k] = o;
    updateScene(...pair);
    study(false);
  } else insert(o, k);
  listening = null;
  penArmed = false;
  hint(k ? 'Right shot replaced' : 'Left shot replaced', 1200);
}
function outlineTarget(k) {
  const a = parts[k].g;
  ctx.save();
  ctx.strokeStyle = colors[k];
  ctx.lineWidth = 5;
  for (const b of [a, split(k)]) {
    box(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.stroke();
  }
  ctx.restore();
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
    if (place && !occupied.has(place)) {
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

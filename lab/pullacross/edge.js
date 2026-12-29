'use strict';
// Keep a parked object's table position intact. The edge is a presentation
// of that same object, so it can be pulled out without rebuilding its movie.
const icons = new Map();
const pinIcon = (a) => icons.get(a);
function edgeAt(x, y) {
  const distances = [x, W - x, y, H - y],
    d = Math.min(...distances);
  if (d > 27) return null;
  const side = distances.indexOf(d);
  return { side, at: clamp(side < 2 ? y / H : x / W, 0, 1) };
}
function edgePoint(pin) {
  const { side, at } = pin;
  return side < 2
    ? [side ? W - 27 : 27, clamp(at * H, 27, H - 27)]
    : [clamp(at * W, 27, W - 27), side === 2 ? 27 : H - 27];
}
function onRack(o) {
  if (o.cut || parts.includes(o)) return false;
  const a = o.dest || o;
  for (let i = 0; i < 6; i++) {
    const [x, y] = spare(i);
    if (Math.hypot(a.x - x, a.y - y) < 2) return true;
  }
  return false;
}
function layoutIcons() {
  icons.clear();
  const all = [...items, ...forms, ...portals];
  function put(o, x, y, rack = false) {
    let best = Infinity,
      spot;
    const consider = (a, b) => {
      let dist = (a - x) ** 2 + (b - y) ** 2;
      if (dist >= best) return;
      for (const c of icons.values()) if ((c.x - a) ** 2 + (c.y - b) ** 2 < 49 ** 2) return;
      best = dist;
      spot = { x: a, y: b, rack };
    };
    consider(x, y);
    if (!spot) {
      for (let t = 27; t <= H - 27; t += 4) {
        consider(27, t);
        consider(W - 27, t);
      }
      for (let t = 27; t <= W - 27; t += 4) {
        consider(t, 27);
        consider(t, H - 27);
      }
    }
    icons.set(o, spot || { x, y, rack });
  }
  for (const o of all) if (o.pin) put(o, ...edgePoint(o.pin));
  for (const o of sources)
    if (!o.pin && onRack(o) && !(drag?.o === o && drag.moved)) {
      const a = o.dest || o;
      put(o, port ? a.x : a.x < W / 2 ? 28 : W - 28, port ? 29 : a.y, true);
    }
}
function iconAt(x, y) {
  for (const [o, c] of icons) if (Math.hypot(c.x - x, c.y - y) <= 26) return o;
}
function iconBox(o) {
  const { x, y } = icons.get(o);
  const pic = { x: x - 23, y: y - 23, w: 46, h: 46 };
  o.g = { ...pic, scale: 0.24, dock: true, pic, strip: { ...pic, h: 0 } };
}
function drawIcon(o, c) {
  let { x, y, rack } = c;
  const i = parts.indexOf(o),
    isDrawing = !!o.query;
  const tint = i >= 0 ? colors[i] : o.cut ? '#191b19' : o.color || '#fff';
  const back = rack && priorCut(o) >= 0;
  let filmObj = o,
    frame = o.t;
  if (o.cut) {
    const side = frame >= parts[0].len ? 1 : 0;
    filmObj = parts[side];
    frame += filmObj.from - (side ? parts[0].len : 0);
  }
  if (isDrawing) {
    filmObj = o.obj;
    frame = filmObj ? filmObj.from + phaseInk(o, performance.now()) * filmObj.len : 0;
  }
  if (o.pts) {
    const j = reduce ? 0 : Math.floor(performance.now() / 85) % (o.ref[0].len + o.ref[1].len);
    const k = j < o.ref[0].len ? 0 : 1;
    filmObj = o.pair?.[k] || { k: catalog.byId.get(o.ref[k].id) };
    frame = o.ref[k].from + j - (k ? o.ref[0].len : 0);
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#171b18';
  ctx.shadowColor = '#0d172b45';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  if (filmObj) film(filmObj, frame, x - 30, y - 22, 60, 44);
  ctx.restore();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = tint;
  ctx.stroke();
  if (o.cut) {
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = colors[k];
      ctx.beginPath();
      ctx.arc(x, y, 22, k * Math.PI, (k + 1) * Math.PI);
      ctx.stroke();
    }
  }
  if (back || !rack) {
    ctx.fillStyle = '#131715';
    ctx.beginPath();
    ctx.arc(x + 14, y + 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    const lines = back
      ? [
          [
            [-5, 0],
            [-1, -4],
          ],
          [
            [-5, 0],
            [-1, 4],
          ],
          [
            [-5, 0],
            [4, 0],
            [4, 4],
          ],
        ]
      : [
          [
            [-3, 3],
            [3, -3],
          ],
          [
            [-2, -3],
            [3, -3],
            [3, 2],
          ],
        ];
    for (const line of lines) {
      ctx.moveTo(x + 14 + line[0][0], y + 14 + line[0][1]);
      for (const [u, v] of line.slice(1)) ctx.lineTo(x + 14 + u, y + 14 + v);
    }
    ctx.stroke();
  }
  ctx.restore();
}
function paintIcons() {
  for (const [o, c] of icons) drawIcon(o, c);
}
function moveCard(d) {
  const o = d.o;
  o.pin = edgeAt(d.x, d.y);
  const dx = d.x - d.x0,
    dy = d.y - d.y0;
  o.x = clamp((d.grabX ?? d.ox) + dx, 8, W - 8);
  o.y = clamp((d.grabY ?? d.oy) + dy, 8, H - 8);
  if (o.pin) {
    o.x = d.startIcon?.rack ? W * 0.5 : d.ox;
    o.y = d.startIcon?.rack ? H * 0.72 : d.oy;
  } else if (!d.raised) {
    d.raised = true;
    raise(o);
  }
}
function touchPicture(o, x, y) {
  const i = parts.indexOf(o);
  if (i < 0) return false;
  const g = o.g.pic;
  if (g.w < 96) return false;
  if (x < g.x + Math.min(44, g.w * 0.3) || x > g.x + g.w - Math.min(44, g.w * 0.3)) {
    startBrowse(i, x < g.x + g.w * 0.5 ? -1 : 1, null, true);
    return true;
  }
  return false;
}
function paintPicture(o, i, g) {
  if (i < 0 || g.w < 96 || review || penArmed || atlasOpen || drag || shaping()) return;
  ctx.save();
  for (const dir of [-1, 1]) {
    const x = dir < 0 ? g.x + 15 : g.x + g.w - 15,
      y = g.y + g.h * 0.5;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - dir * 3, y - 6);
    ctx.lineTo(x + dir * 3, y);
    ctx.lineTo(x - dir * 3, y + 6);
    ctx.strokeStyle = '#0009';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }
  ctx.restore();
}
// A source title links to its record. The measured line beside it searches.
function paintLabel(o, i) {
  const g = o.g.pic;
  o.label = null;
  if (o.g.dock || g.w < 96 || review || penArmed || atlasOpen || drag || shaping() || g.y < 32) return;
  const y = g.y - 16;
  const w = g.w - (traceOf(o) ? 45 : 0);
  ctx.save();
  ctx.font = 'bold 12px Arial';
  ctx.fillStyle = '#161b1b';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let name = o.name;
  while (name.length > 1 && ctx.measureText(name + '…').width > w - 14) name = name.slice(0, -1);
  ctx.fillText(name + (name === o.name ? '' : '…'), g.x + 12, y);
  ctx.fillStyle = colors[i];
  ctx.beginPath();
  ctx.arc(g.x + 4, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  o.label = { x: g.x, y: g.y - 33, w, h: 33 };
}
function swapInto(o, k, d) {
  // Positions belong to the slots, including a user's parked positions.
  const old = parts[k],
    a = old.dest || old,
    b = o.dest || o;
  const from = d ? [d.ox, d.oy, d.wasPin] : [b.x, b.y, o.pin];
  const to = [a.x, a.y, old.pin];
  old.pin = from[2];
  o.pin = to[2];
  place(old, from[0], from[1]);
  place(o, to[0], to[1]);
  const prior = parts.indexOf(o);
  if (prior >= 0) parts[prior] = old;
  parts[k] = o;
  raise(o);
  raise(cut);
}
function parkInk(d) {
  const p = d.p;
  p.pin = edgeAt(d.x, d.y);
  if (!p.pin) return false;
  p.x = d.ox / W;
  p.y = d.oy / H;
  p.dx = p.dy = 0;
  d.target = null;
  return true;
}
function pullIcon(o, icon, x, y, e) {
  if (o.query) {
    if ([...fingers.values()].some((d) => d.p === o)) return true;
    inkDown(e, { p: o, rim: false });
    const d = fingers.get(e.pointerId);
    d.kind = 'move';
    d.edge = 0;
    d.allowPull = false;
    d.startIcon = icon;
    d.wasPin = o.pin;
    return true;
  }
  if (o.pts) {
    drag = {
      id: e.pointerId,
      mode: 'portal',
      portal: o,
      x0: x,
      y0: y,
      x,
      y,
      ox: o.x,
      oy: o.y,
      began: performance.now(),
      wasPin: o.pin,
      startIcon: icon,
    };
    return true;
  }
  return false;
}
function canShowBranch(x, y, w, h) {
  const cutBox = cut.g;
  if (cutBox.x < x + w && cutBox.x + cutBox.w > x && cutBox.y < y + h && cutBox.y + cutBox.h > y)
    return false;
  if (
    portals.some(
      (p) =>
        !p.pin &&
        Math.abs(p.x * W - (x + w / 2)) < w / 2 + p.w * 0.6 &&
        Math.abs(p.y * H - (y + h / 2)) < h / 2 + p.h * 0.6,
    )
  )
    return false;
  for (const c of icons.values())
    if (c.x > x - 26 && c.x < x + w + 26 && c.y > y - 26 && c.y < y + h + 26) return false;
  for (const o of sources) {
    const r = o.g;
    if (!r.dock && r.x < x + w && r.x + r.w > x && r.y < y + h && r.y + r.h > y) return false;
  }
  return !forms.some(
    (p) =>
      !p.pin &&
      p.geom &&
      p.geom.x < x + w &&
      p.geom.x + p.geom.w > x &&
      p.geom.y < y + h &&
      p.geom.y + p.geom.h > y,
  );
}
// Replacing the film in a slot also replaces its spare. Keep a rolling
// order for that slot so consecutive taps do not just swap the same two.
const reels = [null, null];
function turnReel(side) {
  const current = parts[side],
    fixed = parts[1 - side];
  const reelState = reels[side];
  if (!reelState || reelState.fixed !== fixed || reelState.current !== current) return reel(side);
  const seq = reelState.sequence;
  return [...seq.slice(reelState.i), ...seq.slice(0, reelState.i)].map((entry, i) => ({
    ...entry,
    original: i === 0,
    o: i === 0 ? current : entry.o,
  }));
}
function startBranch(b, x, y, e) {
  const { p, h, o } = b.item;
  drag = { mode: 'option', p, h, film: o || make(h.k, h.at), x, y, x0: x, y0: y, id: e.pointerId };
  dirty = true;
}
function optionGhost() {
  if (drag?.mode !== 'option' || !drag.moved) return;
  const { x, y, film: o } = drag;
  const pin = edgeAt(x, y);
  const k = pin ? -1 : paperTarget(x, y);
  if (k >= 0) outlineTarget(k);
  ctx.save();
  if (pin) {
    const [cx, cy] = edgePoint(pin);
    drawIcon(o, { x: cx, y: cy });
  } else {
    const a = clamp(x, 50, W - 50),
      b = clamp(y - 24, 40, H - 40);
    box(ctx, a - 48, b - 36, 96, 72, 10);
    ctx.lineWidth = 5;
    ctx.strokeStyle = k < 0 ? 'white' : colors[k];
    ctx.stroke();
    ctx.clip();
    film(o, o.from + (cut.t % o.len), a - 48, b - 36, 96, 72);
  }
  ctx.restore();
}
function dropBranch(d, x, y) {
  const { p, h, film: o } = d;
  const pin = d.moved && edgeAt(x, y);
  const k = d.moved && !pin ? paperTarget(x, y) : -1;
  if (!d.moved || (k >= 0 && parts[k].linked === p.id)) {
    focusInk = p;
    startBrowse(2, 0, { k: h.k }, true);
    return;
  }
  const existing = sources.find((v) => v.k === h.k);
  if (k >= 0) {
    if (existing) splice(existing, k);
    else insert(o, k);
    return;
  }
  if (parts.includes(existing)) return;
  const last =
    existing ||
    spareList()
      .reverse()
      .find((v) => !v.pin && onRack(v));
  if (!last) {
    hint('Park a spare or drop on a picture', 1200);
    return;
  }
  if (!existing) {
    sources[sources.indexOf(last)] = o;
    items[items.indexOf(last)] = o;
    order[order.indexOf(last)] = o;
  }
  const v = existing || o;
  v.pin = pin || null;
  place(v, pin ? W * 0.5 : x, pin ? H * 0.72 : y, false);
  raise(v);
}
function movingClay() {
  return (
    [...fingers.values()].some((d) => d.kind === 'move' && d.moved) || (drag?.mode === 'portal' && drag.moved)
  );
}
function discardAt(x, y) {
  const r = el('draw').getBoundingClientRect();
  return y > H + 5 && x >= r.left && x <= r.right;
}

'use strict';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let sources = [],
  items = [],
  parts = [],
  order = [],
  cut = { cut: true, t: 0, run: !reduce },
  W,
  H,
  port,
  S,
  O,
  T,
  margin,
  sw,
  sh,
  ow,
  oh,
  drag,
  prev = 0,
  dirty = true,
  stopTimer,
  blank = 0,
  guide = 0,
  ready = false;
const colors = ['#ffbb00', '#088bd1'];
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d'),
  msg = document.querySelector('output');
const clamp = (x, l, h) => Math.max(l, Math.min(h, x)),
  inside = (x, y, r) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
let grid = document.createElement('canvas'),
  gridKey = '';
function hint(t, ms = 3200) {
  msg.textContent = t;
  msg.style.opacity = 1;
  clearTimeout(stopTimer);
  stopTimer = setTimeout(() => (msg.style.opacity = 0), ms);
}
function size() {
  const prior = ready && items.length === 9 && items.every((o) => Number.isFinite(o.x)) ? tableState() : null;
  W = innerWidth;
  viewH = innerHeight;
  bar = viewH < 510 ? 48 : 52;
  H = viewH - bar - document.getElementById('space').offsetHeight;
  msg.style.bottom = viewH - H + 6 + 'px';
  port = H >= W;
  let d = Math.min(2, devicePixelRatio || 1);
  for (const c of [canvas, grid]) {
    c.width = Math.floor(W * d);
    c.height = Math.floor((c === grid ? H : viewH) * d);
    c.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
  }
  gridKey = '';
  T = port ? H : W;
  margin = port ? 0.14 : 0.153;
  S = Math.min(port ? W * 0.445 : W * 0.202, H * (port ? 0.222 : 0.38), 470);
  O = Math.min(W * (port ? 0.61 : 0.283), H * (port ? 0.252 : 0.441), 545);
  if (!port && H < 470) {
    const capacity = Math.max(168, (H - 46 - clamp(H * 0.096, 37, 86) - 65) / 0.75);
    const f = Math.min(1, capacity / (S + O));
    S *= f;
    O *= f;
  }
  sw = S;
  ow = O;
  sh = S * 0.75 + Math.max(30, S * 0.142);
  oh = O * 0.75 + Math.max(35, O * 0.146);
  if (ready) {
    resizeLayout(prior);
    resetFingers();
    ink = [];
    if (prior) saveInk();
  }
  drag = null;
  dirty = true;
}
function spareSize() {
  return Math.min((W - 42) / 6, H * 0.081, 114);
}
function home() {
  const center = W * (port ? 0.5 : 0.345);
  const gap = clamp(H * (port ? 0.065 : 0.096), 37, 86);
  const top = port ? spareSize() * 0.75 + 72 : Math.max(45, (H - sh - oh - gap) / 2);
  const y = top + sh / 2;
  return [
    [center - S * 0.54, y],
    [center + S * 0.54, y],
    [center, top + sh + gap + oh / 2],
  ];
}
function spare(i) {
  if (port) return [((i + 0.5) * W) / 6, Math.max(H * 0.045, spareSize() * 0.375 + 16)];
  return [i < 3 ? W * 0.067 : W * 0.933, H * (0.17 + (i % 3) * 0.33)];
}
function arrange(animate) {
  let h = home(),
    others = sources.filter((o) => !parts.includes(o));
  [...parts, cut].forEach((o, i) => place(o, ...h[i], animate));
  others.forEach((o, i) => place(o, ...spare(i), animate));
  order = [...others, ...parts, cut];
  dirty = true;
}
function place(o, x, y, animate = true) {
  if (animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) o.dest = { x, y };
  else {
    o.x = x;
    o.y = y;
    o.dest = null;
  }
}
function geom(o) {
  if (pinIcon(o)) return iconBox(o);
  const dock = false;
  const d = drag?.o === o && drag.mode === 'move' && drag.moved ? drag : null;
  const edge = d ? Math.min(d.x, d.y, W - d.x, H - d.y) : 100;
  const f = clamp((edge - 26) / 52, 0, 1);
  const scale = 0.28 + 0.72 * f * f * (3 - 2 * f);
  const w = (o.cut ? ow : sw) * scale,
    h = (o.cut ? oh : sh) * scale;
  let x = clamp(o.x - w / 2, 4, W - w - 4),
    y = clamp(o.y - h / 2, 4, H - h - 4);
  let stripH = dock ? 0 : h - w * 0.75,
    strip = { x, y: o.cut ? y : y + h - stripH, w, h: stripH };
  o.g = { x, y, w, h, strip, dock, scale, pic: { x, y: o.cut ? y + stripH : y, w, h: h - stripH } };
}
function box(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
function gridDraw() {
  const pins = [...icons.values()].filter((c) => !c.rack);
  const key = [W, H, ...pins.map((c) => [c.x | 0, c.y | 0])].join('_');
  if (key === gridKey) return;
  gridKey = key;
  const c = grid.getContext('2d');
  c.fillStyle = '#faf9f4';
  c.fillRect(0, 0, W, H);
  const step = clamp(Math.max(W, H) / 26, 26, 60);
  c.beginPath();
  // The grid bends locally around each parked film on any of the four edges.
  for (const vertical of [true, false]) {
    const across = vertical ? W : H,
      along = vertical ? H : W;
    for (let i = across / 2 - Math.floor(across / (2 * step)) * step; i < across; i += step) {
      for (let j = 0; j <= along + 10; j += 10) {
        let x = vertical ? i : j,
          y = vertical ? j : i;
        for (const p of pins) {
          const dx = p.x - x,
            dy = p.y - y,
            t = Math.max(0, 1 - (dx * dx + dy * dy) / 8100);
          x += dx * t * t * 0.5;
          y += dy * t * t * 0.5;
        }
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
    }
  }
  c.strokeStyle = '#3b73972a';
  c.lineWidth = 0.8;
  c.stroke();
}
function strip(o, start, n, r, k) {
  let count = clamp(Math.round(r.w / (r.h * 1.19)), 3, 12);
  ctx.fillStyle = '#181915';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  for (let j = 0; j < count; j++)
    film(
      o,
      start + ((j + 0.45) * n) / count,
      r.x + (r.w * j) / count + 0.7,
      r.y + 1,
      r.w / count - 1.3,
      r.h - 2,
    );
  if (k >= 0) {
    ctx.strokeStyle = colors[k];
    ctx.lineWidth = 3;
    ctx.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
  }
}
function sourceBand(o) {
  let r = o.g.strip;
  return { x: r.x + (r.w * o.from) / 36, y: r.y, w: (r.w * o.len) / 36, h: r.h };
}
function split(k) {
  let r = cut.g.strip,
    duo = reviewPair(review),
    ratio = duo[0].len / (duo[0].len + duo[1].len);
  return { x: r.x + (k ? r.w * ratio : 0), w: r.w * (k ? 1 - ratio : ratio), y: r.y, h: r.h };
}
function bridge(o, k) {
  if (o.pin || cut.pin) return;
  let a = sourceBand(displayFilm(o)),
    b = split(k),
    p = o.g;
  if (p.dock) a = { x: p.x + 15, y: p.y + 24, w: 18, h: 0 };
  if (cut.g.dock) b = { x: cut.g.x + 16 + k * 8, y: cut.g.y + 24, w: 8, h: 0 };
  let y = a.y + a.h,
    Y = b.y,
    m = (y + Y) / 2;
  let bend = drag?.mode === 'bridge' && drag.moved ? (drag.x - drag.x0) * (drag.k === k ? 1.15 : 0.35) : 0;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, y);
  ctx.bezierCurveTo(a.x + bend, m, b.x + bend, m, b.x, Y);
  ctx.lineTo(b.x + b.w, Y);
  ctx.bezierCurveTo(b.x + b.w + bend, m, a.x + a.w + bend, m, a.x + a.w, y);
  ctx.closePath();
  ctx.fillStyle = colors[k] + (drag?.o === o ? '58' : '30');
  ctx.fill();
  ctx.strokeStyle = colors[k];
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.restore();
}
function marker(x, y, h) {
  ctx.fillStyle = '#141414';
  ctx.fillRect(x - 2, y, 4, h);
  ctx.fillStyle = 'white';
  ctx.fillRect(x - 1, y, 2, h);
  ctx.beginPath();
  ctx.arc(x, y + 4, 3.5, 0, 7);
  ctx.fill();
}
function playIcon(x, y, run, col = '#fff') {
  ctx.fillStyle = col;
  if (run) {
    ctx.fillRect(x - 6, y - 8, 4, 16);
    ctx.fillRect(x + 2, y - 8, 4, 16);
  } else {
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 9);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x - 5, y + 9);
    ctx.fill();
  }
}
function draw(o) {
  const original = o;
  o = displayFilm(o);
  let { x, y, w, h, pic: p, strip: r, dock, scale } = o.g,
    k = parts.indexOf(original),
    edge = k >= 0 ? colors[k] : '#121314';
  ctx.save();
  box(ctx, x, y, w, h, dock ? 24 : 6);
  ctx.shadowColor = '#172c4126';
  ctx.shadowBlur = w > 100 ? 8 : 0;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#121314';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  if (dock) {
    let ob = o.cut ? parts[o.t >= parts[0].len ? 1 : 0] : o;
    film(ob, ob.t, x - 8, y, 64, 48);
    ctx.fillStyle = '#0007';
    ctx.fillRect(x, y, w, h);
    playIcon(x + 24, y + 24, o.run);
    ctx.restore();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  if (o.cut) {
    const pair = reviewPair(review),
      t = review?.value && !review.p ? review.offset : o.t;
    const side = t < pair[0].len ? 0 : 1,
      obj = pair[side],
      j = obj.from + t - (side ? pair[0].len : 0);
    film(obj, j, p.x, p.y, p.w, p.h);
    pair.forEach((v, i) => strip(v, v.from, v.len, split(i), i));
    marker(r.x + (r.w * t) / (pair[0].len + pair[1].len), r.y, r.h);
    ctx.fillStyle = colors[side];
    ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
  } else {
    film(o, o.t, p.x, p.y, p.w, p.h);
    paintPicture(original, k, p);
    strip(o, 0, 36, r, -1);
    if (k !== -1) {
      let a = sourceBand(o);
      ctx.fillStyle = '#0008';
      ctx.fillRect(r.x, r.y, a.x - r.x, r.h);
      ctx.fillRect(a.x + a.w, r.y, r.x + r.w - a.x - a.w, r.h);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 3;
      ctx.strokeRect(a.x + 1.5, a.y + 1.5, a.w - 3, a.h - 3);
      if (scale > 0.7) {
        ctx.fillStyle = edge;
        for (let pos of [a.x + 2, a.x + a.w - 2]) {
          box(ctx, pos - 3, a.y + a.h * 0.23, 6, a.h * 0.54, 2);
          ctx.fill();
        }
      }
    }
    if (scale > 0.63 || k !== -1) marker(r.x + (r.w * o.t) / 36, r.y, r.h);
  }
  if (!o.run && w > 60) {
    ctx.fillStyle = '#000b';
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 18, 0, 7);
    ctx.fill();
    playIcon(p.x + p.w / 2, p.y + p.h / 2, false);
  }
  if (!o.cut && (o.failed || o.loading)) {
    ctx.fillStyle = '#161813cc';
    ctx.fillRect(p.x, p.y + p.h - 20, 55, 20);
    ctx.fillStyle = 'white';
    ctx.textAlign = 'left';
    ctx.font = '11px Arial';
    ctx.fillText(o.failed ? 'Still' : 'Loading', p.x + 5, p.y + p.h - 6);
  }
  ctx.restore();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#0009';
  box(ctx, x, y, w, h, 6);
  ctx.stroke();
  paintReturn(original);
  if (o.cut && scale > 0.87 && y + h + 16 < H && H > 510) {
    const pair = reviewPair(review),
      t = review?.value && !review.p ? review.offset : o.t;
    const side = t < pair[0].len ? 0 : 1;
    ctx.font = '600 12px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#121715';
    ctx.fillText(
      (review && !review.p && review.value ? 'Preview' : 'Cut') +
        '  ' +
        ((pair[0].len + pair[1].len) / 12).toFixed(2) +
        's',
      x,
      y + h + 16,
    );
    ctx.textAlign = 'right';
    ctx.fillText(
      enabled ? kind(review?.p && review.value ? review.value : listening?.obj || pair[side]) : 'Muted',
      x + w,
      y + h + 16,
    );
  }
}
function paint() {
  ctx.fillStyle = '#f8f7f2';
  ctx.fillRect(0, 0, W, viewH);

  layoutIcons();
  for (let o of items) geom(o);
  gridDraw();
  ctx.drawImage(grid, 0, 0, W, H);
  parts.forEach(bridge);
  bridgeArt();
  order.filter((o) => !o.g.dock).forEach(draw);
  parts.forEach(paintLabel);
  if (drag?.mode === 'pull' || (drag?.mode === 'paper' && drag.o)) {
    let { x, y, o } = drag,
      k = which(x, y),
      b = k >= 0 ? split(k) : { x: x - 62, y: y - 23, w: 124, h: 46 };
    if (k >= 0) {
      ctx.fillStyle = '#fff5';
      ctx.fillRect(cut.g.pic.x, cut.g.pic.y, cut.g.pic.w, cut.g.pic.h);
      film(o, o.from + o.len / 2, cut.g.pic.x, cut.g.pic.y, cut.g.pic.w, cut.g.pic.h);
    }
    ctx.save();
    ctx.globalAlpha = 0.87;
    strip(o, o.from, o.len, b, k < 0 ? 0 : k);
    ctx.restore();
  }

  if (drag?.mode === 'move' && drag.moved) {
    let t = target(drag);
    if (t) {
      let r = t.g;
      box(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 8);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ffce12';
      ctx.stroke();
      ctx.fillStyle = '#151915';
      ctx.beginPath();
      ctx.arc(drag.x, drag.y, 21, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.font = '26px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('≈', drag.x, drag.y + 8);
    }
  }
  paintThread();
  paintClay();
  drawPortals();
  paintIcons();
  optionGhost();
  audition();
  if (atlasOpen) sheet();
  bead();
  updateReader();
}
function tick(now) {
  let dt = Math.min(0.075, (now - prev) / 1000) || 0;
  prev = now;
  flushThreads();
  syncAudio();
  advanceReview(dt);
  inkTick(now, dt);
  for (let o of items) {
    if (o.dest) {
      let f = 1 - Math.exp(-dt * 13);
      o.x += (o.dest.x - o.x) * f;
      o.y += (o.dest.y - o.y) * f;
      if (Math.hypot(o.dest.x - o.x, o.dest.y - o.y) < 0.5) {
        o.x = o.dest.x;
        o.y = o.dest.y;
        o.dest = null;
      }
      dirty = true;
    }
    if (o.cut && o.t >= parts[0].len + parts[1].len) o.t = 0;
    if (o.run && !review && !(drag?.o === o && ['scrub', 'cutstrip', 'pull'].includes(drag.mode))) {
      let before = o.t | 0;
      o.t =
        (o.cut && voice && sig.startsWith('loop')
          ? clockFrame + (ac.currentTime - clock) * 12
          : o.t + dt * 12) % (o.cut ? parts[0].len + parts[1].len : 36);
      if ((o.t | 0) !== before) dirty = true;
    }
  }
  if (!review && showUntil > now && parts.every((o) => o.run)) {
    for (let o of parts) o.t = o.from + (cut.t % 12);
  }
  if (((portals.length && !reduce) || stretch || drag?.mode === 'portal') && now - (tick.last || 0) > 55) {
    dirty = true;
    tick.last = now;
  }
  if (dirty) {
    paint();
    dirty = false;
  }
  requestAnimationFrame(tick);
}
function which(x, y) {
  let r = cut.g;
  if (!inside(x, y, { x: r.x - 12, y: r.y - 14, w: r.w + 24, h: r.h + 26 })) return -1;
  return x < (r.dock ? r.x + 24 : split(1).x) ? 0 : 1;
}
function raise(o) {
  order = order.filter((v) => v !== o).concat(o);
}
function follow(x, reveal) {
  let k = x < split(1).x ? 0 : 1,
    ob = parts[k],
    r = split(k),
    n = clamp(Math.floor(((x - r.x) / r.w) * ob.len), 0, ob.len - 1);
  cut.t = (k ? parts[0].len : 0) + n;
  cut.run = false;
  ob.t = ob.from + n;
  ob.run = false;
  if (reveal) {
    if (ob.g.scale < 0.85 || ob.g.dock) ob.pin = null;
    raise(ob);
    showUntil = 0;
    hint(ob.name + '  ·  ' + seconds(ob, ob.t).toFixed(2) + ' s', 4100);
  }
}
function splice(o, k, d = null) {
  invalidate();
  if (parts[k] !== o) swapInto(o, k, d);
  activeSide = k;
  cut.t = k ? parts[0].len : 0;
  cut.run = true;
  o.run = true;
  dirty = true;
  study(false);
  write(el('announce'), o.name + ' in the cut. Undo available.');
}
function scatter(o) {
  let others = items.filter((v) => v !== o);
  place(o, W * 0.5, H * 0.47);
  raise(o);
  others.forEach((v, i) => {
    let a = i % 2 ? 0.913 : 0.087,
      b = 0.135 + Math.floor(i / 2) * 0.24;
    place(v, port ? b * W : a * W, port ? a * H : b * H);
  });
  hint('Double-tap open space to gather the films.');
}
canvas.onpointerdown = (e) => {
  if (!ready || e.button !== 0) return;
  const x = e.clientX,
    y = e.clientY;
  if (review?.direct && !fingers.size) endBrowse(false, true);
  if (review) {
    const picked = review.p && where(x, y);
    if (picked?.p && picked.p === review.p) {
      canvas.setPointerCapture(e.pointerId);
      inkDown(e, picked);
    } else if (inside(x, y, cut.g)) pauseHere();
    else if (!review.p) {
      const spare = spareList().find((o) => inside(x, y, o.g));
      if (spare) {
        endBrowse(false, true);
        startBrowse(activeSide, 0, { k: spare.k });
      }
    }
    return;
  }
  if (atlasOpen && y < trayEdge()) {
    atlasOpen = false;
    group = -1;
    dirty = true;
    msg.style.opacity = 0;
    return;
  }
  const icon = !penArmed && !atlasOpen && !drag && iconAt(x, y);
  if (icon) {
    prepSound();
    canvas.setPointerCapture(e.pointerId);
    if (pullIcon(icon, pinIcon(icon), x, y, e)) return;
  }
  const picked = !icon && !penArmed && y < H && !atlasOpen && !drag && pickClay(x, y);
  if (picked) {
    if (!asked) enable();
    else if (enabled && ac?.state === 'suspended') ac.resume();
    canvas.setPointerCapture(e.pointerId);
    inkDown(e, picked);
    return;
  }

  if (fingers.size) return;
  if (drag) {
    if (drag.mode === 'move' && !drag.o.cut) {
      const b = sources.find((o) => o !== drag.o && inside(x, y, o.g));
      if (b) {
        const a = drag.o;
        drag = null;
        together(a, b);
      }
    }
    return;
  }
  if (y < H && !atlasOpen) listening = null;
  if (!asked) enable();
  else if (enabled && ac?.state === 'suspended') ac.resume();
  canvas.setPointerCapture(e.pointerId);
  const start = (mode, extra = {}) => {
    drag = { id: e.pointerId, stamp: e.timeStamp, x0: x, y0: y, x, y, moved: false, mode, ...extra };
    msg.style.opacity = 0;
    dirty = true;
  };
  if (y >= H) return;
  if (atlasOpen) {
    start('sheet', { scroll: scrollYpx, tile: atlasRects.find((r) => inside(x, y, r)) });
    return;
  }
  if (penArmed) {
    ink = [{ x, y, t: e.timeStamp }];
    start('ink', { over: true });
    return;
  }
  const p =
    !icon &&
    portals
      .filter((v) => !v.pin)
      .reverse()
      .find((p) => Math.hypot((p.x * W - x) / p.w, (p.y * H - y) / p.h) < 0.62);
  if (p) {
    let u = (x - p.x * W) / p.w,
      v = (y - p.y * H) / p.h;
    start('portal', {
      portal: p,
      ox: p.x,
      oy: p.y,
      wasPin: p.pin,
      began: performance.now(),
      u,
      v,
      orig: p.pts,
      rim: Math.hypot(u, v) > 0.34,
    });
    return;
  }
  let o =
    icon ||
    order
      .slice()
      .reverse()
      .find((a) => !a.g.dock && inside(x, y, a.g));
  if (!o) {
    const b = branchButtons.find((v) => !v.hidden && v.item && inside(x, y, v.bounds));
    if (b) {
      startBranch(b, x, y, e);
      return;
    }
    const label = parts.find((a) => inside(x, y, a.label));
    if (label) {
      start('label', { source: label });
      return;
    }
  }
  if (!o) {
    let band = bridgeHit(x, y);
    if (band) {
      start('bridge', band);
      return;
    }
    ink = [{ x, y, t: e.timeStamp }];
    start('ink');
    return;
  }
  blank = 0;
  msg.style.opacity = 0;
  canvas.setPointerCapture(e.pointerId);
  o.dest = null;
  let r = o.g.strip,
    st =
      !o.g.dock && inside(x, y, { x: r.x, w: r.w, y: r.y - Math.max(0, 34 - r.h) / 2, h: Math.max(r.h, 34) });
  let range = sourceBand(o),
    end =
      parts.includes(o) && st
        ? Math.abs(x - range.x) < 13
          ? 'start'
          : Math.abs(x - range.x - range.w) < 13
            ? 'end'
            : null
        : null;
  drag = {
    end,
    wasPin: o.pin,
    startIcon: pinIcon(o),
    grabX: o.g.x + o.g.w / 2,
    grabY: o.g.y + o.g.h / 2,
    len: o.len,
    id: e.pointerId,
    o,
    x0: x,
    y0: y,
    x,
    y,
    ox: o.x,
    oy: o.y,
    t: o.t,
    from: o.from,
    run: o.run,
    mode: st ? (o.cut ? 'cutstrip' : 'strip') : 'move',
    moved: false,
    turns: 0,
    since: performance.now(),
    stamp: e.timeStamp,
    last: x,
    dir: 0,
  };
  dirty = true;
};
canvas.onpointermove = (e) => {
  if (fingers.has(e.pointerId)) return inkMove(e);
  let d = drag;
  if (!d || d.id !== e.pointerId) return;
  let x = e.clientX,
    y = e.clientY,
    dx = x - d.x0,
    dy = y - d.y0,
    o = d.o;
  if (!d.moved && Math.hypot(dx, dy) < 5) return;
  d.pressure ??= [];
  if (d.pressure.length < 36) d.pressure.push(Math.min(1, Math.hypot(x - d.x, y - d.y) / 22));
  d.moved = true;
  d.x = x;
  d.y = y;
  dirty = true;
  if (d.mode === 'paper' && focusInk?.obj) {
    d.o = focusInk.obj;
    return;
  }
  if (d.mode === 'option') return;
  if (d.mode === 'history' || d.mode === 'paper' || d.mode === 'label') return;
  if (d.mode === 'bead') {
    if (dy < -16 && !atlasOpen) {
      fold();
      d.mode = 'opening';
    }
    return;
  }
  if (d.mode === 'opening') return;
  if (d.mode === 'sheet') {
    scrollYpx = clamp(d.scroll - dy, 0, scrollMax);
    return;
  }
  if (d.mode === 'ink') {
    for (const a of e.getCoalescedEvents?.() || []) ink.push({ x: a.clientX, y: a.clientY, t: a.timeStamp });
    ink.push({ x, y, t: e.timeStamp });
    if (ink.length > 900) ink = ink.filter((_, i) => !(i % 2));
    return;
  }
  if (d.mode === 'portal') {
    if (!d.rim) {
      d.portal.pin = edgeAt(x, y);
      if (d.portal.pin) {
        d.portal.x = d.ox;
        d.portal.y = d.oy;
        return;
      }
    }
    deform(d);
    return;
  }
  if (d.mode === 'bridge') {
    pullBridge(d);
    return;
  }
  if (d.mode === 'move') {
    moveCard(d);
    let diff = x - d.last;
    if (Math.abs(diff) > 32) {
      if (d.dir && d.dir !== Math.sign(diff)) d.turns++;
      d.dir = Math.sign(diff);
      d.last = x;
    }
    if (performance.now() - d.since > 790) {
      d.since = performance.now();
      d.turns = 0;
    }
    if (d.turns >= 3) {
      scatter(o);
      drag = null;
    }
  } else if (d.mode === 'cutstrip') follow(x, false);
  else {
    if (d.mode === 'strip') d.mode = Math.abs(dx) > Math.abs(dy) && Math.abs(dy) < 24 ? 'scrub' : 'pull';
    if (d.mode === 'scrub' && Math.abs(dy) > 32) {
      d.mode = 'pull';
      o.len = d.len;
      o.from = d.from;
    }
    if (d.mode === 'scrub') {
      showUntil = 0;
      o.changed = true;
      let r = o.g.strip,
        df = Math.round((dx / r.w) * 36);
      o.from = clamp(d.from + df, 0, 36 - o.len);
      if (d.end === 'start') {
        o.from = clamp(d.from + df, 0, d.from + d.len - 3);
        o.len = d.len + d.from - o.from;
      }
      if (d.end === 'end') {
        o.from = d.from;
        o.len = clamp(d.len + df, 3, 36 - o.from);
      }
      o.t = o.from + (d.end === 'end' ? o.len - 1 : 0);
      if (parts.includes(o)) {
        cut.t = (parts[0] === o ? 0 : parts[0].len) + o.t - o.from;
        cut.run = false;
      }
    }
  }
};
canvas.onpointerup = (e) => {
  if (fingers.has(e.pointerId)) return inkUp(e);
  let d = drag;
  if (!d || d.id !== e.pointerId) return;
  drag = null;
  let o = d.o,
    x = e.clientX,
    y = e.clientY;
  dirty = true;
  if (d.mode === 'paper') {
    if (d.moved && focusInk?.obj) {
      const k = which(x, y);
      if (k >= 0) pasteDrawing(focusInk, k);
    } else readyPen(!penArmed);
    return;
  }
  if (d.mode === 'option') {
    dropBranch(d, x, y);
    return;
  }
  if (d.mode === 'label') {
    if (!d.moved && d.source.s.page) window.open(d.source.s.page, '_blank', 'noopener');
    return;
  }
  if (d.mode === 'history') {
    goBack(e.timeStamp - d.began > 480);
    return;
  }
  if (d.mode === 'bead') {
    fold();
    return;
  }
  if (d.mode === 'opening') return;
  if (d.mode === 'sheet') {
    if (!d.moved) {
      chooseTile(d);
    } else if (!d.scroll && y - d.y0 > 65) fold();
    return;
  }
  if (d.mode === 'portal') {
    let p = d.portal;
    if (d.moved && discardAt(x, y)) {
      portals.splice(portals.indexOf(p), 1);
      persist();
      return;
    }
    if (d.startIcon && !d.moved) {
      p.pin = null;
      persist();
      return;
    }
    if (d.moved && p.pin) {
      persist();
      return;
    }
    if (!d.moved && e.timeStamp - d.stamp > 340) {
      scratch(0.1);
      return;
    } else if (!d.moved) {
      invalidate();
      let ab = recall(p.ref);
      p.pair = ab;
      for (let a of ab) {
        a.x = x;
        a.y = y;
      }
      updateScene(...ab);
      study(false);
      hint('Cut restored · drag a colored edge to trim');
    } else if (discardAt(x, y)) {
      portals.splice(portals.indexOf(p), 1);
      hint('Loop released');
    }
    persist();
    return;
  }
  if (d.mode === 'ink') {
    if (!d.moved) {
      if (!d.over && takeExample(x, y)) {
        blank = 0;
      } else if (blank && performance.now() - blank < 375) {
        for (const o of [...items, ...forms, ...portals]) o.pin = null;
        arrange(true);
        gatherClay();
        saveInk();
        persist();
        blank = 0;
        hint('Films gathered', 950);
      } else {
        blank = performance.now();
        if (!forms.length) msg.style.opacity = 0;
      }
    } else {
      if (gap(ink.at(-1), { x, y }) > 2) ink.push({ x, y, t: e.timeStamp });
      tableStroke(ink, d.over);
    }
    penArmed = false;
    ink = [];
    return;
  }
  if (d.mode === 'bridge') {
    if (stretch) {
      const { h, k } = stretch;
      const obj = stretch.obj || make(h.k, h.at ?? null);
      obj.touch = d.pressure;
      if (!obj.failed) insert(obj, k);
      else hint('Preview unavailable · stretch farther');
      stretch = null;
    } else if (!d.moved) {
      if (d.knot) study(true);
      else {
        let r = split(d.k);
        follow(r.x + d.u * r.w, true);
      }
    }
    return;
  }
  if (d.mode === 'move' && d.moved) {
    moveCard({ ...d, x, y });
    if (o.pin) return;
    const side = paperTarget(x, y);
    if (!o.cut && !parts.includes(o) && side >= 0) {
      splice(o, side, d);
      return;
    }
    let b = target(d);
    if (b) {
      o.touch = d.pressure;
      o.pcm = null;
      together(o, b);
      return;
    }
  }
  if (d.mode === 'cutstrip') {
    follow(x, true);
    return;
  }
  if (!d.moved) {
    showUntil = 0;
    if (d.startIcon) {
      if (d.wasPin) {
        o.pin = null;
        raise(o);
        return;
      }
      if (!returnToCut(o)) splice(o, activeSide);
      return;
    }
    if (d.mode === 'move' && touchPicture(o, x, y)) return;
    if (d.mode === 'strip') {
      if (returnToCut(o)) return;
      let r = o.g.strip;
      o.t = clamp(Math.floor(((x - r.x) / r.w) * 36), 0, 35);
      o.from = clamp(o.t - (o.len >> 1), 0, 36 - o.len);
      o.changed = true;
      o.run = false;
      hint(o.name + '  ·  Drag this strip into the cut.');
    } else if (!o.cut && !parts.includes(o) && !o.g.dock && e.timeStamp - d.stamp < 420) {
      startBrowse(activeSide, 0, { k: o.k }, true);
    } else {
      o.run = !o.run;
      if (o.cut) stopVoice();
      if (!o.g.dock) raise(o);
      if (!o.run)
        hint(
          o.cut
            ? 'Drag along the cut to trace a frame.'
            : o.name + '  ·  ' + seconds(o, o.t).toFixed(2) + ' s',
        );
    }
  } else if (d.mode === 'pull') {
    let k = which(x, y);
    if (k >= 0) splice(o, k);
    else {
      o.from = d.from;
      o.len = d.len;
      o.run = d.run;
      hint('Drop the strip on the left or right of the cut.');
    }
  } else if (d.mode === 'scrub') {
    o.run = false;
    hint('Tap the picture to play.');
  } else if (d.mode === 'move' && o.g.dock) hint('Tap to play or pause. Pull inward to reopen.');
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (fingers.has(e.pointerId)) return inkUp(e, true);
  if (drag?.id !== e.pointerId) return;
  let d = drag;
  if (d.portal) Object.assign(d.portal, { pin: d.wasPin, x: d.ox, y: d.oy });
  if (d.o && d.mode !== 'paper')
    Object.assign(d.o, { pin: d.wasPin, x: d.ox, y: d.oy, from: d.from, len: d.len, run: d.run, t: d.t });
  drag = null;
  ink = [];
  stretch = null;
  dirty = true;
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  if (atlasOpen) {
    e.preventDefault();
    scrollYpx = clamp(scrollYpx + e.deltaY, 0, scrollMax);
    dirty = true;
  }
};
window.onkeydown = (e) => {
  if (!ready) return;
  if (keyBrowse(e)) {
    e.preventDefault();
    return;
  }
  if ((e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.key === 'Enter')) || review) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !atlasOpen) {
    e.preventDefault();
    goBack(e.shiftKey);
    return;
  }
  if (e.key.toLowerCase() === 'd' && !atlasOpen && !drag) readyPen(!penArmed);
  if (penArmed && !atlasOpen && e.key === 'Escape') {
    readyPen(false);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    listening = null;
    cut.run = !cut.run;
    stopVoice();
    dirty = true;
  }
  if (e.key === 'Escape') {
    if (atlasOpen) fold();
    else {
      for (const o of [...items, ...forms, ...portals]) o.pin = null;
      arrange(true);
      gatherClay();
      saveInk();
      persist();
      rememberTable();
    }
  }
  if (e.key.toLowerCase() === 'm') toggleSound();
};
window.onresize = size;
async function init() {
  size();
  await catalogStart();
  const params = url.searchParams;
  const lookup = (key, def) => catalog.byId.get(params.get(key)) ?? catalog.byMatch[def];
  let a = lookup('id', 0),
    b = lookup('b', 1);
  if (a === b) b = catalog.byMatch[a === catalog.byMatch[0] ? 1 : 0];
  let ids = Array.from(
    new Set([a, b, ...[603, 516, 535, 672, 633, 673, 6, 9].map((j) => catalog.byMatch[j])]),
  ).slice(0, 8);
  sources = ids.map((k) => make(k));
  items = [...sources, cut];
  parts = sources.slice(0, 2);
  parts[0].len = 17;
  parts[1].from = 14;
  parts[1].len = 22;
  ready = true;
  size();
  restore();
  const resumed = !params.has('id') && !params.has('b') && !params.has('fresh') && resumeTable();
  study(false);
  requestAnimationFrame(tick);
  penArmed = params.has('draw') && !params.has('id') && !params.has('b');
  restoreInk();

  previousTable = tableState();
  baseline = revisionOf(previousTable);
  if (penArmed) readyPen(true);
  else msg.style.opacity = 0;
}
// Commit only once a gesture finishes. Dragging or auditioning cannot destroy an earlier cut.
canvas.addEventListener(
  'pointerdown',
  () => {
    if (ready && !review && !drag && !atlasOpen && items.length === 9 && !fingers.size) {
      previousTable = tableState();
      baseline = revisionOf(previousTable);
    }
  },
  true,
);
canvas.addEventListener('pointerup', () => {
  if (ready && !review && !drag && !atlasOpen && !fingers.size) rememberTable();
});
window.addEventListener('pagehide', () => {
  if (ready && !drag && !fingers.size) {
    storeTable(tableState());
    saveInk();
  }
});
init().catch((e) => {
  console.error(e);
  hint('Archive unavailable · tap to retry', 60000);
  canvas.onclick = () => location.reload();
});

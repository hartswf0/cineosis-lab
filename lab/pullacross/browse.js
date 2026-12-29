// A preview owns the pending choice. The edit is owned only by the table.
const FilmChoice = {
  open(target, sequence, index = 0) {
    return { target, sequence, index, step: 0, phase: 'original', value: null, offset: 0, playing: true };
  },
  request(s, delta) {
    s.index = (s.index + s.sequence.length + delta) % s.sequence.length;
    s.step++;
    s.value = null;
    s.phase = s.sequence[s.index].original ? 'original' : 'loading';
    return s.step;
  },
  arrive(s, step, obj) {
    if (s.phase !== 'loading' || step !== s.step) return false;
    s.value = obj && !obj.failed && obj.img ? obj : null;
    s.phase = s.value ? 'ready' : 'failed';
    return true;
  },
  close(s, commit) {
    if (commit && s.phase !== 'ready') return;
    const value = commit ? s.value : null;
    s.step++;
    s.value = null;
    s.phase = 'closed';
    return value;
  },
};
const el = (id) => document.getElementById(id);
const names = ['First', 'Second', 'Doodle'];
const symbols = {
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 5l11 7-11 7Z',
  back: 'M9 5L3 10l6 5M3 10h12a5 5 0 010 10h-5',
  redo: 'M15 5l6 5-6 5m6-5H9a5 5 0 000 10h5',
  archive: 'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z',
  draw: 'M2 17C18-3 21 17 12 16S15 6 22 6',
};
function glyph(icon) {
  return (
    '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="' +
    symbols[icon] +
    '" stroke="currentColor" stroke-width="' +
    (icon === 'pause' ? 4 : 2.5) +
    '" fill="' +
    (icon === 'play' ? 'currentColor' : 'none') +
    '" stroke-linejoin="round" stroke-linecap="round"/></svg>'
  );
}
let savedShelf = null,
  review = null,
  activeSide = 1,
  spareFocus = null,
  lastShown = '',
  shownPlay,
  railNodes = [];
const px = (n) => Math.round(n) + 'px';
function boxAt(node, x, y, w) {
  const key = [x, y, w].map(Math.round).join(',');
  if (node.dataset.loc === key) return;
  node.dataset.loc = key;
  node.style.left = px(x);
  node.style.top = px(y);
  if (w) node.style.width = px(w);
}
function write(node, s) {
  if (node.textContent !== s) node.textContent = s;
}
function prepSound() {
  if (!asked) enable();
  else if (enabled && ac?.state === 'suspended') ac.resume();
}
function spareList() {
  return sources
    .filter((o) => !parts.includes(o))
    .sort((a, b) => {
      const A = a.dest || a,
        B = b.dest || b;
      return port ? A.x - B.x : Math.abs(A.x - B.x) > W * 0.2 ? A.x - B.x : A.y - B.y;
    });
}
function reel(side, groupList) {
  const original = parts[side],
    fixed = parts[1 - side];
  const seen = new Set([original.k, fixed.k]);
  const result = [{ original: true, o: original, k: original.k }];
  function add(entry) {
    if (!seen.has(entry.k)) {
      seen.add(entry.k);
      result.push(entry);
    }
  }
  if (groupList) for (const k of groupList) add({ k, via: 'Archive' });
  else {
    const spares = spareList();
    for (const o of spares) add({ o, k: o.k, via: 'Table' });
    const localEnd = result.length;
    for (const h of hits) add({ ...h, via: h.at == null ? 'Related' : 'Motion' });
    // A fresh load may still be analysing the current pair.
    if (!hits.length && near)
      for (const k of near.slice(32 * original.k, 32 * original.k + 32)) add({ k, via: 'Related' });
    for (let i = 0; i < rows.length; i++) add({ k: catalog.byMatch[i], via: 'Archive' });
    // In either direction, start with the nearest films already on the table.
    result.push(...result.splice(1 + Math.ceil((localEnd - 1) / 2), Math.floor((localEnd - 1) / 2)));
  }
  return result;
}
function startBrowse(target, delta, pick = null, direct = false) {
  if (drag || fingers.size || penArmed || atlasOpen) return;
  prepSound();
  if (!review && target < 2 && !pick) {
    const drawing = linkedForm(parts[target]);
    if (drawing && canPull(drawing)) {
      focusInk = drawing;
      target = 2;
      direct = true;
    }
  }
  const inkTarget = target === 2;
  if (!review || review.target !== target) {
    if (review) endBrowse(false, true);
    const p = inkTarget ? focusInk : null;
    if (inkTarget && (!p?.hits?.length || p.loading || p.searching)) return;
    const sequence = p
      ? p.hits
          .map((h, i) => ({ ...h, i, original: i === p.index && !!p.obj, via: 'Motion' }))
          .filter((h) => h.original || allowedMatch(p, h))
      : direct && !pick
        ? turnReel(target)
        : reel(target, pick?.groupList);
    if (sequence.length < 2) {
      hint('No alternate clips available');
      return;
    }
    const first = p
      ? Math.max(
          0,
          sequence.findIndex((h) => h.original),
        )
      : 0;
    review = FilmChoice.open(target, sequence, first);
    review.p = p;
    review.original = p ? p.obj : parts[target];
    review.previousSound = listening;
    review.zero = first;
    if (!p) activeSide = target;
    listening = null;
    msg.style.opacity = 0;
  }
  const s = review;
  if (pick) {
    const i = s.sequence.findIndex((h) => h.k === pick.k);
    if (i < 0) {
      endBrowse(false);
      hint('That film is already in the cut.');
      return;
    }
    delta = i - s.index;
  }
  stepBrowse(delta, direct);
}
function stepBrowse(delta, direct = false) {
  const s = review;
  if (!s) return;
  stopVoice();
  s.direct = direct;
  const version = FilmChoice.request(s, delta);
  const h = s.sequence[s.index];
  s.playing = s.step > 1 ? s.playing : !reduce;
  s.offset = 0;
  dirty = true;
  if (h.original) {
    s.value = s.original;
    if (s.direct) endBrowse(false, true);
    s.offset = s.target === 1 ? parts[0].len : 0;
    return;
  }
  if (s.timer) clearTimeout(s.timer);
  const fetchShot = () => {
    if (review !== s || version !== s.step) return;
    const loaded = h.o || (s.p && adjacentMovie(s.p, h.i));
    const o = loaded && !loaded.failed ? loaded : make(h.k, h.at ?? null);
    const done = () => {
      if (review !== s || version !== s.step) return;
      FilmChoice.arrive(s, version, o);
      if (s.value) {
        s.value = { ...o, t: o.from, run: true, dest: null };
        // Start the comparison on the side that changed.
        s.offset = s.target === 1 ? parts[0].len : 0;
      }
      dirty = true;
    };
    if (o.loading) o.ready.then(done);
    else done();
  };
  // A continuous scrub should not queue a download for every passing frame.
  if (s.p || h.o || !delta) fetchShot();
  else s.timer = setTimeout(fetchShot, 90);
}
function endBrowse(use, silent = false) {
  const s = review;
  if (!s) return;
  const o = FilmChoice.close(s, use);
  if (o === undefined) return;
  clearTimeout(s.timer);
  review = null;
  dirty = true;
  stopVoice();
  listening = s.previousSound;
  if (!o) {
    if (!silent) write(el('announce'), 'Preview closed. Original kept.');
    return;
  }
  const p = s.p,
    h = s.sequence[s.index];
  previousTable = tableState();
  baseline = revisionOf(previousTable);
  if (p) {
    p.stamp = (p.stamp || 0) + 1;
    p.choice = (p.choice || 0) + 1;
    p.index = h.i;
    p.hit = p.want = p.saved = p.hits[h.i];
    p.range = null;
    p.obj = o;
    p.loading = p.error = false;
    p.origin = performance.now();
    p.pulse = s.direct ? 0 : 1;
    warmEdges(p);
    listening = focusInk = p;
    cutFromDrawing(p);
    saveInk();
  } else {
    const side = s.target;
    listening = null;
    showUntil = 0;
    const fromTable = sources.find((a) => !parts.includes(a) && a.k === o.k);
    if (fromTable) {
      fromTable.from = o.from;
      fromTable.len = o.len;
      fromTable.t = o.from;
      fromTable.changed = true;
      splice(fromTable, side);
    } else {
      // Leave the other film, cut, trims and parked source positions untouched.
      const old = parts[side];
      invalidate();
      const pos = old.dest || old;
      o.pin = old.pin;
      place(o, pos.x, pos.y, false);
      geom(o);
      o.changed = true;
      parts[side] = o;
      sources = sources.map((a) => (a === old ? o : a));
      items = items.map((a) => (a === old ? o : a));
      order = order.map((a) => (a === old ? o : a));
      cut.t = side ? parts[0].len : 0;
      cut.run = true;
      study(false);
    }
  }
  if (!p && s.direct)
    reels[s.target] = {
      fixed: parts[1 - s.target],
      current: parts[s.target],
      sequence: s.sequence,
      i: s.index,
    };
  rememberTable();
  write(el('announce'), names[s.target] + ' now uses ' + o.name + '. Undo available.');
}
function reviewPair(s) {
  const duo = parts.slice();
  if (s?.value && s.target < 2) duo[s.target] = s.value;
  return duo;
}
function advanceReview(dt) {
  const s = review;
  if (!s) return;
  if (s.playing && s.value) {
    const len = s.p ? s.value.len : reviewPair(s).reduce((n, o) => n + o.len, 0);
    const prev = s.offset;
    s.offset =
      (voice && sig.startsWith('trial') ? clockFrame + (ac.currentTime - clock) * 12 : prev + dt * 12) % len;
    if ((s.offset | 0) !== (prev | 0)) dirty = true;
  }
}
function displayFilm(o) {
  if (!review?.value || review.p || parts[review.target] !== o) return o;
  const v = review.value;
  return {
    ...v,
    g: o.g,
    t: v.from + ((((review.offset - (review.target ? parts[0].len : 0)) % v.len) + v.len) % v.len),
    run: review.playing,
  };
}
function pauseHere() {
  if (review) {
    review.playing = !review.playing;
    stopVoice();
  } else {
    listening = null;
    cut.run = !cut.run;
    stopVoice();
  }
  dirty = true;
}
function keyBrowse(e) {
  if (e.altKey || e.metaKey || e.ctrlKey) return false;
  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (dir && !atlasOpen && !penArmed) {
    const target = Number(
      e.target.closest?.('.navigator')?.dataset.index ?? review?.target ?? (listening ? 2 : activeSide),
    );
    startBrowse(target, dir, null, true);
    return true;
  }
  if (!review) return false;
  if (e.key === 'Escape') endBrowse(false);
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') endBrowse(true);
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') pauseHere();
  else if (e.key.toLowerCase() === 'm') toggleSound();
  else return false;
  return true;
}
function makeRail(i) {
  const rail = document.createElement('div');
  rail.className = 'navigator';
  rail.dataset.index = i;
  rail.setAttribute('role', 'group');
  rail.innerHTML =
    '<button class="step">' +
    glyph('prev') +
    '</button><button class="who"><small></small><span></span></button><button class="step">' +
    glyph('next') +
    '</button>';
  const [prev, title, next] = rail.children;
  const start = (dir) => startBrowse(i, dir, null, true);
  prev.setAttribute('aria-label', 'Previous clip for ' + names[i].toLowerCase());
  next.setAttribute('aria-label', 'Next clip for ' + names[i].toLowerCase());
  prev.onclick = () => start(-1);
  next.onclick = () => start(1);
  let touch = null,
    skip = false;
  if (i === 2) bindGrip(rail);
  rail.onpointerdown = (e) => {
    if (i === 2 && !review) return;
    e.target.closest('button')?.setPointerCapture(e.pointerId);
    touch = { x: e.clientX, y: e.clientY };
    skip = false;
  };
  rail.onpointerup = (e) => {
    if (i === 2 && !review) return;
    if (touch && Math.abs(touch.x - e.clientX) > 28 && Math.abs(touch.y - e.clientY) < 32) {
      skip = true;
      start(Math.sign(touch.x - e.clientX));
      touch = null;
    }
  };
  rail.addEventListener(
    'click',
    (e) => {
      if (skip && e.detail) {
        e.stopImmediatePropagation();
        skip = false;
      }
    },
    true,
  );
  title.onclick = () => {
    if (review) {
      if (review.target !== i) start(1);
      else if (review.index === review.zero)
        stepBrowse((review.compared ?? (review.zero + 1) % review.sequence.length) - review.index);
      else {
        review.compared = review.index;
        stepBrowse(review.zero - review.index);
      }
    } else if (i === 2) start(1);
    else if (parts[i].s.page) window.open(parts[i].s.page, '_blank', 'noopener');
  };
  el('filmRails').appendChild(rail);
  return rail;
}
function bindReader() {
  railNodes = names.map((_, i) => makeRail(i));
  el('back').innerHTML = glyph('back');
  el('back').onclick = () => goBack();
  el('redo').innerHTML = glyph('redo');
  el('redo').onclick = () => goBack(true);
  el('draw').innerHTML = glyph('draw');
  el('library').innerHTML = glyph('archive');
  function openShelf() {
    prepSound();
    slot = activeSide;
    fold();
    if (savedShelf) {
      group = savedShelf.group;
      scrollYpx = savedShelf.y;
      savedShelf = null;
    }
  }
  el('library').onclick = openShelf;
  el('shelfExit').onclick = () => fold();
  el('cancel').onclick = () => endBrowse(false);
  el('apply').onclick = () => (review?.phase === 'failed' ? stepBrowse(0) : endBrowse(true));
  el('playCut').onclick = () => {
    prepSound();
    pauseHere();
  };
  for (const [i, b] of Array.from(el('pickSide').querySelectorAll('button')).entries())
    b.onclick = () => {
      slot = activeSide = i;
      dirty = true;
    };
  // Keep drag-from-the-dock and upward pull gestures in addition to direct taps.
  for (const id of ['library', 'draw', 'back']) {
    const b = el(id);
    let start = null,
      handled = false;
    b.onpointerdown = (e) => {
      handled = false;
      start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove = (e) => {
      if (!start) return;
      if (id === 'library' && e.clientY < start.y - 16 && !handled) {
        openShelf();
        handled = true;
      }
      if (id === 'draw' && focusInk?.obj && e.clientY < start.y - 15) {
        handled = true;
        drag = { mode: 'paper', o: focusInk.obj, x: e.clientX, y: e.clientY };
        dirty = true;
      }
    };
    b.onpointerup = (e) => {
      if (id === 'back' && start && e.timeStamp - start.t > 510 && futureStack.length) {
        goBack(true);
        handled = true;
      }
      if (id === 'draw' && drag?.mode === 'paper') {
        drag = null;
        dirty = true;
        const k = paperTarget(e.clientX, e.clientY);
        if (k >= 0) {
          pasteDrawing(focusInk, k);
          rememberTable();
        }
      }
      start = null;
    };
    b.onpointercancel = () => {
      start = null;
      if (drag?.mode === 'paper') drag = null;
      dirty = true;
    };
    b.addEventListener(
      'click',
      (e) => {
        if (e.detail && handled) {
          handled = false;
          e.stopImmediatePropagation();
        }
      },
      true,
    );
  }
  el('draw').onclick = () => {
    prepSound();
    readyPen(!penArmed);
  };
}
function setHidden(node, hidden) {
  if (node.hidden !== !!hidden) node.hidden = !!hidden;
}
function placeRail(i) {
  const b = railNodes[i],
    p = i === 2 ? focusInk : null,
    ob = i === 2 ? p?.obj : parts[i],
    r = p?.geom || ob?.g;
  const s = review?.target === i ? review : null;
  const width = p
    ? s && !s.direct
      ? Math.min(W - 14, Math.max(220, r?.w || 0), 300)
      : Math.min(W - 12, Math.max(155, r?.w || 0), 230)
    : Math.max(134, r?.w || 0);
  let left = p ? r?.cx - width / 2 : (r?.x || 0) + ((r?.w || 0) - width) / 2;
  let top = (r?.y || 0) - 45;
  if (p && r) {
    top = r.y + r.h + 6;
    if (top > H - 45) {
      const above = r.y - 49;
      // A short display may have no spare row between the cut and the drawing.
      const cutBox = cut.g;
      const overlaps =
        left < cutBox.x + cutBox.w &&
        left + width > cutBox.x &&
        above < cutBox.y + cutBox.h + 18 &&
        above + 44 > cutBox.y;
      top = overlaps ? H - 45 : above;
    }
    if (top < 0) top = H - 45;
  } else if (top < 0 && r) top = r.y;
  if (
    !r ||
    (!s &&
      (atlasOpen ||
        penArmed ||
        shaping() ||
        drag ||
        review ||
        r.dock ||
        r.scale < 0.7 ||
        (i === 2 && (!p?.hits?.length || p.open || p.loading || p.searching))))
  ) {
    setHidden(b, true);
    return;
  }
  const middle = W * (port ? 0.5 : 0.345);
  if (!p && r.w < 134 && Math.abs(r.x + r.w / 2 - middle) < 74) {
    left = r.x + r.w / 2 < middle ? Math.min(middle - width - 3, left) : Math.max(middle + 3, left);
  }
  left = clamp(left, 2, W - width - 2);
  top = clamp(top, 0, H - 44);
  setHidden(b, false);
  boxAt(b, left, top, width);
  const h = s?.sequence[s.index];
  const label = s
    ? h.original
      ? 'Original'
      : p
        ? h.i + 1 + ' / ' + p.hits.length
        : h.via === 'Table'
          ? 'Preview'
          : h.via
    : p
      ? p.index + 1 + ' / ' + p.hits.length
      : names[i] + (ob?.s?.page ? ' ↗︎' : '');
  const title = (s && !h.original ? clean(shot(h.k).title) : ob?.name) || 'Unavailable';
  const tint = p ? p.color : i ? '#73caff' : '#ffcb32';
  if (b.dataset.color !== tint) {
    b.dataset.color = tint;
    b.style.setProperty('--tint', tint);
  }
  const key = label + '|' + title + '|' + !!s + String(!!s?.direct);
  if (b.dataset.text === key) return;
  b.dataset.text = key;
  b.classList.toggle('selected', !!s || !p);
  b.classList.toggle('draft', !!p);
  b.classList.toggle('compact', !!p && (!s || s.direct));
  const who = b.children[1];
  write(who.firstElementChild, label);
  write(who.lastElementChild, title);
  b.setAttribute('aria-label', names[i] + ' film, ' + title);
  who.setAttribute(
    'aria-label',
    s
      ? h.original
        ? 'Return to preview'
        : 'Compare original ' + s.original?.name
      : p
        ? 'Drag to move this doodle or tap to preview its next match'
        : 'Source details for ' + title,
  );
  who.title = title;
}
function updateReader() {
  if (!ready) return;
  const s = review?.direct && review.phase !== 'failed' ? null : review,
    p = s?.p?.geom || cut.g.pic;
  setHidden(el('controls'), false);
  for (let i = 0; i < 3; i++) placeRail(i);
  const y = H + Math.max(0, bar - 48) / 2;
  for (const id of ['normal', 'decision', 'shelfExit']) {
    const n = el(id);
    if (n.style.top !== px(y)) n.style.top = px(y);
  }
  const play = el('playCut');
  const showPause = s ? s.playing : cut.run;
  if (showPause !== shownPlay) {
    play.innerHTML = glyph(showPause ? 'pause' : 'play');
    shownPlay = showPause;
  }
  play.setAttribute('aria-label', (showPause ? 'Pause' : 'Play') + (s ? ' preview' : ' cut'));
  setHidden(play, atlasOpen || drag || penArmed || (!s?.p && cut.g.dock) || shaping() || (s && !s.value));
  if (!play.hidden) {
    let y = p.y + p.h - 48;
    if (s?.p && railNodes[2].offsetTop > p.cy) y = Math.min(y, railNodes[2].offsetTop - 46);
    boxAt(play, clamp(p.x + p.w - 47, 1, W - 45), clamp(y, 1, H - 45), 44);
  }
  setHidden(el('normal'), s || atlasOpen);
  setHidden(el('decision'), !s);
  setHidden(el('shelfExit'), !atlasOpen);
  setHidden(el('pickSide'), !atlasOpen);
  if (atlasOpen) {
    write(el('shelfExit'), group < 0 ? '×   Close films' : '‹   All groups');
    el('pickSide').style.top = px(trayEdge() - 48);
    for (const [i, b] of Array.from(el('pickSide').querySelectorAll('button')).entries())
      b.setAttribute('aria-pressed', i === slot);
  }
  setHidden(el('back'), !historyStack.length);
  setHidden(el('redo'), !futureStack.length);
  const removing = movingClay();
  if (removing) {
    if (!el('draw').classList.contains('discard')) {
      el('draw').classList.add('discard');
      el('draw').setAttribute('aria-label', 'Drop to remove');
      el('draw').innerHTML =
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>';
      el('draw').removeAttribute('aria-pressed');
    }
  } else if (el('draw').getAttribute('aria-pressed') !== String(penArmed)) {
    el('draw').classList.remove('discard');
    el('draw').setAttribute('aria-label', penArmed ? 'Cancel drawing' : 'Draw over a film');
    el('draw').setAttribute('aria-pressed', penArmed);
    el('draw').innerHTML = penArmed ? '× Cancel' : glyph('draw');
  }
  if (!s) {
    lastShown = '';
    return;
  }
  const key = [s.target, s.phase, s.index, s.sequence.length, s.original?.name].join('/');
  if (lastShown === key) return;
  lastShown = key;
  const label = names[s.target];
  const status =
    s.phase === 'ready'
      ? s.value.name
      : s.phase === 'loading'
        ? 'Loading clip…'
        : s.phase === 'failed'
          ? 'Clip unavailable'
          : 'Original · ' + label.toLowerCase();
  write(el('decision').querySelector('b'), status);
  write(
    el('decision').querySelector('span'),
    s.phase === 'original'
      ? s.original?.name || 'Original'
      : label + ' · was ' + (s.original?.name || 'unavailable'),
  );
  write(el('cancel'), s.phase === 'loading' ? 'Stop' : 'Cancel');
  setHidden(el('apply'), s.phase !== 'ready' && s.phase !== 'failed');
  write(el('apply'), s.phase === 'failed' ? 'Retry' : 'Use');
}
bindReader();

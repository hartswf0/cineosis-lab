"use strict";
/* Four games on one thread. */
const GAMES = {
  run: { icon: '<path d="M17 4c9 0 13 6 12 12-1 7-6 10-13 10S4 21 5 14C6 8 10 4 17 4z"/><path d="M17 8c2 0 2 4 0 4s-2-4 0-4zM11 16c2 0 2 4 0 4s-2-4 0-4zM23 16c2 0 2 4 0 4s-2-4 0-4z"/><path d="M18 26c5 2 9 1 13-1"/>', name: 'Eight reels', rounds: 9999, say: 'Draw a line.', hint: `Find it in another film. 600 points in three pulls, or you are out.` },
  thread: { icon: '<path d="M9 4c5-1 11-1 16 0M9 26c5 1 11 1 16 0M12 5c1 7 1 14 0 21M22 5c-1 7-1 14 0 21"/><path d="M12 10l10-2M12 14l10-2M12 18l10-2M12 22l10-2c4-1 6 2 9 0"/>', name: 'Thread', rounds: 10, say: 'Draw a line.', hint: 'See where else it is real, then pick where to go. Ten pulls.' },
  quilt: { icon: '<path d="M5 4c8-1 16-1 24 0 1 7 1 15 0 22-8 1-16 1-24 0-1-7-1-15 0-22zM17 4c-1 7 1 15 0 22M5 15c8 1 16-1 24 0"/><path d="M8 8l5 4M21 22l5-4M25 7l-4 5" stroke-dasharray="2 3"/>', name: 'Quilt', rounds: 99, say: 'Fill nine patches.', hint: 'Each patch wants something different. Fewest pulls wins.' },
  snaps: { icon: '<path d="M3 17c4-8 7-7 11-2M31 13c-4 8-7 7-11 2"/><path d="M15 9l-1-4M19 9l2-4M16 22l-2 4M20 21l2 3"/>', name: 'Till it snaps', rounds: 999, say: 'How far can it go?', hint: 'It asks for more and more. Three snaps and it is over.' },
  wander: { icon: '<path d="M4 25c4-3 1-9 7-10s3 7 9 6 3-9 8-14"/><path d="M23 6l6-1 0 6"/><path d="M4 9l4 4M8 9l-4 4"/>', name: 'Wander', rounds: 1e9, say: 'Just wander.', hint: 'No score, no end. Go wherever it looks good.' } };
/* how each one is played: the needle in your hand, then what to pick, then what you are after. It sits in the page, and you can draw while it is open */
const PICK_ = '<rect x="4" y="5" width="9" height="8" rx="2"/><rect x="15" y="5" width="9" height="8" rx="2"/><path d="M9 25l0-8 11 5-5 1z"/>', HOW = {
  run: ['Pick a match. It scores, and it is your next picture.', 'Three pulls to fill each reel. Fall short and it is over. After each one, something goes in your pocket.', '<path d="M4 20c6-4 13 3 19-2M23 18V6c-3-2-5 2-9 0 1 2 1 4 0 6 4 2 6-2 9 0"/>'],
  thread: ['Pick the match you like. It scores, and it is your next picture.', 'Ten pulls. Every match in a row is worth more, and so is changing needle.', '<path d="M3 14c4-9 7 9 11 0s7 9 11 0"/>'],
  quilt: ['Pick a match with a badge. It fills a patch.', 'Fill all nine in as few pulls as you can. Tap any patch below to do it next.', '<rect x="5" y="5" width="18" height="18" rx="3"/><path d="M11 5v18M17 5v18M5 11h18M5 17h18"/>'],
  snaps: ['Pick a match. It has to be at least as real as it says below.', 'It asks for more after every three. No repeats. Three snaps and it is over.', '<path d="M3 17c3-8 5-6 8-3M16 14c3 1 5-1 9-5M13 7l1-4M9 8L7 5"/>'],
  wander: ['Pick wherever you want to go. Nothing is scored.', 'Tap a small picture below to go back to it.', '<circle cx="14" cy="14" r="10"/><path d="M18.500 9.500l-3 6-6 3 3-6z"/>'],
  pass: ['Pick what the next person gets, then hand them the phone.', 'One thread for all of you. Do not be the one who snaps it.', '<circle cx="8" cy="9" r="4"/><circle cx="20" cy="9" r="4"/><path d="M5 20h17M18 16l4 4-4 4"/>'] };
const TWIST_ = '<path d="M4 9c7 0 13 10 20 10M4 19c7 0 13-10 20-10"/>';
let how = false;
function howDraw() { const can = !!G && phase === 'home' && !G.live && !G.dare && G.mode !== 'room', on = can && how, b = $('#howto'), o = $('#how'); if (!can) how = false; b.hidden = !can; b.textContent = on ? 'Got it' : 'How to play'; b.setAttribute('aria-expanded', on); document.body.classList.toggle('how', on); o.hidden = !on; if (!on) return; const g = HOW[G.mode === 'pass' ? 'pass' : G.game], K = KINDS[needle], key = g[1] + needle; if (o.dataset.k === key) return; o.dataset.k = key; o.style.setProperty('--c', me().col); o.innerHTML = [[K.icon, K.how], [PICK_, g[0]], [g[2], g[1]], [TWIST_, 'Twist joins needles into one pull. Small signs on pictures are tricks. Both multiply.']].map(([i, t]) => `<li><svg viewBox="0 0 28 28" aria-hidden="true">${i}</svg><span>${t}</span></li>`).join(''); }
const need = () => runRule() === 'strict' ? .6 : G.game === 'snaps' ? Math.min(.9, .5 + .04 * Math.floor(me().links.filter(q => q.held).length / 3)) : HOLDS;
/* the patches of a quilt. A link fills every patch it happens to fit */
const face_ = R => [R[0][2], R[1][2], R[2][2]], sharp = p => { const q = resample(p, 17); let m = 0; for (let i = 2; i < 15; i++) { const a = Math.abs(Math.atan2(q[i + 2][1] - q[i][1], q[i + 2][0] - q[i][0]) - Math.atan2(q[i][1] - q[i - 2][1], q[i][0] - q[i - 2][0])); m = Math.max(m, Math.min(a, 2 * Math.PI - a)); } return m; };
const signed = p => { const q = resample(p, 20); let t = 0; for (let i = 2; i < 20; i++) { let a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]) - Math.atan2(q[i - 1][1] - q[i - 2][1], q[i - 1][0] - q[i - 2][0]); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; t += a; } return t; }, ends = p => Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) / boxOf(p);
const goes = (l, f) => { const [x, y] = l.ask.go, z = Math.hypot(x, y) || 1; return l.kind === 'move' && f(x / z, y / z); };
const PATCHES = [
  ['line', 'Something round.', 'Draw all the way round.', '<circle cx="14" cy="14" r="8"/>', l => ends(l.ask.p) < .35 && Math.abs(signed(l.ask.p)) > 4],
  ['line', 'A straight edge.', 'One long straight line.', '<path d="M5 21L23 7"/>', l => turns(l.ask.p) < .5],
  ['line', 'An S.', 'One bend, then the other way.', '<path d="M19 5c-14 1-13 8-5 9s9 9-6 9"/>', l => turns(l.ask.p) > 1.6 && Math.abs(signed(l.ask.p)) < 1.4],
  ['line', 'A sharp corner.', 'Turn hard, once or more.', '<path d="M5 22L14 6l9 16"/>', l => sharp(l.ask.p) > 1.35],
  ['line', 'An arch.', 'Up and over.', '<path d="M5 22V15a9 9 0 0 1 18 0v7"/>', l => { const s = Math.abs(signed(l.ask.p)); return s > 1.7 && s < 4 && ends(l.ask.p) > .4; }],
  ['move', 'Something rising.', 'Draw upward.', '<path d="M14 23V6M7 12l7-7 7 7"/>', l => goes(l, (x, y) => y < -.75), [0, -1]],
  ['move', 'Something falling.', 'Draw downward.', '<path d="M14 5v17M7 16l7 7 7-7"/>', l => goes(l, (x, y) => y > .75), [0, 1]],
  ['move', 'Something going right.', 'Draw to the right.', '<path d="M5 14h17M16 7l7 7-7 7"/>', l => goes(l, x => x > .75), [1, 0]],
  ['move', 'Something going left.', 'Draw to the left.', '<path d="M23 14H6M12 7l-7 7 7 7"/>', l => goes(l, x => x < -.75), [-1, 0]],
  ['look', 'Someone looking up.', 'Tip the head back.', '<circle cx="14" cy="17" r="7"/><path d="M14 13V4M10 7l4-4 4 4"/>', l => face_(l.ask.R)[1] > .28 && !MOODS[l.ask.mood].score],
  ['look', 'Someone looking down.', 'Tip the head forward.', '<circle cx="14" cy="11" r="7"/><path d="M14 15v9M10 21l4 4 4-4"/>', l => face_(l.ask.R)[1] < -.28 && !MOODS[l.ask.mood].score],
  ['look', 'A side view.', 'Turn the head away.', '<path d="M10 23v-3.500c-3-1.500-4.500-4-4.500-7A7.500 7.500 0 0 1 20 10l3 5h-2.500v3.500H17V23"/>', l => Math.abs(face_(l.ask.R)[0]) > .62 && !MOODS[l.ask.mood].score],
  ['look', 'A smile.', 'Pick a smiling head.', '<circle cx="14" cy="14" r="9"/><path d="M9.500 16c2 4 7 4 9 0M11 11v.2M17 11v.2"/>', l => l.ask.mood === 2 || l.ask.mood === 3],
  ['', 'A thing with a front.', 'Any needle. A car, a horse, a plane.', '<path d="M4 19v-5l3-1 3-5h8l3 5 3 1v5z"/>', l => !!(cast(l.n, l.j) & FRONT)],
  ['two', 'Two, close together.', 'Push the heads together.', '<circle cx="10" cy="14" r="5.500"/><circle cx="18" cy="14" r="5.500"/>', l => Math.hypot(l.ask.two.x, l.ask.two.y) < .72],
  ['two', 'Two, far apart.', 'Pull the heads apart.', '<circle cx="6.500" cy="14" r="4"/><circle cx="21.500" cy="14" r="4"/>', l => Math.hypot(l.ask.two.x, l.ask.two.y) > 1.15],
  ['whole', 'A picture built like yours.', 'Tap the whole picture.', '<rect x="5" y="7" width="18" height="14" rx="2"/><path d="M5 17l5-4 4 4 4-3 5 4"/>', l => true],
  ['', 'A film from before 1940.', 'Any needle. Pick an old one.', '<path d="M6 6h16v16H6zM6 11h16M10 6v5M18 6v5M10 22v-4M18 22v-4M6 18h16"/>', l => films[l.n].year && films[l.n].year < 1940],
  ['', 'A film from after 1990.', 'Any needle. Pick a new one.', '<path d="M5 8h18v12H5zM10 24h8M11 4l3 4 3-4"/>', l => films[l.n].year > 1990],
  ['', 'All of it real.', 'Any needle. 100%.', '<path d="M5 15l6 6L23 7"/>', l => l.real >= .995],
  ['', 'A match cut.', 'Same place, same size.', '<rect x="4" y="5" width="13" height="11" rx="2"/><rect x="11" y="12" width="13" height="11" rx="2"/>', l => l.cut >= 1.3],
  ['', 'One of yours.', 'Any needle. Find your own picture.', '<path d="M14 23C4 16 5 7 10 7c2 0 3 1 4 3 1-2 2-3 4-3 5 0 6 9-4 16z"/>', l => !!films[l.n].own]];
function newQuilt() { const by = k => shuffle(PATCHES.map((p, i) => i).filter(i => PATCHES[i][0] === k)), any = by('').filter(i => i !== PATCHES.length - 1); const L = [...by('line').slice(0, 2), ...by('move').slice(0, 2), ...by('look').slice(0, 2), by('two')[0], by('whole')[0], Own.list.length ? PATCHES.length - 1 : any[0]]; return shuffle(L).map(i => ({ i, got: null })); }
const patch = () => G.quilt?.[G.at];
/* which empty patches this picture would fill */
const fits = r => { const L = r.strands ? r.strands.map((s, i) => ({ ...r, ...r.parts[i], real: r.parts[i].real, kind: s.kind, ask: s.x.ask })) : [r]; return (G.quilt || []).filter(q => { const P = PATCHES[q.i]; return !q.got && L.some(l => { if (P[0] && P[0] !== l.kind) return false; try { return P[4]({ ...l, ask: l.ask || {} }); } catch { return false; } }); }); };
/* after a link: every patch it fits is sewn in */
function sewIn(link, r) { if (!G.quilt || !link.held) return 0; const L = fits(r), k = L.length; L.forEach(q => { q.got = link; q.fresh = true; }); if (k && patch()?.got) G.at = G.quilt.findIndex(q => !q.got); return k; }
/* a patch that can be done from this picture, if the one in hand cannot */
function aim() { const ok = q => !q.got && canPatch(PATCHES[q.i]); if (!ok(patch())) { const i = G.quilt.findIndex(ok); if (i >= 0) G.at = i; } }
const sewn = () => G.quilt.filter(q => q.got).length;
function patches() { const r = $('#rail'); r.className = 'quilt'; r.style.setProperty('--c', me().col); r.replaceChildren(...G.quilt.map((q, i) => { const P = PATCHES[q.i], b = make('button', (q.got ? 'got' : '') + (i === G.at ? ' now' : '')); b.setAttribute('aria-label', P[1] + (q.got ? ' Done.' : '')); if (q.got) { const k = make('canvas', '', b); k.width = k.height = 96; small(k, q.got); if (!q.fresh) k.style.animation = 'none'; q.fresh = false; } else b.innerHTML = `<svg viewBox="0 0 28 28" aria-hidden="true">${P[3]}</svg>`; b.onclick = () => { if (phase !== 'draw' && phase !== 'home' || q.got) return; G.at = i; pluck(note(3 + i), .05, .12); patches(); if (P[0] && !canPatch(P)) { if (phase === 'home') homeActs(); return tell(...wordsNow()); } take(P[0] || needle); }; return b; })); }

/* the choice of game, under the first picture */
function homeActs() { act(...Object.entries(GAMES).map(([k, g]) => { const b = make('button', 'game'); b.innerHTML = `<svg viewBox="0 0 34 30" aria-hidden="true">${g.icon}</svg><span>${g.name}</span>`; b.setAttribute('aria-pressed', G.game === k); b.onclick = () => { wake(); setGame(k); }; return b; })); mine(); sit(); }
/* with friends: one phone, or many */
function friends() { if (twist) twistOff(); stopHint(); unloop(A); G.game = 'thread'; G.run = null; G.quilt = null; pad?.remove(); pad = null; $('#pull').replaceChildren(); A.g.replaceChildren(); phase = 'lobby'; tools(); rail(); chips(); mine(); backTo('Back'); tell('With friends.', 'Hand one phone round, or each use your own.'); act(['One phone', async () => { phase = 'home'; needle = 'line'; G.rounds = GAMES.thread.rounds; pass(); await ready(); tell('Yellow, your turn.', `${G.players.length} of you, one phone. Pull, then pass it on.`); }, 1], ['Our own phones', () => Room.open(), 1]); phase = 'home'; sit(); phase = 'lobby'; }
function setGame(k) { if (twist) twistOff(); if (!store('how.' + k)) { store('how.' + k, 1); how = true; } G.game = k; G.mode = 'solo'; store('game2', k); G.run = k === 'run' ? newRun() : null; G.rounds = GAMES[k].rounds; G.quilt = k === 'quilt' ? newQuilt() : null; total(0, true); G.at = 0; G.lives = 3; pluck(note(Object.keys(GAMES).indexOf(k) + 5), .05, .15); rail(); homeActs(); chips(); if (k === 'quilt') { aim(); take(PATCHES[patch().i][0] && canPatch(PATCHES[patch().i]) ? PATCHES[patch().i][0] : needle); } tell(GAMES[k].say, GAMES[k].hint); howDraw(); sit(); }
/* is this game over? */
const over = () => G.game === 'quilt' ? sewn() === 9 : G.game === 'snaps' ? G.lives <= 0 : G.game === 'wander' || G.run ? false : G.players.every(p => p.pulls >= G.rounds);

import re
p='site/app.js';s=open(p).read()
def R(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:100]);s=s.replace(a,b)
def F(start,end,new):
    global s
    i=s.index(start);j=s.index(end,i+5);s=s[:i]+new+s[j:]
R("fetch('films.json')","fetch('films.json?3')");R("cut: f[4], stills: f[5].map(q => ({ t: q[0], w: q[1] })) }))","cut: f[4], stills: f[5].map(q => ({ t: q[0], w: q[1] })), fid: f[6] }))")
R("new Worker('worker.js')","new Worker('worker.js?3')");R("load: `edges${i}.bin`","load: `edges${i}.bin?3`, tones: `tones${i}.bin?3`")
R("const nameOf = f => f.title +","const nameOf = f => f.own ? f.photo ? 'your photo' : 'your film' : f.title +")
R("async function picture(n, j, where) {","async function picture(n, j, where, t) {");R("t: f.stills[j].t, ar","t: t ?? f.stills[j].t, ar")
R("c.v.src = r.film;","if (r.film) c.v.src = r.film;")
R("c.a.textContent = f.title + (f.year ? ', ' + f.year : '');","c.a.textContent = nameOf(f);")
R("k.width = v.videoWidth; k.height = v.videoHeight; const x = k.getContext('2d'); x.drawImage(v, 0, 0);","const z = Math.min(1, 1280 / v.videoWidth); k.width = v.videoWidth * z; k.height = v.videoHeight * z; const x = k.getContext('2d'); x.drawImage(v, 0, 0, k.width, k.height);")
R("async function sharpen(c) { const v = c.v;","async function sharpen(c) { if (c.f.photo) return; const v = c.v;")
R("if (!c.gone && !c.busy) shot(c); }","if (!c.gone && !c.busy && !c.lp) shot(c); }")
R("async function play(c, lead = 1.7) { if (calm || c.gone) return;","async function play(c, lead = 1.7) { if (calm || c.gone || c.f.photo) return;")
# layout by what the words really take
R("const top = 56, low = 118 + (G?.players.length > 1 ? 42 : 0), n = !!B, words = phase === 'home' ? 172 : n ? 96 : 104, room = H - top - low - words + (phase === 'home' ? 74 : 0), o = {};","const at_ = phase === 'home' || phase === 'draw', top = 56, low = at_ ? 62 + (G?.players.length > 1 || G?.dare ? 42 : 0) : 118 + (G?.players.length > 1 ? 42 : 0), n = !!B, words = at_ ? foot.offsetHeight + 18 : 96, room = H - top - low - words, o = {};")
R("Math.min(W - 20, 900), Math.max(140, room)); const y = top + Math.max(0, (H - top - low - h - (phase === 'home' ? 190 : 80)) * (wide() ? .3 : .42));","Math.min(W - 20, 900), Math.max(130, room)); const y = top + Math.max(0, (H - top - low - h - words) * (wide() ? .3 : .42));")
R("addEventListener('resize', () => { W = innerWidth; H = innerHeight; paper(); sit(); });","addEventListener('resize', () => { W = innerWidth; H = innerHeight; paper(); sit(); padDraw(); });")
# rail
R("function rail() { const r = $('#rail'); if (!G?.live || phase === 'end' || phase === 'table') return r.replaceChildren();","function rail() { const r = $('#rail'); r.className = ''; if (G?.quilt && phase !== 'end' && G.game === 'quilt') return patches(); if (!G?.live || phase === 'end' || phase === 'table') return r.replaceChildren();")
R("most = G.mode === 'pass' ? Math.min(7, Math.floor((W - 30) / 62)) : G.rounds, L","fit_ = Math.min(10, Math.floor((W - 30) / 62)), most = G.mode === 'pass' ? fit_ : Math.min(G.rounds, fit_), L")
R("small(k, q); }); if (G.mode !== 'pass') for","small(k, q); if (G.game === 'wander') { k.className = 'back'; k.onclick = () => { if (phase !== 'draw') return; const my = ++spell; swap(q.n, my, q.j).then(() => my === spell && ready()); }; } }); if (G.mode !== 'pass' && G.rounds < 99) for")
# pointer
F("addEventListener('pointerdown'","function live()","""addEventListener('pointerdown', e => { wake(); if (phase === 'show' && !e.target.closest('a,button')) { fast = true; return; } if (D || phase !== 'draw' && phase !== 'home' || !A || !A.e.contains(e.target) || e.button > 0) return; e.preventDefault(); if (A.busy) A.halt = true; stopHint(); const p = at(e); D = { id: e.pointerId, p: [p], T: [e.timeStamp], held: 0, last: p }; if (needle === 'whole') return; if (needle === 'look' || needle === 'two') { if (needle === 'two') { const d = couple().at.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])); D.side = d[0] < d[1] ? -1 : 1; } return; } if (needle === 'line') unloop(A); A.dot = null; A.g.replaceChildren(); $('#hint').textContent = ''; });
addEventListener('pointermove', e => { if (!D || e.pointerId !== D.id) return; if (needle === 'look' || needle === 'two') { if (pad) turn((e.clientX - A.r.x) / A.r.h, (e.clientY - A.r.y) / A.r.h); return; } for (const q of e.getCoalescedEvents?.() || [e]) { const v = at(q), z = D.p.at(-1); if (Math.hypot(v[0] - z[0], v[1] - z[1]) > .006 && D.p.length < 900) { D.p.push(v); D.T.push(q.timeStamp || e.timeStamp); } } if (D.p.length > 2 && needle !== 'whole') live(); });
const lift = e => { if (!D || e.pointerId !== D.id) return; const { p, T } = D; D = null; if (needle === 'look' || needle === 'two') return; if (needle === 'whole') return e.type === 'pointerup' && askWhole(); $('#sums').replaceChildren(); if (p.length < 4 || lineLength(p) < (needle === 'move' ? .2 : .3)) { A.g.replaceChildren(); if (G.game === 'wander' && needle === 'line' && p.length < 4) { loop(A, 0, 0); return tell('Playing.', nameOf(A.f)); } tell(wordsNow()[0], 'A longer line, please.'); if (needle === 'move') take('move'); return; } needle === 'move' ? askMove(p, T) : answer(p); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.target.closest('#table') && e.preventDefault());
""")
R("const h = A.cells ? near(A.cells, q) : null;","const h = needle === 'line' && A.cells ? near(A.cells, q) : needle === 'move' ? Array(n).fill(1) : null;")
R("const real = h ? sum(h) / n : 0; if (h &&","const real = h ? sum(h) / n : 0; if (needle === 'move') { const w = q.at(-1); el('circle', { cx: w[0], cy: w[1], r: .024, fill: '#fff', stroke: '#0a0a0a', 'stroke-width': .008 }, A.g); } if (h &&")
R("$('#hint').textContent = h && lineLength(q) > .25","$('#hint').textContent = needle === 'move' ? '' : h && lineLength(q) > .25")
# answer
F("async function answer(raw) {","/* every film that holds the line comes","""async function answer(raw) {
  const p0 = smooth(resample(raw, 72), 2), run = begun(p0); let p = p0; if (!A.grey) A.grey = await grey(A); const fixed = await ask(A.n % 3, { settle: p, reach: .05, g: A.grey.g, w: A.grey.w, key: A.n + '.' + A.j }); if (!A.cells) A.cells = await cellsOf(A.n, A.j); const hA = stitches(A.cells, fixed.p), both = sum(hA) / 64 >= .6; if (both) p = fixed.p; const not = [...gone_()], box = box16(p);
  const got = (await Promise.all(workers.map((_, i) => ask(i, { line: p, not })))).flatMap(m => m.hits).sort((a, b) => b.rank - a.rank); await answers(run, resample(p, 64), got, { kind: 'line', long: longX(p0), twist: twistX(p0), both, mask: both ? hA : null, ask: { p }, box, same: s => sameAs(s.box, box) });
}
/* what came back, from whichever needle: the best go on the table, or the thread snaps */
async function answers({ my, spin, t0 }, line, hits, x) {
  const who = me(), wan = G.game === 'wander', N = wide() ? 6 : 5, fids = new Set(), all = hits.filter(h => h.real > .02 && !fids.has(films[h.n].fid) && fids.add(films[h.n].fid)), lim = need(), again = who.shapes.some(s => s.kind === x.kind && x.same(s)); let good = all.filter(h => h.real >= lim); const own = good.find(h => films[h.n].own); good = good.slice(0, N); if (own && !good.includes(own)) good[good.length - 1] = own; if (wan && good.length < N) good = all.slice(0, N);
  if (again && G.game === 'snaps') { await rest(350); spin(); if (my !== spell) return; phase = 'draw'; await take(needle); return tell('You did that one.', 'Ask for something new.'); }
  const show = good.length ? good : all.slice(0, 1); await Promise.all([rest(Math.max(0, 420 - performance.now() + t0)), ...show.map(h => reel(h.n).catch(() => { h.bad = true; }))]); spin(); if (my !== spell) return;
  const prev = (G.mode === 'pass' ? G.thread : who.links).at(-1), r0 = { kind: x.kind, long: x.long || 1, twist: x.twist || 1, rare: x.rare, both: x.both, chain: times(chainOf(who)), again: again && !wan, weave: prev?.held && prev.kind && prev.kind !== x.kind ? 1.5 : 1, ask: x.ask, cut: 1 }, hit = show.find(h => !h.bad), mask = x.mask || Array(64).fill(1); if (hit) who.shapes.push({ kind: x.kind, ...x.ask, box: x.box });
  if (!hit) { ink(A, line, null, who.col); if (wan) { phase = 'draw'; await take(needle); return tell('Nothing like that.', 'Try another.'); } return finish(who, { ...r0, real: 0, pts: 0 }, null, my); }
  ink(A, line, mask, who.col); if (good.length) return offer(who, line, good.filter(h => !h.bad), r0, my);
  const k64 = resample(hit.p, 64), r = { ...r0, ...hit, p: k64, h: hit.h }; r.pts = 0; phase = 'show'; let sq = k64;
  try { const b = await picture(hit.n, hit.j, null, hit.move && hit.t + hit.d); if (my !== spell) return drop(b); B = b; const o = spots(); b.e.classList.add('cut'); place(b, wide() ? { ...o.b, x: W + 40 } : { ...o.b, y: H + 20 }); void b.e.offsetWidth; b.e.classList.remove('cut'); sit(); tell('Looking', ''); const ran = play(b, hit.move ? hit.d : 1.1); if (r.kind === 'line') sq = await snug(b, r); await Promise.race([ran, rest(3200)]); if (b.busy) { b.halt = true; await Promise.race([ran, rest(600)]); } } catch {}
  await wait(calm ? 0 : 120); if (my !== spell) return; await carry(line, sq, r.h, who.col, my); if (my !== spell) return; r.p = sq; if (B) mark(B, r, who.col, 1); finish(who, r, sq, my);
}
/* pull a found line onto the edge it was found on */
async function snug(c, r) { try { const g = await grey(c), s = await ask(c.n % 3, { settle: r.p, reach: .022, g: g.g, w: g.w }); return smooth(r.p.map((v, k) => r.h[k] ? s.p[k] : v), 1); } catch { return r.p; } }
""")
R("hits.map(h => picture(h.n, h.j).catch(() => null))","hits.map(h => picture(h.n, h.j, null, h.move && h.t + h.d).catch(() => null))")
R("r = c.r_ = { ...r0, real: h.real, n: h.n, j: h.j, p: resample(h.p, 64), h: h.h }; r.cut = cutX(line, r.p, A.ar, c.ar);","r = c.r_ = { ...r0, ...h, p: resample(h.p, 64) }; if (r.kind !== 'whole' && r.kind !== 'two') r.cut = cutX(line, r.p, A.ar, c.ar);")
R("ran = play(c, .9 + i * .12); try { const g = await grey(c), s = await ask(c.n % 3, { settle: r.p, reach: .022, g: g.g, w: g.w }); r.p = smooth(r.p.map((v, k) => r.h[k] ? s.p[k] : v), 1); } catch {} await","ran = play(c, r.move ? Math.min(2.4, r.move[1]) : .9 + i * .12); if (r.kind === 'line') r.p = await snug(c, r); await")
R("if (my !== spell) return; const S = $('#sums'), add =","if (my !== spell) return; const wan = G.game === 'wander', S = $('#sums'), add =")
R("S.replaceChildren(); add(`×${r0.long.toFixed(1)} long`, 'dim'); add(`×${r0.twist.toFixed(1)} twisty`, 'dim'); if (r0.both)","L.forEach(c => c.r_.kind !== 'line' && mark(c, c.r_, who.col)); S.replaceChildren(); if (!wan) { if (r0.rare) add(`×${r0.rare.toFixed(1)} ${r0.kind === 'whole' ? 'whole' : 'rare'}`, 'dim'); else { add(`×${r0.long.toFixed(1)} long`, 'dim'); add(`×${r0.twist.toFixed(1)} twisty`, 'dim'); } if (r0.weave > 1) add('×1.5 new needle', 'hi'); if (r0.both)")
R("if (r0.chain > 1) add(`×${r0.chain} chain`, 'hi');","if (r0.chain > 1) add(`×${r0.chain} chain`, 'hi'); }")
R("Math.round(c.r_.real * 100) + '%'; b.append('+' + num(c.r_.pts));","(c.f.own ? 'Yours ' : '') + Math.round(c.r_.real * 100) + '%'; if (!wan) b.append('+' + num(c.r_.pts)); else b.classList.add('plain');")
R("last = who.pulls === G.rounds - 1, nx","last = who.pulls === G.rounds - 1, want = L.length && G.game === 'quilt' && PATCHES[patch().i], nx")
R(" : 'Pick the next one.', last && G.mode === 'solo'"," : wan ? 'Where to?' : 'Pick the next one.', wan ? '' : want ? want[1] : last && G.mode === 'solo'")
F("async function choose(","const clearC","""async function choose(who, c, my) { phase = 'gone'; clock(0); const r = c.r_, wan = G.game === 'wander', S = $('#sums'); S.replaceChildren(); unloop(c); const link = tally(who, r, r.p, true), fit = sewIn(link, r); if (fit) { rail(); setTimeout(() => [4, 7, 9, 12].forEach((d, i) => setTimeout(() => pluck(note(d), .06, .3), i * 80)), 200); } tell(fit ? fit > 1 ? `${fit} patches at once.` : 'That fills a patch.' : wan ? nameOf(c.f).replace(/^y/, 'Y') : '+' + num(r.pts), wan ? '' : fit ? `${sewn()} of 9. +${num(r.pts)}` : `${Math.round(r.real * 100)}% real in ${nameOf(c.f)}`); if (r.cut >= 1.2 && !wan) { const b = make('b', 'hi', S); b.textContent = `×${r.cut.toFixed(1)} match cut`; b.style.setProperty('--c', who.col); } buzz(20); [0, 2, 4].forEach((d, i) => setTimeout(() => pluck(note(8 + d), .05, .3), i * 70)); c.e.querySelector('.worth')?.remove(); c.e.classList.remove('one'); c.e.onclick = c.e.onkeydown = null; c.e.removeAttribute('role'); c.e.removeAttribute('tabindex'); c.e.style.zIndex = 5; clearC(c); fast = false; const t = c.f.stills[c.j].t, off = Math.abs(t - c.t) > .05; c.t = t; await onto(c); if (my !== spell) return; const done = G.mode !== 'room' && over(); await rest(calm ? 300 : wan ? 350 : fit ? 1200 : 750); if (my !== spell) return; c.e.style.zIndex = ''; if (off) sharpen(c); if (G.mode === 'room') { S.replaceChildren(); return Room.mine(link, who.chain); } if (done) return end(); c.g.replaceChildren(); S.replaceChildren(); G.turn = (G.turn + 1) % G.players.length; total(me().score, G.players.length > 1); ready(); }
""")
R("link = { n: r.n, j: r.j, p: line","link = { kind: r.kind, n: r.n, j: r.j, p: line")
R("if (G.mode !== 'room') who.score += r.pts;","if (G.mode !== 'room' && G.game !== 'wander') who.score += r.pts;")
R("const was = chainOf(who); phase = 'show';","const was = chainOf(who), lim = Math.round(need() * 100), half = lim === 50 ? 'Half' : lim + '%'; phase = 'show'; if (G.game === 'snaps') G.lives--;")
R("was ? 'The thread snaps' : 'Half has to hold'","was ? 'The thread snaps' : `${half} has to hold`")
R("was ? `Half has to hold. The chain of ${was} is gone.` : 'Simpler lines are easier to find.'","G.game === 'snaps' ? `${half} has to hold. ${['That was the last one.', 'One left.', 'Two left.'][G.lives]}` : was ? `${half} has to hold. The chain of ${was} is gone.` : 'Simpler ones are easier to find.'")
R("if (G.players.every(p => p.pulls >= G.rounds)) return end(); G.turn","if (over()) return end(); G.turn")
R("Math.floor(Math.random() * films.length); while (G.used.has(n))","Math.floor(Math.random() * 831); while (G.used.has(n))")
F("async function onto(c)","async function swap","async function onto(c) { drop(A, { ...A.r, y: wide() ? A.r.y : -A.r.h, x: wide() ? -A.r.w : A.r.x }); A = c; B = null; sit(); await rest(calm ? 0 : 300); }\n")
R("async function swap(n, my, j = 0) {","async function swap(n, my, j = 0) { pad?.remove(); pad = null;")
F("const wordsNow","/* ---- games */","""const wordsNow = () => { const p = me(), left = G.rounds - p.pulls, K = KINDS[needle], go = p.chain ? `Hold it: ×${times(p.chain)}.` : K.hint; if (G.mode === 'pass') return [`${p.name}, your turn.`, G.chain ? `Hold the thread: ×${times(G.chain)}.` : K.hint]; if (G.mode === 'room') return ['Everyone pulls.', p.chain ? `Hold this one: ×${times(p.chain)}.` : 'Same picture for all of you.']; if (G.game === 'quilt') { const P = PATCHES[patch().i]; return [P[1], P[0] && P[0] !== needle ? `That patch wants the ${KINDS[P[0]].name} needle.` : P[2]]; } if (!G.live) return G.dare ? [`${G.dare.name} dares you.`, `${num(G.dare.score)} to beat in ${G.rounds} pulls.`] : needle === 'line' ? [GAMES[G.game].say, GAMES[G.game].hint] : [K.ask, K.hint]; if (G.game === 'wander') return [K.ask, K.hint]; if (G.game === 'snaps') return [K.ask, `${Math.round(need() * 100)}% has to hold. ${G.lives} ${G.lives > 1 ? 'snaps' : 'snap'} left.`]; return [left === 1 ? 'Last pull.' : K.ask, left === 1 ? 'Make it a good one.' : `${p.pulls + 1} of ${G.rounds}. ${go}`]; };
async function ready() { phase = G.live ? 'draw' : 'home'; A.e.classList.add('live'); A.cells = null; A.grey = null; tools(); chips(); rail(); mine(); const c = A; cellsOf(c.n, c.j).then(f => { c.cells = f; }); if (G.quilt && patch()) { const k = PATCHES[patch().i][0]; if (k) needle = k; } if (G.live) act(...(G.game === 'wander' ? [['Another picture', async () => { if (phase !== 'draw') return; const my = ++spell; let n; do n = Math.floor(Math.random() * films.length); while (G.used.has(n) || films[n].off); await swap(n, my); if (my === spell) ready(); }], ['Add yours', () => pickFile.click()], ...(c.f.src ? [['The whole film', () => open(c.f.src, '_blank', 'noopener')]] : [])] : [])); sit(); await take(needle); }

""")
R("async function home(dare) {","async function home(dare) { pad?.remove(); pad = null; $('#pull').replaceChildren(); const game = dare ? 'thread' : GAMES[store('game')] ? store('game') : 'thread'; if (dare) needle = 'line';")
R("turn: 0, rounds: 6, used: new Set([s[0]])","turn: 0, game, rounds: dare ? dare.pulls.length || 6 : GAMES[game].rounds, lives: 3, at: 0, quilt: game === 'quilt' ? newQuilt() : null, used: new Set([s[0]])")
R("ready(); if (dare) act(); else act(['Pass it round', pass], ['Play apart', () => Room.open()]); sit(); hint(); }","if (dare) act(); else homeActs(); ready(); sit(); }")
R("G.rounds = G.players.length > 3 ? 3 : 4;","G.rounds = G.players.length > 3 ? 4 : 6;")
R("function pass() { G.mode = 'pass'; G.dare = null;","function pass() { G.mode = 'pass'; G.game = 'thread'; G.quilt = null; G.dare = null; rail(); mine();")
R("tell('Yellow, your line.', `${G.players.length} of you, one phone. Draw, then pass it on.`)","tell('Yellow, your turn.', `${G.players.length} of you, one phone. Pull, then pass it on.`)")
R("clearTiles(); $('#sums').replaceChildren(); const solo = G.players.length < 2,","clearTiles(); $('#sums').replaceChildren(); $('#pull').replaceChildren(); tools(); const solo = G.players.length < 2,")
R("show = (solo ? G.players[0].links : [","show = (G.game === 'quilt' ? G.quilt.map(q => q.got) : G.game === 'snaps' ? G.players[0].links.filter(q => q.held).slice(-12) : solo ? G.players[0].links : [")
R("if (solo) { const p = P[0], pc","if (solo && G.game === 'quilt') { const n = P[0].pulls, b = +(store('quilt') || 0), rec = !b || n < b; if (rec) store('quilt', n); total(P[0].score, true); tell(`Nine patches, ${n} pulls.`, rec && b ? 'Your fewest yet.' : b && !rec ? `Your fewest is ${b}.` : 'Now do it in fewer.'); act(['Another quilt', () => home(), 1]); }\n  else if (solo && G.game === 'snaps') { const n = P[0].links.filter(q => q.held).length, b = +(store('snaps') || 0); if (n > b) store('snaps', n); total(P[0].score, true); tell(`${n} ${n === 1 ? 'link' : 'links'}.`, n > b && b ? 'Your longest yet.' : b > n ? `Your longest is ${b}.` : `It ended asking for ${Math.round(need() * 100)}%.`); act(['Again', () => home(), 1]); }\n  else if (solo) { const p = P[0], pc")
R("act(['Dare a friend', dareOut, 1], ['Again', () => home()]);","act(...(films[G.first]?.own ? [] : [['Dare a friend', dareOut, 1]]), ['Again', () => home()]);")
R("im.alt = films[q.n].title;","im.alt = nameOf(films[q.n]);")
R("e.onclick = () => open(films[q.n].src","e.onclick = () => films[q.n].src && open(films[q.n].src")
R("best = +(store('best') || 0)","best = +(store('best10') || 0)");R("store('best', best = p.score)","store('best10', best = p.score)")
R("r.slice(0, 6).map(v =>","r.slice(0, 12).map(v =>");R("0, 20000)","0, 60000)",2)
# rooms
R("round: 0, rounds: 6,","round: 0, rounds: 8,");R("G = { mode: 'room',","G = { mode: 'room', game: 'thread',")
R("open() { stopHint(); A.g.replaceChildren(); phase = 'lobby';","open() { stopHint(); unloop(A); G.quilt = null; pad?.remove(); pad = null; $('#pull').replaceChildren(); A.g.replaceChildren(); phase = 'lobby'; tools(); mine(); rail();")
R("async join(code) { stopHint(); if (A) A.g.replaceChildren(); phase = 'lobby';","async join(code) { stopHint(); unloop(A); G.quilt = null; pad?.remove(); pad = null; $('#pull').replaceChildren(); if (A) A.g.replaceChildren(); phase = 'lobby'; tools(); mine(); rail();")
R("tell(m.round === m.rounds ? 'Last line.' : 'Everyone draws.', wordsNow()[1]);","tell(m.round === m.rounds ? 'Last pull.' : 'Everyone pulls.', wordsNow()[1]);")
R("tell(`Line ${m.round} of ${m.rounds}`, '')","tell(`Pull ${m.round} of ${m.rounds}`, '')")
R("clock(m.secs, () => { if (D) {","clock(m.secs, () => { if (turned && pad) { D = null; return needle === 'look' ? askLook() : askTwo(); } if (D && needle !== 'line') D = null; if (D) {")
R("phase = 'late'; G.players[0].chain = 0;","phase = 'late'; unloop(A); pad?.remove(); pad = null; $('#pull').replaceChildren(); tools(); G.players[0].chain = 0;")
R("'No line from you this time.'","'Nothing from you this time.'")
R("'You all get the same picture. The best line leads on.'","'You all get the same picture. The best pull leads on.'")
R("await ready_; const r =","await ready_; await Own.back(); const r =")
R("if (r) Room.join(r[1].toUpperCase());","if (r) Room.join(r[1].toUpperCase()); setTimeout(() => { Ways.load().catch(() => {}); workers.forEach((_, i) => ask(i, { warm: 1 })); }, 2500);")
R("both: c.r_.both })),","both: c.r_.both, f: films[c.n].own ? 'own' : c.f.title })), needle, two, own: Own.list.length,")
open(p,'w').write(s)
p='site/score.js';s=open(p).read();R("r.real * 100 * r.long * r.twist *","r.real * 100 * (r.rare || r.long * r.twist) * (r.weave || 1) *");open(p,'w').write(s)
p='site/index.html';s=open(p).read()
R('<div id="sums"></div><div id="acts">','<div id="sums"></div><div id="pull"></div><div id="tools" role="group" aria-label="Needles"></div><div id="acts">')
R('<div id="rail" aria-label="Your thread"></div>','<div id="rail" aria-label="Your thread"></div><div id="mine" hidden></div>')
R('<script src="find.js"></script><script src="score.js"></script><script src="app.js"></script>',''.join(f'<script src="{f}.js?3"></script>' for f in ['find','score','shapes','needles','games','own','app']))
R('href="look.css"','href="look.css?3"')
R("831 old films","874 old films, and in your own pictures");R("Draw one line. An archive of old films answers with a picture that has the same line in it.","Draw a line, a movement, a look, or two people. An archive of old films, and your own pictures, answers with the same.")
open(p,'w').write(s)
p='site/look.css';s=open(p).read()
s+="""
/* the needles */
#tools{display:flex;justify-content:center;gap:6px;margin-top:10px}#tools:empty{display:none}#tools button{width:60px;height:54px;padding:3px 0 0;border-radius:15px;display:flex;flex-direction:column;align-items:center;gap:0;font-size:12.5px;font-weight:700;letter-spacing:-.01em}#tools svg{width:29px;height:29px}#tools svg *,.quilt svg *{fill:none;stroke:var(--ink);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}#tools button[aria-pressed=true]{background:var(--c,var(--yel));box-shadow:0 0 0 1.5px var(--ink)}#tools button:active{transform:scale(.94)}
.pic .pad{touch-action:none;cursor:grab;transition:opacity .25s}.pic .pad:active{cursor:grabbing}
#pull{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:8px}#pull:empty{display:none}.moods{display:flex;gap:2px;justify-content:center}.moods button{width:44px;height:48px;padding:0;border-radius:12px;display:grid;place-items:center}.moods canvas{width:40px;height:42px}.moods button[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--ink)}
.find{min-height:46px;padding:0 26px;border-radius:23px;border:1.5px solid var(--ink);background:var(--c,var(--yel));font-weight:700;font-size:16.5px}.find:active{transform:scale(.96)}
#acts hr{flex-basis:100%;height:0;margin:-3px 0;border:0}#acts button.game{min-height:42px;padding:0 13px;font-size:15px;border-radius:21px}#acts{gap:7px;margin-top:11px}.pic .worth.plain{font-weight:700}.pic .worth.plain i{margin:0;opacity:1;font-weight:700}
/* yours */
#mine{position:fixed;z-index:14;left:0;right:0;bottom:calc(8px + var(--safe));height:46px;display:flex;gap:8px;align-items:center;padding:0 12px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x}#mine::-webkit-scrollbar{display:none}#mine button{flex:none;height:44px;min-width:44px;padding:0;border-radius:12px;overflow:hidden;position:relative}#mine .plus{border:1.5px dashed #0a0a0a88;display:flex;align-items:center;justify-content:center;gap:7px;background:#fff}#mine .word{padding:0 16px 0 11px;margin:0 auto;font-weight:700;font-size:15px}#mine .plus svg{width:22px;height:22px}#mine .plus path{stroke:var(--ink);stroke-width:2.6}#mine .th{width:44px;box-shadow:inset 0 0 0 1.5px var(--ink)}#mine img{width:100%;height:100%;object-fit:cover;display:block}#mine .on{outline:3px solid var(--yel);outline-offset:-3px}#mine .film:after{content:"";position:absolute;right:5px;bottom:5px;border:5px solid transparent;border-left:8px solid #fff;border-right:0;filter:drop-shadow(0 0 1px #000)}#mine.busy .plus{animation:hum .8s infinite alternate}@keyframes hum{to{background:var(--yel)}}
.hid{position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none}
/* the quilt */
#rail.quilt{gap:4px;pointer-events:auto}#rail.quilt button{width:min(38px,calc((100vw - 52px)/9));height:40px;padding:0;border-radius:9px;border:1.5px dashed #0a0a0a66;display:grid;place-items:center;background:#fff;overflow:hidden}#rail.quilt svg{width:27px;height:27px}#rail.quilt .now{border:2px solid var(--ink);background:var(--c,var(--yel))}#rail.quilt .got{border:1.5px solid var(--ink)}#rail.quilt canvas{width:100%;height:100%;margin:0;border-radius:0;box-shadow:none}#rail .back{pointer-events:auto;cursor:pointer}
"""
open(p,'w').write(s)

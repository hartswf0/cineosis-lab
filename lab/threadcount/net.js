"use strict";
/* A room. One phone keeps the game, the others talk straight to it; the PeerJS server only introduces them. Nothing is stored anywhere. */
const Net = (() => {
  const local = /^(localhost|127\.)/.test(location.hostname), opt = local ? { host: 'localhost', port: 9017, path: '/', secure: false, config: { iceServers: [] } } : {}, KIND = { reels: 'threadcount-v1-', chain: 'threadcount-c1-' }; let pre = KIND.reels;
  let peer = null, all = new Map(), up = null, hear = () => {}, lost = () => {}, over = false;
  const script = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peer.js?14'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const code = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), v => 'ACEFHJKLMNPRTUVWXY'[v % 18]).join('');
  const born = id => new Promise((ok, no) => { const p = new Peer(id, opt), t = setTimeout(() => { p.destroy(); no(Error('slow')); }, 12000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); no(e); }); p.on('disconnected', () => { if (!over && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch {} }, 1500); }); });
  return {
    /* each game has its own rooms */
    kind(k) { pre = KIND[k]; },
    async host(on, gone, want) { over = false; hear = on; lost = gone; await script(); let c; for (let i = 0; ; i++) try { peer = await born(pre + (c = want || code())); break; } catch (e) { if (e.type !== 'unavailable-id' || i > 3 || want) throw e; }
      peer.on('connection', d => { d.on('open', () => all.set(d.peer, d)); d.on('data', m => { if (m && typeof m === 'object' && JSON.stringify(m).length < 9000) hear(m, d.peer); }); const end = () => { if (all.delete(d.peer)) lost(d.peer); }; d.on('close', end); d.on('error', end); d.on('iceStateChanged', s => /failed|closed/.test(s) && end()); }); return c; },
    async join(c, on, gone) { over = false; hear = on; lost = gone; await script(); peer = await born(); await new Promise((ok, no) => { const t = setTimeout(() => no(Error('slow')), 14000); peer.on('error', e => { clearTimeout(t); no(e); }); up = peer.connect(pre + c, { reliable: true }); up.on('open', () => { clearTimeout(t); ok(); }); up.on('data', m => hear(m)); const end = () => { if (up) { up = null; if (!over) lost(); } }; up.on('close', end); up.on('iceStateChanged', s => /failed|closed/.test(s) && end()); }); },
    send(m, to) { if (up) return up.send(m); for (const [k, d] of all) if (!to || to === k) try { d.send(m); } catch {} },
    close() { over = true; up = null; all.clear(); if (peer) peer.destroy(); peer = null; }
  };
})();

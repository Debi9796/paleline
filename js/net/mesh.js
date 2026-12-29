// The wire outside claude.ai: every player's browser is connected to every other one directly (WebRTC). A free public broker (PeerJS) only introduces them to each other.
// A room has six numbered seats. Whoever comes takes the first free one and calls all the others, so nobody is the middle and anyone may leave.
const SEATS = 6, QUIET = 20000, late = (ms) => new Promise((k) => setTimeout(k, ms));
let lib = null; const load = () => (lib ||= new Promise((ok, no) => { const e = document.createElement('script'); e.src = new URL('../lib/peerjs.min.js', import.meta.url).href; e.onload = () => ok(globalThis.peerjs.Peer); e.onerror = () => { lib = null; no(new Error('The part of the game for online play did not load. Check the connection and try again.')); }; document.head.append(e); }));
const seat = (Peer, id) => new Promise((ok, no) => { const p = new Peer(id, globalThis.BROKER || {}); const t = setTimeout(() => { p.destroy(); no({ type: 'slow' }); }, 15000); const bad = (e) => { clearTimeout(t); p.destroy(); no(e); }; p.once('open', () => { clearTimeout(t); p.off('error', bad); /* later errors are about single seats */ ok(p); }); p.on('error', bad); });
export async function mesh(code, make) {
  const Peer = await load(), name = (i) => `paleline-${code}-${i}`; let me = null, n = 0;
  for (; !me && n < SEATS; n++) try { me = await seat(Peer, name(n)); } catch (e) { if (e.type !== 'unavailable-id') throw new Error(`The service that connects players did not answer (${e.type}). Try again in a moment.`); if (make) throw new Error('This code is taken. Try again.'); }
  if (!me) throw new Error('This room is full.');
  const P = new Map(), id = me.id; let mine = {}, on = true;
  // take: a line to another seat, from whichever side it was opened. The newest one counts
  const take = (c) => new Promise((done) => {
    if (!on || !/^paleline-[a-z0-9]{5}-[0-5]$/.test(c.peer) || !c.peer.startsWith(`paleline-${code}-`)) { c.close(); return done(); } setTimeout(done, 8000); c.once('error', done);
    c.on('open', () => { P.set(c.peer, { id: c.peer, me: false, s: {}, c, at: Date.now() }); c.send(mine); done(); }); c.on('close', () => { if (P.get(c.peer)?.c === c) P.delete(c.peer); done(); });
    c.on('data', (d) => { const p = P.get(c.peer); if (!p || !d || typeof d !== 'object') return; p.at = Date.now(); if (!(d.b < p.s.b)) p.s = d; /* they may overtake each other */ }); c.done = done;
  });
  const calls = new Map(); me.on('connection', take); me.on('error', (e) => { if (e.type === 'peer-unavailable') for (const [k, c] of calls) if (String(e.message).endsWith(k)) c.done(); }); me.on('disconnected', () => { if (on) setTimeout(() => on && !me.destroyed && me.reconnect(), 2000); });
  // the broker takes seconds to say that a seat is empty: once somebody has answered, the rest may follow
  if (!make) await Promise.race([late(9000), new Promise((k) => { const all = Array.from({ length: SEATS }, (_, i) => name(i)).filter((q) => q !== id).map((q) => { const c = me.connect(q, { reliable: false, serialization: 'json' }); calls.set(q, c); c.on('open', () => setTimeout(k, 700)); return take(c); }); Promise.all(all).then(k); })]);
  return { set: (o) => { if (!on) return; mine = { ...mine, ...o }; for (const p of P.values()) if (p.c.open && (p.c.dataChannel?.bufferedAmount || 0) < 65536) p.c.send(mine); }, peers: () => [{ id, me: true, s: mine }, ...[...P.values()].filter((p) => Date.now() - p.at < QUIET)], leave: () => { on = false; for (const p of P.values()) p.c.close(); me.destroy(); } };
}

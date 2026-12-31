// The wire between players. Everyone keeps one small object up to date (their state), and everyone sees everyone's.
// On claude.ai it is the page's `room` channel: all who have the game open share it, and a code sorts them into groups. On github.io a relay passes it on (relay.js). The tests use a BroadcastChannel between two tabs.
const ABC = '23456789abcdefghjkmnpqrstuvwxyz';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ABC[b % ABC.length]).join('');
export const cleanCode = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
// where the relay of tools/relay runs
const RELAY = globalThis.RELAY || 'wss://paleline-relay.paleline.workers.dev';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), TEST = LOCAL && navigator.webdriver && !globalThis.RELAY, OPEN = /\.github\.io$/.test(location.hostname) || (LOCAL && !TEST);
export const INVITE = LOCAL || OPEN ? '' : ' They have to be signed in to Claude and invited by email in the Share menu. Anyone can play with you without an account at debi9796.github.io/paleline, if you both use that page.';
const WHY = { none: 'Claude does not offer online play in this window. Sign in to Claude and open the game again.', out: 'Claude does not let this account play online here. Only the owner of the game, their organization and people they invited by email in the Share menu can. Being signed in with the public link is not enough.', slow: 'Claude did not connect. Check the connection and try again.', lost: 'The connection to the room was lost.', empty: 'No room with this code is open. Check the code, and that your friend still has the room open.' };
let wait = null; const room = () => (wait ||= (async () => { try { return (await globalThis.claude?.use?.('room')) || null; } catch { return null; } })()); setTimeout(room, 0); // asked for early, so that it is there when somebody opens a room
const late = (ms, v) => new Promise((k) => setTimeout(k, ms, v)), fail = (why, e) => new Error(e?.code ? `${why} (${e.code})` : why), shut = (e) => ['not_granted', 'not_permitted', 'revoked'].includes(e?.code);
// make: this code is new. Otherwise somebody has to be there already
export async function join(code, make, lost) {
  const q = await (OPEN ? (await import('./relay.js')).relay(RELAY, code, make, lost) : TEST && !globalThis.claude ? tabs(code) : lobby(code, lost)); if (make) return q;
  for (let i = 0; i < 25; i++) { if (q.peers().some((p) => !p.me && Number.isFinite(p.s?.j))) return q; await late(200); } q.leave(); throw new Error(WHY.empty);
}
async function lobby(code, lost) {
  const r = await Promise.race([room(), late(20000, null)]); if (!r) throw new Error(WHY.none);
  let off = () => {}; try { if (!r.connected()) await Promise.race([new Promise((ok, no) => { off = r.onConnection((c) => c && ok(), no); }), late(15000).then(() => { throw null; })]); await r.presence({ g: code }); } catch (e) { throw fail(shut(e) ? WHY.out : WHY.slow, e); } finally { off(); }
  let on = true, keys = []; const stop = r.onPeers(() => {}, (e) => on && lost(fail(WHY.lost, e).message));
  return { set: (o) => { if (on) { keys = Object.keys(o); r.presence(o).catch((e) => console.warn('room', e?.code, e?.message)); } }, peers: () => r.peers().filter((p) => p.kind === 'viewer' && (p.sameTab || p.presence.g === code)).map((p) => ({ id: p.peer, me: p.sameTab, s: p.presence })), leave: () => { on = false; stop(); r.presence(Object.fromEntries(['g', ...keys].map((k) => [k, null]))).catch(() => {}); } };
}
function tabs(code) {
  const id = Math.random().toString(36).slice(2, 10), c = new BroadcastChannel('pl1-' + code), P = new Map(), me = { id, me: true, s: {} };
  c.onmessage = ({ data: d }) => { if (d.bye) P.delete(d.id); else P.set(d.id, { id: d.id, me: false, s: d.s, at: Date.now() }); };
  const send = () => c.postMessage({ id, s: me.s }), beat = setInterval(send, 1000);
  return { set: (o) => { me.s = { ...me.s, ...o }; send(); }, peers: () => [me, ...[...P.values()].filter((p) => Date.now() - p.at < 5000)], leave: () => { clearInterval(beat); c.postMessage({ id, bye: 1 }); c.close(); } };
}

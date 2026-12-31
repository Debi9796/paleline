// The wire on github.io: everyone is connected to the relay (tools/relay), which passes on what each one says. It works behind every router, which direct lines between browsers do not.
const QUIET = 75000, NO = { empty: 'No room with this code is open. Check the code, and that your friend still has the room open.', full: 'This room is full.', taken: 'This code is taken. Try again.', refused: 'The service that connects players did not let you in. Try again.' };
const word = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join(''), late = (ms) => new Promise((k) => setTimeout(k, ms));
export async function relay(url, code, make, lost) {
  const id = word(8), key = word(24), P = new Map(); let ws = null, on = true, mine = {}, sent = 0;
  const say = () => { if (ws?.readyState === 1 && ws.bufferedAmount < 65536) { ws.send(JSON.stringify(mine)); sent = performance.now(); } };
  const open = (how) => new Promise((ok, bad) => {
    const w = new WebSocket(`${url}/${code}?how=${how}&id=${id}&key=${key}`), t = setTimeout(() => { bad(new Error('The service that connects players did not answer. Check the connection and try again.')); w.close(); }, 12000);
    w.onmessage = ({ data }) => { let d; try { d = JSON.parse(data); } catch { return; } if (d.no) { clearTimeout(t); bad(Object.assign(new Error(NO[d.no] || NO.refused), { no: d.no })); } else if (d.hi) { clearTimeout(t); ws = w; if (mine.j !== undefined) say(); ok(); } else if (d.ask) { if (mine.j !== undefined) say(); } else if (d.bye) P.delete(d.bye); else if (d.id && d.s && typeof d.s === 'object') P.set(d.id, { id: d.id, me: false, s: d.s, at: Date.now() }); };
    w.onclose = () => { clearTimeout(t); bad(new Error('The service that connects players did not answer. Check the connection and try again.')); if (w === ws) { ws = null; if (on) back(); } };
  });
  // the line broke: a few more tries, under the same name
  const back = async () => { for (let i = 0; i < 6 && on; i++) { await late(500 + i * 1500); if (!on) return; try { await open('back'); if (!on) ws.close(); return; } catch (e) { if (e.no) break; } } if (on) { leave(); lost?.('The connection to the room was lost.'); } };
  // a page in the background draws nothing and so says nothing: this shows that it is still there
  const beat = setInterval(() => { if (mine.j !== undefined && performance.now() - sent > 4000) say(); }, 5000), leave = () => { on = false; clearInterval(beat); ws?.close(1000); };
  try { await open(make ? 'new' : 'join'); } catch (e) { leave(); throw e; }
  // before the race twice a second is enough
  return { set: (o) => { mine = { ...mine, ...o }; if (on && (mine.r || !sent || performance.now() - sent > 500)) say(); }, peers: () => [{ id, me: true, s: mine }, ...[...P.values()].filter((p) => Date.now() - p.at < QUIET)], leave };
}

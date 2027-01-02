// The recorded sounds: a bank of small files, engines that rev, and the traffic that drives past.
// They load after the first click. Until then, or if they never arrive, audio.js makes every sound by itself.
import { clamp, damp, lerp } from './util.js';
const PAD = 3000 / 44100; // each loop carries this much of itself in front and behind, so the seam is never at the edge of a file
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Bank {
  constructor(c) { this.c = c; this.one = new Map(); this.fam = new Map(); this.last = new Map(); this.state = 'waiting'; this.errors = 0; this.words = null; this.said = []; }
  // first what you hear all the time, then the rest
  async load(read = (n) => fetch(new URL(`../assets/snd/${n}.txt`, import.meta.url)).then((r) => { if (!r.ok) throw new Error('Status ' + r.status); return r.text(); })) {
    if (this.state !== 'waiting') return; this.state = 'loading'; for (const n of matchMedia('(pointer: coarse)').matches ? ['a', 'b'] : ['a', 'b', 'd']) { let text = null; for (let i = 0; i < 3 && text === null; i++) { try { text = await read(n); } catch { if (i < 2) await wait(700 + i * 2500); } } try { await this.unpack(text); } catch { this.errors++; } }
    this.state = this.one.size ? 'ready' : 'failed';
    // what people say, see tools/voice. Unpacked line by line when somebody says it: all of it at once would fill 100 MB
    try { const t = await read('c'), cut = t.indexOf('\n'); this.words = JSON.parse(t.slice(0, cut)); this.text = t.slice(cut + 1); } catch { this.words = null; } }
  // gets a line ready to play as n. The last 16 stay unpacked
  async line(n) { if (this.one.has(n)) return true; try { const [at, len] = this.words[n], s = atob(this.text.substr(at, len)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); this.one.set(n, { n, buf: await this.decode(u.buffer), loop: 0, on: 0.03 }); this.said.push(n); if (this.said.length > 16) this.one.delete(this.said.shift()); return true; } catch { return false; } }
  async unpack(text) {
    const cut = text.indexOf('\n'), index = JSON.parse(text.slice(0, cut)), names = Object.keys(index); let next = 0;
    const work = async () => { while (next < names.length) { const n = names[next++], [at, len, , loop] = index[n]; try { const s = atob(text.substr(cut + 1 + at, len)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); this.keep(n, await this.decode(u.buffer), loop); } catch { this.errors++; } } };
    await Promise.all([work(), work(), work()]); }
  decode(b) { return new Promise((ok, no) => { const p = this.c.decodeAudioData(b, ok, no); p?.then?.(ok, no); }); }
  // some browsers leave the silence that mp3 puts in front: remember where the sound really begins
  keep(n, buf, loop) {
    const s = { n, buf, loop: loop || 0, on: 0 }; if (!loop) { const d = buf.getChannelData(0), m = Math.min(d.length, Math.floor(buf.sampleRate * 0.12)); let top = 0, i = 0; for (let k = 0; k < d.length; k++) { const v = Math.abs(d[k]); if (v > top) top = v; } while (i < m && Math.abs(d[i]) < top * 0.03) i++; s.on = i < m ? Math.max(0, i / buf.sampleRate - 0.0015) : 0; }
    this.one.set(n, s); const f = n.replace(/\d+$/, ''); if (!this.fam.has(f)) this.fam.set(f, []); this.fam.get(f).push(s); }
  has(n) { return this.one.has(n) || this.fam.has(n); }
  // one of a family, never the same twice in a row
  pick(n) { const one = this.one.get(n); if (one) return one; const f = this.fam.get(n); if (!f) return null; if (f.length === 1) return f[0]; const was = this.last.get(n); let i = Math.floor(Math.random() * f.length); if (f[i] === was) i = (i + 1 + Math.floor(Math.random() * (f.length - 1))) % f.length; this.last.set(n, f[i]); return f[i]; }
  // an endless one, silent at first
  ring(n, dest, type = 'lowpass', f = 18000, q = 0.3) { const s = this.one.get(n + '0') || this.one.get(n); if (!s?.loop) return null; const c = this.c, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); src.buffer = s.buf; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + s.loop; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(dest); src.start(0, PAD + Math.random() * s.loop * 0.9); return { s: src, f: fl, g, end() { src.stop(c.currentTime + 0.02); src.onended = () => { for (const x of [src, fl, g]) x.disconnect(); }; } }; }
}

// up: the speed in m/s where the next gear comes. at: the recordings and the engine speed each was made at
const KINDS = {
  car: { idle: 850, red: 6400, up: [8, 16, 26, 38, 60], at: [['car0', 900], ['car1', 2300], ['car2', 4000], ['car3', 6200]], shift: 0.24, spin: 7, dull: 2600, open: 6500, g: 0.5 },
  van: { idle: 820, red: 4000, up: [6, 12, 20, 29, 50], at: [['van0', 880], ['van1', 2200]], shift: 0.34, spin: 5, dull: 2200, open: 5200, g: 0.52 },
  truck: { idle: 650, red: 2500, up: [4, 7.5, 12, 18, 26, 40], at: [['truck0', 700], ['truck1', 1750]], shift: 0.45, spin: 3.6, dull: 2200, open: 5200, g: 0.56 },
  bike: { idle: 1350, red: 10200, up: [13, 21, 29, 38, 47, 70], at: [['bike0', 1400], ['bike1', 3300], ['bike2', 5800], ['bike3', 9000]], shift: 0.13, spin: 12, dull: 4200, open: 15000, g: 0.55 } };
export const kindOf = (k) => (k === 'bike' || k === 'sport' || k === 'naked' || k === 'scoot' ? 'bike' : k === 'van' || k === 'flat' ? 'van' : k === 'truck' || k === 'bus' ? 'truck' : 'car');

// your own engine: gears, revs that take time to change, and recordings faded into each other
export class Motor {
  constructor(bank, dest) { this.bank = bank; this.dest = dest; this.rpm = 0; this.gear = 0; this.shift = 0; this.load = 0; this.mood = 0; this.level = 0; this.rings = null; this.kind = null; this.t = 0; }
  ready(k) { return KINDS[k].at.every(([n]) => this.bank.one.has(n)); }
  build(k) { this.stop(); this.kind = k; const c = this.bank.c; this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 2000; this.f.Q.value = 0.5; this.g = c.createGain(); this.g.gain.value = 0; this.f.connect(this.g); this.g.connect(this.dest); this.rings = KINDS[k].at.map(([n, at]) => ({ at, ...this.bank.ring(n, this.f) })); this.rpm = KINDS[k].idle; this.gear = 0; }
  stop() { if (this.rings) { for (const r of this.rings) r.end(); this.f.disconnect(); this.g.disconnect(); } this.rings = null; this.kind = null; }
  // which gear, how fast the engine turns and how hard it works, with no sound: easy to test
  drive(dt, k, v, gas) {
    const K = KINDS[k], up = K.up, eager = lerp(0.52, 1, (this.mood = damp(this.mood, gas, gas > this.mood ? 6 : 1, dt))); this.t += dt; if (this.shift > 0) this.shift -= dt; else { const was = this.gear; if (this.gear < up.length - 1 && v > up[this.gear] * eager) this.gear++; else if (this.gear > 0 && v < up[this.gear - 1] * eager * 0.74) this.gear--; if (this.gear !== was) this.shift = K.shift * (this.gear > was ? 1 : 0.7); }
    const change = this.shift > 0, pull = change ? 0 : gas; this.load = damp(this.load, pull, pull > this.load ? 7 : change ? 26 : 5, dt); const slip = this.gear === 0 ? K.idle + gas * (K.red * 0.34 - K.idle * 0.5) * clamp(1 - v / up[0]) : 0, turn = Math.max(K.idle * (1 + 0.012 * Math.sin(this.t * 7.3) + 0.01 * Math.sin(this.t * 17.9)), slip, ((K.red * 0.93 * v) / up[this.gear]) * (1 - 0.03 * (1 - this.load)));
    this.rpm = damp(this.rpm || K.idle, Math.min(turn, K.red), change ? K.spin * 1.6 : K.spin, dt); return this.rpm; }
  // box: the real gearbox, if there is one: its engine speed, and how hard the engine works (none while the clutch is open, a little on a blip)
  update(dt, k, on, v, gas, set, slow, box) {
    if (on && this.kind !== k && this.ready(k)) this.build(k); if (!this.rings) return false; const K = KINDS[this.kind]; if (on && box) { this.rpm = clamp(box.rpm, K.idle * 0.9, K.red * 1.05); this.load = box.load; } else if (on) this.drive(dt, this.kind, v, gas); else { this.rpm = damp(this.rpm, 300, 2.5, dt); this.load = damp(this.load, 0, 8, dt); } this.level = damp(this.level, on ? 1 : 0, on ? 3.5 : 6, dt); if (!on && this.level < 0.004) { this.stop(); return true; }
    const x = clamp(this.rpm / K.red), R = this.rings; set(this.g.gain, this.level * K.g * (0.3 + 0.5 * this.load + 0.2 * x), 0.03); set(this.f.frequency, lerp(K.dull, K.open, clamp(this.load * 0.75 + x * 0.35)) * slow, 0.04);
    for (let i = 0; i < R.length; i++) { const r = R[i], a = R[i - 1], b = R[i + 1]; let w = 1; if (this.rpm < r.at && a) w = clamp(Math.log(this.rpm / a.at) / Math.log(r.at / a.at)); else if (this.rpm > r.at && b) w = clamp(1 - Math.log(this.rpm / r.at) / Math.log(b.at / r.at)); set(r.g.gain, Math.sin((w * Math.PI) / 2), 0.03); set(r.s.playbackRate, clamp(this.rpm / r.at, 0.35, 2.6) * slow, 0.03); } return true; }
}

// the few vehicles close by: engine and tyres of each, higher as it comes, lower as it goes
const SLOTS = 4, REACH = 60;
export class Passing {
  constructor(bank, dest) { this.bank = bank; this.dest = dest; this.list = new Map(); this.told = 9; }
  near(id, x, y, z, v, kind) { this.told = 0; this.add(id, x, y, z, v, kind); }
  add(id, x, y, z, v, kind) { let s = this.list.get(id); if (!s) { if (this.list.size >= SLOTS + 2) return; s = { d: 0, vr: 0, g: 0, live: null, kind: kindOf(kind), r: 0.96 + Math.random() * 0.08 }; this.list.set(id, s); } s.x = x; s.y = y; s.z = z; s.v = Math.abs(v) || 0; s.age = 0; }
  // nobody told us for a while: look at the traffic ourselves
  look(G) { const P = G.player.p, best = (this.best ||= []); best.length = 0; for (const c of G.traffic?.cars || []) { const d = (c.x - P.x) ** 2 + (c.z - P.z) ** 2 + P.y ** 2; if (d > REACH * REACH || c === G.drive?.car) continue; let i = best.length; while (i > 0 && best[i - 1].hearD > d) i--; if (i < SLOTS) { c.hearD = d; best.splice(i, 0, c); if (best.length > SLOTS) best.pop(); } } for (const c of best) this.add(c, c.x, c.y || 0, c.z, c.v, c.bike ? 'bike' : c.kind || c.ty); }
  open(s) { const c = this.bank.c, K = KINDS[s.kind], [n, at] = K.at[Math.min(1, K.at.length - 1)]; if (!this.bank.one.has(n) || !this.bank.one.has('tyre')) return; const o = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner?.() || c.createGain(); o.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 4000; f.Q.value = 0.3; f.connect(o); o.connect(p); p.connect(this.dest); s.at = at; s.live = { o, f, p, e: this.bank.ring(n, f), t: this.bank.ring('tyre', f), w: null }; }
  shut(s) { const l = s.live; if (!l) return; l.e.end(); l.t.end(); l.w?.end(); for (const n of [l.o, l.f, l.p]) n.disconnect(); s.live = null; }
  update(dt, G, set, go, wet, slow) {
    this.told += dt; if (this.told > 1) this.look(G); const P = G.player.p, yaw = G.player.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw), shut = G.drive?.car && !G.drive.car.bike ? 0.5 : G.indoor ? 0.35 : 1;
    for (const [id, s] of this.list) {
      s.age += dt; if (s.age > 1.2) { this.shut(s); this.list.delete(id); continue; } if (!s.live) { this.open(s); if (!s.live) continue; s.d = 0; }
      const dx = s.x - P.x, dy = s.y - P.y, dz = s.z - P.z, d = Math.hypot(dx, dy, dz), vr = s.d && dt > 0 ? clamp((d - s.d) / dt, -45, 45) : 0; s.d = d; s.vr = damp(s.vr, vr, 9, dt); const l = s.live, K = KINDS[s.kind], fade = s.age > 0.3 ? 0 : clamp(1 - d / REACH) ** 1.5 / (1 + (d / 7) ** 1.35), bend = (340 / (340 + s.vr)) * s.r * slow, v = s.v;
      set(l.o.gain, fade * go * shut * 2.6, 0.06); set(l.f.frequency, clamp((14000 / (1 + d / 14)) * (shut < 1 ? 0.3 : 1), 300, 16000), 0.08); if (l.p.pan) set(l.p.pan, d > 1 ? clamp((dx * cs - dz * sn) / d, -1, 1) * 0.85 : 0, 0.05);
      const rpm = lerp(K.idle, K.red * 0.5, clamp((v % 7.5) / 11 + v / 34)); set(l.e.s.playbackRate, clamp(rpm / s.at, 0.45, 2) * bend, 0.12); set(l.e.g.gain, 0.32 + 0.28 * clamp(v / 12), 0.1); set(l.t.s.playbackRate, (0.72 + v / 38) * bend, 0.1); const roll = clamp(v / 15) ** 1.3; set(l.t.g.gain, roll * 0.85, 0.1);
      if (wet > 0.15 && !l.w) l.w = this.bank.ring('tyreWet', l.f); if (l.w) { set(l.w.g.gain, roll * wet * 0.9, 0.1); set(l.w.s.playbackRate, (0.8 + v / 45) * bend, 0.1); } } }
  // how loud the nearest one is, for tests
  get size() { return this.list.size; }
}

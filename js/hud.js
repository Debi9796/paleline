// Everything drawn flat on top: objective, compass, solar cell, health, ammo, speed, weather, subtitles, map and the bodycam frame.
import { clamp, damp, wrap, PI, lerp, smooth } from './util.js';
import { GUNS } from './guns.js';
import { HALF, B, blockOrigin } from './city.js';
import { WALL } from './walled.js';
import { BUSTEE } from './bustee.js';
import { LAND, ROADS, RAILS, PLACES } from './dharavi.js';
import { TRACKS, line } from './derby.js';
import { district, LABELS, SEA } from './sea.js';
import { DIVE } from './input.js';
import { K } from './player.js';
import { unbend } from './gfx/final.js';
const F = '"Archivo Narrow","Arial Narrow",Arial,sans-serif', AMB = '#ffb03a', INK = '#0b1218', SOFT = 'rgba(255,255,255,.88)', WELL = 'rgba(10,18,26,.62)', MIN = 13;
const MONO = 'ui-monospace,"Roboto Mono","Cascadia Mono",Consolas,Menlo,"DejaVu Sans Mono",monospace', DEVICE = 'Corvane B3'; // the chest camera, an invented make
const LINE = { car: '#ff8a3a', bike: '#56d4ff', foot: '#ffd23a' }; // the courses on the map
const NONE = new Set(), SPAN = WALL.x1 - BUSTEE.x0 + 24, MID = (WALL.x1 + BUSTEE.x0) / 2, HERE = { x: MID, z: 0, span: SPAN, q: 1.6 }, FULL = { x: (LAND.x0 - 400) / 2, z: (LAND.z0 + LAND.z1) / 2, span: -400 - LAND.x0 + 160, q: 0.9 }, ALL = { x: (LAND.x0 + WALL.x1) / 2, z: (LAND.z0 + LAND.z1) / 2, span: WALL.x1 - LAND.x0 + 60 }, viewOf = (p) => (p.x < BUSTEE.x0 - 6 || (p.x < -400 && p.z < -BUSTEE.z) ? FULL : HERE); // metres on the map from side to side, the quarters on both quays included, and the x in its middle
const two = (n) => String(n).padStart(2, '0'), clock = (s) => `${Math.floor(s / 60)}:${two(Math.floor(s % 60))}`;
const WAY = '#6cc4ff';
const POWER = { leap: 'High leap', surge: 'Surge speed', jet: 'Jetpack' }, LADDER = '#c3a8ff', PAD = '#6fe39a', CAR = '#ff8fc4';
const sky = (w) => (!w ? '' : w.storm > 0.4 ? 'Storm' : w.fog > 0.5 && !(w.rain > 0.2) ? 'Fog' : w.rain > 0.6 ? 'Heavy rain' : w.rain > 0.2 ? 'Rain' : w.rain > 0.03 ? 'Light rain' : w.wet > 0.4 ? 'Wet ground' : '');

export class Hud {
  constructor(G, cv) { this.hide = new Set(); this.near = null;
    this.G = G; this.cv = cv; this.x = cv.getContext('2d'); this.k = 1; this.scale = 1;
    this.barks = []; this.queue = []; this.txt = new Map(); this.n = 0; this.hm = 0; this.sh = 0; this.tst = this.rad = this.ttl = this.earned = null; this.seen = {};
  }
  size(w, h, d) { this.W = w; this.H = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.k = this.k0 = clamp(Math.min(w / 1500, h / 850), 0.72, 1.6); this.txt.clear(); this.sheet = null; this.G.input?.fit?.(w, h); }

  // ---- things other parts say through the display
  bark(h, text, t) { this.barks = this.barks.filter((b) => b.h !== h); this.barks.push({ h, text, t, T: t }); if (this.barks.length > 4) this.barks.shift(); }
  hitmark(how) { this.hm = how === 'kill' ? 0.26 : 0.16; this.how = how; }
  toast(s, t = 2.6) { this.tst = { s, t, T: t }; }
  radio(who, s) { const o = { who, s, t: 2.4 + s.length * 0.052 }; if (this.rad && this.rad.t > 1.2) { this.queue = [o]; this.rad.t = 1.2; } else this.air(o); }
  // a caller is on: heard too, unless the recording names other keys than yours
  air(o) { this.rad = o; const s = o?.s, I = this.G.input; if (s && (I?.words?.(s) ?? s) === s) o.t = Math.max(o.t, (this.G.audio?.speak(null, s, o.who) || 0) + 0.5); }
  // things that happen in the game, passed on by G.event
  on(n, d) { if (n === 'earn' && d?.text) this.earned = { s: `Ammo earned: ${d.text}`, t: 4 }; }
  title(a, b, done) { const t = done ? 6.5 : 5; this.ttl = { a, b, done, t, T: t }; }

  // ---- drawing tools
  font(px, w = 500, mono) { this.x.font = `${w} ${Math.max(px, MIN)}px ${mono ? MONO : F}`; }
  // white letters need a dark edge, because the sky behind them is often white too
  text(s, x, y, px, o = {}) {
    if (this.touch && !this.plain) return this.stamp(s, x, y, px, o);
    const c = this.x; px = Math.max(px, MIN); this.font(px, o.w, o.m); c.textAlign = o.a || 'left'; c.textBaseline = 'alphabetic';
    if (o.sh !== 0) {
      c.lineJoin = 'round'; c.lineWidth = clamp(px * 0.16, 2.6, 4.6 * Math.max(1, this.k)); c.strokeStyle = 'rgba(8,16,24,.62)'; if (!this.touch) { c.shadowColor = 'rgba(8,16,24,.7)'; c.shadowBlur = 5 * this.k * this.d; }
      c.strokeText(s, x, y); c.shadowBlur = 0; c.shadowColor = 'transparent';
    }
    c.fillStyle = o.c || '#fff'; c.fillText(s, x, y); return c.measureText(s).width;
  }
  // a phone draws outlined letters slowly, so words that stay the same for a few frames are kept as small pictures
  stamp(s, x, y, px, o) {
    px = Math.max(px, MIN); const id = `${s}|${px}|${o.w}|${o.c}|${o.sh}|${o.m || ''}`, c = this.x; let e = this.txt.get(id); if (!e) this.txt.set(id, (e = { n: 0 })); e.n++; e.at = this.n;
    if (e.n < 5) { this.plain = 1; const w = this.text(s, x, y, px, o); this.plain = 0; return w; }
    if (!e.cv) {
      this.font(px, o.w, o.m); const p = 4, d = this.d, w = (e.w = c.measureText(s).width), v = (e.cv = document.createElement('canvas')), g = v.getContext('2d'); e.up = px + p; e.p = p;
      v.width = Math.ceil((w + 2 * p) * d); v.height = Math.ceil((px * 1.32 + 2 * p) * d); g.setTransform(d, 0, 0, d, 0, 0); this.x = g; this.plain = 1; this.text(s, p, e.up, px, { ...o, a: 'left' }); this.plain = 0; this.x = c;
    }
    const l = x - (o.a === 'center' ? e.w / 2 : o.a === 'right' ? e.w : 0) - e.p, at = (v) => Math.round(v * this.d) / this.d; c.drawImage(e.cv, at(l), at(y - e.up), e.cv.width / this.d, e.cv.height / this.d); return e.w;
  }
  wrap(s, w, px, wt = 500) {
    const c = this.x, o = []; this.font(px, wt); let l = '';
    for (const q of s.split(' ')) { const n = l ? l + ' ' + q : q; if (c.measureText(n).width > w && l) { o.push(l); l = q; } else l = n; }
    if (l) o.push(l); return o;
  }
  // the largest size up to px at which one line fits
  fit(s, w, px, wt) { this.font(px, wt); const m = this.x.measureText(s).width; return m > w ? Math.max(MIN, (px * w) / m) : px; }
  // a light line with a dark one under it
  line(col, w) { const c = this.x; c.strokeStyle = 'rgba(8,16,24,.5)'; c.lineWidth = w + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  bar(x, y, w, h, f, col) { const c = this.x; c.fillStyle = WELL; c.fillRect(x - 1, y - 1, w + 2, h + 2); if (f > 0) { c.fillStyle = col; c.fillRect(x, y, w * f, h); } }
  key(s, x, y, px) {
    const c = this.x; px = Math.max(px, MIN); this.font(px, 600); const w = Math.max(px * 1.5, c.measureText(s).width + px * 0.8);
    c.beginPath(); if (c.roundRect) c.roundRect(x, y - px * 1.1, w, px * 1.5, px * 0.22); else c.rect(x, y - px * 1.1, w, px * 1.5);
    this.line('rgba(8,16,24,.3)', 1); c.fillStyle = '#fff'; c.fill(); this.text(s, x + w / 2, y, px, { a: 'center', c: INK, w: 600, sh: 0 }); return w;
  }
  dia(c, x, y, r, a) { c.globalAlpha = a; c.fillStyle = AMB; c.strokeStyle = 'rgba(10,20,30,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill(); c.stroke(); c.globalAlpha = 1; }
  // from the world to the screen, bent the same way as the chest camera lens
  project(x, y, z) {
    const v = (this.v ||= this.G.view.position.clone()).set(x, y, z).project(this.G.view), f = v.z < 1 && v.z > -1, q = (this.uq ||= { x: 0, y: 0 }); q.x = v.x / 2; q.y = v.y / 2; if (this.G.pipe.lens.body > 0.01) unbend(q.x, q.y, this.W / this.H, q);
    return { x: (q.x + 0.5) * this.W, y: (0.5 - q.y) * this.H, f };
  }

  // where things go
  layout(k) {
    if (this.touch) return this.thumbs(k); const W = this.W, H = this.H, tall = W < H, M = 34 * k, w = 250 * k;
    const L = { tall, M, R: M, w, cx: W / 2, sub: Math.min(620 * k, W * (W < 640 ? 0.86 : 0.62)), base: H - 46 * k, meter: [M, H - M] };
    // compass: middle, half width, height
    L.cw = Math.min(210 * k, W * (tall ? 0.36 : 0.2)); L.cc = W / 2; L.cy = M - 6 * k; L.left = tall ? L.cy + 46 * k : M; L.right = M;
    return L;
  }
  // On a phone the thumbs own the lower corners and a row of buttons the top right. input.js says exactly where, notches included
  thumbs(k) {
    const W = this.W, H = this.H, { b, stick, bar, pad, safe } = this.G.input.pads, [, sr, sb, sl] = safe, tall = W < H, M = sl + 14, R = sr + 14, ring = stick.y - stick.r, L = { touch: true, tall, M, R }; void b;
    if (tall) {
      L.cc = L.cx = (sl + W - sr) / 2; L.cw = (W - sl - sr) * 0.38; L.cy = bar.y1 + 20; L.left = L.right = L.cy + 48 * k; L.sub = W - M - R;
      // the solar cell sits over the left thumb, next to the buttons, and the subtitles over both
      L.w = Math.min(190 * k, pad.x - 10 - M); L.meter = [M, ring - 12]; L.base = Math.min(pad.y, ring - 12 - 40 * k) - 16; L.col = [W - R, L.right + 8 * k]; L.box = [M + 14, L.left + 92 * k, W - R - 14, L.base - 44 * k];
    } else {
      const x0 = stick.x + stick.r + 12, x1 = pad.x - 12, end = bar.x - 14, room = pad.y - bar.y1 >= 60; L.cx = (x0 + x1) / 2; L.sub = x1 - x0; L.w = Math.min(220 * k, L.sub); L.meter = [L.cx - L.w / 2, H - sb - 12]; L.base = L.meter[1] - 52 * k;
      L.cw = clamp((end - M) * 0.22, 48, 170); L.cc = Math.min(W / 2, end - L.cw); L.cy = safe[0] + 24; L.left = safe[0] + 24; L.right = L.cy + 40 * k;
      // ammo, height and speed: over the right thumb if there is room, otherwise beside it
      L.col = [room ? W - R : x1, bar.y1 + (room ? 28 : 8) * k]; L.low = room ? 0 : L.col[1] + 46 * k; L.box = [M + 14, bar.y1 + 20, x1 - 10, Math.min(ring, L.base) - 10];
    }
    return L;
  }

  draw(dt) {
    const c = this.x, G = this.G, W = this.W, H = this.H; this.touch = !!(G.input?.touch && G.input.pads); this.k = this.touch ? clamp(Math.min(W, H) / 470, 0.77, 1.1) : this.k0; const k = this.k * this.scale; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H);
    if (G.mode === 'menu' || G.ui?.open) return;
    if (!(++this.n % 90)) for (const [id, e] of this.txt) if (e.at < this.n - 60) this.txt.delete(id);
    if (this.map) { this.drawMap(c, W, H, k); return; }
    if (G.gangs?.cam) { const h = H * 0.1 * Math.min(1, G.gangs.cam.t * 5); c.fillStyle = '#000'; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h); return; }
    const L = (this.L = this.layout(k)), P = G.player; L.car = P.state === 'drive' ? G.drive?.car || { v: 0 } : null; L.flying = P.state === 'suit' || P.state === 'chute' || (P.state === 'air' && P.peak - P.p.y > 6);
    if (G.cam.position.y < SEA && P.state === 'swim') { c.fillStyle = 'rgba(8,46,62,.72)'; c.fillRect(0, 0, W, H); }
    if (this.off) { this.barks = []; this.corner(c, W, k, L, true); return; }
    this.rush(c, W, H, k); this.dusk(c, W, H, k); L.hint = this.hint(L, dt, k); this.marker(c, W, H, k, L); if (!P.dead) { this.drawBarks(c, dt, k); this.cross(c, W, H, k, dt); } G.race.draw(this, c, W, H, k, L); G.derby.draw(this, c, W, H, k, L);
    this.power(c, k, L, dt); this.mini(c, H, k, L, dt);
    // on a phone the words in the middle come first, because they decide what else there is room for
    if (L.touch) { this.mid(c, W, H, k, L, dt); this.top(c, W, k, L); const y = this.corner(c, W, k, L); if (L.car) this.dash(W, H, k, L, y); else if (L.flying) this.fly(W, H, k, L, y); else { this.ammo(W, H, k, L, y); this.pace(W, H, k, L, y); } this.tell(L, k); return; }
    this.top(c, W, k, L); this.corner(c, W, k, L); if (L.car) this.dash(W, H, k, L); else { this.ammo(W, H, k, L); this.pace(W, H, k, L); } this.mid(c, W, H, k, L, dt); if (L.flying) this.fly(W, H, k, L); this.tell(L, k);
  }

  // ---- speed: hardly visible streaks that fly outwards past the sides of the picture, when you sprint and when you fall
  rush(c, W, H, k) {
    const G = this.G, P = G.player, a = P.dead || P.state === 'drive' || G.set.motion === 0 ? 0 : Math.max(smooth(3.6, 7.5, P.speed) * (P.state === 'ground' || P.state === 'air' || P.state === 'wall' ? 0.9 : 0), P.state === 'air' || P.state === 'suit' ? smooth(9, 26, -P.v.y) : 0); this.rushA = damp(this.rushA || 0, a, 6, 1 / 60); if (this.rushA < 0.03) return;
    const R = Math.hypot(W, H) / 2; c.lineCap = 'round'; for (let i = 0; i < 44; i++) { const h = (n) => { const v = Math.sin(i * 12.99 + n * 78.2) * 43758.5; return v - Math.floor(v); }, u = G.time * (1.5 + h(1)) + h(2), t = u - Math.floor(u), g = Math.floor(u) * 2.4 + i * 2.399, x = Math.cos(g), y = Math.sin(g) * 0.8; if (Math.abs(x) < 0.45) continue; const d = R * (0.56 + 0.42 * t), l = R * (0.035 + 0.06 * t); c.globalAlpha = this.rushA * 0.11 * Math.sin(t * PI); c.beginPath(); c.moveTo(W / 2 + x * d, H / 2 + y * d); c.lineTo(W / 2 + x * (d + l), H / 2 + y * (d + l)); this.line('#fff', (0.8 + 0.8 * h(3)) * k); } c.globalAlpha = 1; c.lineCap = 'butt';
  }
  // ---- slow motion: the edges darken and a small dial runs as slowly as the world does
  dusk(c, W, H, k) {
    const G = this.G, a = clamp((1 - (G.slow ?? 1)) / 0.55); if (a < 0.02 || G.paused) return;
    if (!this.dark) { const v = (this.dark = document.createElement('canvas')); v.width = v.height = 96; const g = v.getContext('2d'), q = g.createRadialGradient(48, 48, 22, 48, 48, 68); q.addColorStop(0, 'rgba(8,16,26,0)'); q.addColorStop(0.55, 'rgba(8,16,26,.16)'); q.addColorStop(1, 'rgba(8,16,26,.52)'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); }
    c.globalAlpha = a; c.drawImage(this.dark, 0, 0, W, H);
    const x = W / 2, y = H / 2 + 52 * k, r = 9 * k, t = (G.time * 2 * PI) / 2 - PI / 2; c.beginPath(); c.arc(x, y, r, 0, 7); this.line('#fff', 1.6 * k); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * r * 0.72, y + Math.sin(t) * r * 0.72); this.line(AMB, 1.8 * k); c.globalAlpha = 1;
  }

  // ---- what you can do right here. Each hint goes away for good after it has been on the screen for a few seconds
  hint(L, dt, k) {
    const G = this.G, P = G.player, s = P.state, touch = L.touch, n = (a) => G.input?.name?.(a) || a, alt = G.alt ?? P.p.y, tap = touch ? 'Tap ' : ''; if (P.dead) return null;
    const once = (id, max, text) => { const t = this.seen[id] || 0; if (t >= max) return ''; this.seen[id] = t + dt; return text; }; let q = '', c = '#fff';
    if (this.earned) { if ((this.earned.t -= dt) <= 0) this.earned = null; else if (touch) return this.lines(this.earned.s, L, k, AMB); }
    if (G.gangs && G.time - G.gangs.shotAt < 1.5 && s === 'ground' && (q = once('dodge', 14, `${tap}${n('dive')} and a direction: dive out of the way`))) return this.lines(q, L, k, AMB);
    if (s === 'drive' && G.drive?.car?.t.fly) q = once('flycar', 12, touch ? `Hold ${n('jump')} to rise, ${n('down')} to sink` : `Hold ${n('jump')}: rise. Hold ${n('down')}: sink. ${n('use')}: get out, also in the air`); else if (s === 'drive') { const bike = G.drive?.car?.bike; q = once(bike ? 'bike' : 'drive', 9, touch ? (bike ? 'The stick rides and steers' : 'The stick steers and drives') : bike ? `${n('use')}: get off. ${n('jump')}: jump clear. ${n('cam')}: view` : `${n('use')}: get out. ${n('jump')}: handbrake. ${n('cam')}: view`); }
    else if (s === 'ladder') q = once('ladder', 9, touch ? 'The stick climbs. Hold Slide to go down fast' : `${n('jump')}: let go. Hold ${n('down')}: slide down`);
    else if (s === 'suit') { const low = alt < 45; if (low) c = AMB; q = low || touch ? `${tap}${n('jump')}: open the parachute` : `Look down for speed, up to glide. ${n('jump')}: parachute`; }
    else if (s === 'chute') q = once('chute', 9, touch ? 'The stick steers. Pull it back to brake' : `Pull back to brake. ${n('chute')}: cut it`);
    else if (P.power === 'jet' && (q = once('jet', 9, `Hold ${n('jump')} in the air to fly`))); // said first, the wing can wait
    else if (s === 'air' && P.halo > 0.5) { if (alt < 90) { c = AMB; q = `${tap}${n('chute')}: open the parachute now`; } else q = `HALO jump. Lean forward to track, open the parachute below 90 m. ${tap}${n('glide')}: wingsuit`; }
    else if (s === 'air' && P.dive > 0.4) { if (alt > 24) { c = AMB; q = `${tap}${n('glide')}: open the wingsuit`; } else if (alt > 5) q = `Tap ${n('down')} just before you land${touch ? '' : ' to roll'}`; }
    else if (L.flying) { if (alt > 8) { if (alt < 45) c = AMB; q = `${tap}${n('glide')}: open the wingsuit${!touch && alt > DIVE ? `. ${n('dive')}: dive` : ''}`; } }
    else if (s === 'ground') {
      const p = P.p, by = (a, r) => a && a.find((o) => Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r && Math.abs((o.y ?? o.y0) - p.y) < 2.5);
      if ((this.lookT = (this.lookT || 0) - dt) <= 0) { this.lookT = 0.2; this.spot = by(G.city?.pads, 7) ? 'pad' : G.city?.laddersNear?.(p.x, p.z, (l) => Math.hypot(l.x - p.x, l.z - p.z) < 3.2 && l.y1 - p.y > 2 && p.y > l.y0 - 1) ? 'rungs' : ''; }
      if (this.spot === 'pad') q = once('pad', 9, touch ? `Step on the pad. Hold ${n('jump')} to go higher` : `Step on the pad. Hold ${n('jump')} to go all the way up`);
      else if (this.spot === 'rungs') q = once('rungs', 9, 'Walk into the ladder to climb');
      else if (P.skid > 0.3) q = once('wet', 5, 'Wet ground. Leave more room to stop');
    }
    return q ? this.lines(q, L, k, c) : null;
  }
  lines(s, L, k, c) { const px = 18 * k; return { q: L.touch ? this.wrap(s, L.sub, px) : [s], px, c }; }
  // the hint sits lowest in the middle. mid() has already left room for it
  tell(L, k) { const h = L.hint; if (h) h.q.forEach((s, i) => this.text(s, L.cx, L.tip - (h.q.length - 1 - i) * 21 * k, h.px, { a: 'center', c: h.c })); }

  // ---- in the middle: crosshair, wall run timer, hit marks
  cross(c, W, H, k, dt) {
    const G = this.G, P = G.player, a = G.arms, q = G.aimPoint, gun = a.cur && !a.busy, chest = G.pipe.lens.body > 0.5; this.hm -= dt; if (P.state === 'drive') return; let x = W / 2, y = H / 2;
    if (G.pipe.lens.body > 0.05 && q) { const p = this.project(q.x, q.y, q.z); if (p.f) { x = p.x; y = p.y; } }
    const spokes = (dirs, from, to) => { c.beginPath(); for (const [u, v] of dirs) { c.moveTo(x + u * from, y + v * from); c.lineTo(x + u * to, y + v * to); } };
    c.lineCap = 'round';
    if (gun && (a.ads < 0.6 || chest)) { const s = (6 + (a.spread ?? GUNS[a.cur].spread) * 330 + a.kick * 5) * k; spokes([[1, 0], [-1, 0], [0, 1], [0, -1]], s, s + 6 * k); this.line('#fff', 1.7 * k); }
    if (a.ads < 0.7 || !gun || chest) { c.beginPath(); c.arc(x, y, 1.9 * k, 0, 7); this.line('#fff', 1); c.fillStyle = '#fff'; c.fill(); }
    if (G.hook.have && G.hook.near) { c.beginPath(); for (const s of [0, 1, 2]) { const a = s * 2.094 + PI / 2; c.moveTo(x + Math.cos(a - 0.36) * 12 * k, y + Math.sin(a - 0.36) * 12 * k); c.arc(x, y, 12 * k, a - 0.36, a + 0.36); } this.line(AMB, 2 * k); } // the grappling hook would hold here
    if (P.state === 'wall') { const f = clamp(1 - P.t / 2); c.beginPath(); c.arc(x, y, 17 * k, -PI / 2, -PI / 2 + f * 2 * PI); this.line(f < 0.3 ? AMB : '#fff', 2.6 * k); }
    if (this.hm > 0) { spokes([[1, 1], [-1, 1], [1, -1], [-1, -1]], 7 * k, (this.how === 'kill' ? 17 : 13) * k); this.line(this.how === 'head' || this.how === 'kill' ? AMB : '#fff', 2 * k); }
    c.lineCap = 'butt';
  }

  // ---- solar cell, with health above it only after you have been hurt
  power(c, k, L, dt) {
    const G = this.G, P = G.player, on = P.power, [x, y] = L.meter, w = L.w, h = 9 * k, n = 10, g = 3 * k; this.sh = damp(this.sh, on ? P.powerT / G.POWER_T : G.meter, 8, dt);
    for (let i = 0; i < n; i++) this.bar(x + (i * (w + g)) / n, y - h, (w + g) / n - g, h, clamp(this.sh * n - i), on || G.meter > 0.995 ? AMB : G.sunOn ? '#ffd48a' : '#eef4f8');
    const ty = y - h - 9 * k;
    if (on && w < 150) { const s = `${POWER[on] || 'Power'} ${Math.ceil(P.powerT)} s`; this.text(s, x, ty, this.fit(s, w, 23 * k, 600), { w: 600, c: AMB }); }
    else if (on) { this.text(POWER[on] || 'Power', x, ty, 23 * k, { w: 600, c: AMB }); this.text(Math.ceil(P.powerT) + ' s', x + w, ty, 19 * k, { a: 'right', w: 600, c: AMB }); }
    else { this.text(G.meter.toFixed(2) + ' of 1 mile', x, ty, (L.touch ? 17 : 19) * k); if (w > 150) this.text(G.sunOn ? 'Sun charging' : G.day.night > 0.6 ? 'On foot' : 'In shade', x + w, ty, 16 * k, { a: 'right', c: G.sunOn ? '#ffd48a' : SOFT }); }
    if (P.hp < 99.5) { const hy = ty - 32 * k; this.bar(x, hy, w, 5 * k, clamp(P.hp / 100), P.hp < 35 ? '#ff6a55' : '#fff'); this.text('Health', x, hy - 7 * k, 15 * k); L.hurt = hy - 7 * k - 22; }
  }
  // rounds in the gun, large, and in the pocket, small
  ammo(W, H, k, L, y) {
    const a = this.G.arms, g = GUNS[a.cur], t = L.touch, x = t ? L.col[0] : W - L.M, by = H - L.M; if (this.earned && !t) this.text(this.earned.s, x, by - (g ? 122 : 56) * k, 17 * k, { a: 'right', c: AMB, w: 600 }); if (!g) return;
    y = t ? y + 22 * k : by; const n = a.ammo[a.cur], rest = a.rest[a.cur], low = n <= Math.ceil(g.mag * 0.2), busy = a.rel > 0, name = this.G.input?.name?.('reload') || 'R';
    const w = this.text(t ? ` / ${rest}` : `  ${rest} in pocket`, x, y, (t ? 21 : 19) * k, { a: 'right', c: SOFT }); this.text(String(n), x - w - 2 * k, y, (t ? 32 : 42) * k, { a: 'right', w: 600, c: low ? AMB : '#fff' });
    if (busy) this.bar(x - 74 * k, y + 8 * k, 74 * k, 3 * k, clamp(1 - a.rel / (a.relT || g.reload || 1)), AMB);
    if (L.low) return; const dry = !n && !busy, say = dry ? (rest ? (t ? 'Empty' : `Empty. ${name}: reload`) : 'No rounds left') : g.name; this.text(say, x, t ? y + (busy ? 29 : 23) * k : y - 42 * k, 18 * k, { a: 'right', c: dry ? AMB : '#fff' });
  }
  // on foot: how fast you go, above the weapon, and a line that is the burst you have left, or how far it has recovered
  pace(W, H, k, L, y) {
    const P = this.G.player, t = L.touch, g = this.G.arms.cur; if ((t && L.flying) || P.dead) return; const x = t ? L.col[0] : W - L.M, by = t ? y + (g ? (L.low ? 52 : 74) : 22) * k : H - L.M - (g ? 70 : 0) * k, on = P.agT > 0, v = Math.hypot(P.v.x, P.v.z, P.state === 'ground' ? 0 : P.v.y) * 3.6;
    const w = this.text(' km/h', x, by, (t ? 15 : 18) * k, { a: 'right', c: SOFT }); this.text(String(Math.round(v)), x - w, by, (t ? 26 : 36) * k, { a: 'right', w: 600, c: P.gear > 1 ? AMB : '#fff' });
    if (on || P.agCd > 0) this.bar(x - 74 * k, by + 7 * k, 74 * k, 3 * k, clamp(on ? P.agT / K.agileT : 1 - P.agCd / K.agileCd), on ? AMB : '#fff');
  }
  // in a car the speed takes that place
  dash(W, H, k, L, y) {
    const t = L.touch, x = t ? L.col[0] : W - L.M, v = Math.round(Math.abs(L.car.v || 0) * 3.6); y = t ? y + 22 * k : H - L.M;
    if (!t) this.text(`${this.G.input?.name?.('cam')}: ${this.G.set.chase === false ? 'view from behind' : 'first person view'}`, x, y - 54 * k, 15 * k, { a: 'right', c: SOFT });
    const w = this.text(' km/h', x, y, (t ? 17 : 20) * k, { a: 'right', c: SOFT }); const u = this.text(String(v), x - w, y, (t ? 32 : 46) * k, { a: 'right', w: 600 }), b = L.car.box; if (!b) return;
    // the gear in a ring, and a thin line that fills as the engine nears the next change. The ring flares when it comes
    const c = this.x, p = b.pulse, r = (t ? 14 : 18) * k, px = t ? 17 : 22, gx = x - w - u - r - (t ? 11 : 14) * k, gy = y - (t ? 11 : 16) * k, hot = b.dir > 0 ? '#6cc4ff' : AMB; c.lineWidth = (1.6 + 1.6 * p) * k; c.strokeStyle = p > 0.03 ? hot : 'rgba(255,255,255,.6)'; if (p > 0.03) { c.globalAlpha = 0.28 * p; c.fillStyle = hot; c.beginPath(); c.arc(gx, gy, r * (1.15 + 0.35 * p), 0, 7); c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(gx, gy, r, 0, 7); c.stroke();
    this.text(b.name === 'P' && L.car.bike ? 'N' : b.name, gx, gy + px * 0.36 * k, px * k, { a: 'center', w: 600 });
    const n = 10, x0 = gx - r, W0 = x - x0, s = W0 / n, by = y + (t ? 7 : 10) * k; for (let i = 0; i < n; i++) { const on = b.fill * n > i || p > 0.15; c.fillStyle = on ? (i < 5 ? '#63e08c' : i < 7 ? AMB : i < 9 ? '#ff5a4a' : '#5aa9ff') : 'rgba(255,255,255,.22)'; c.fillRect(x0 + i * s, by, s - 2 * k, 3 * k); }
  }

  // ---- top: compass, objective
  top(c, W, k, L) {
    const G = this.G, P = G.player, m = G.missions, s = m.st, hd = -P.yaw, cx = L.cc, cam = G.pipe.lens.body > 0.4, cw = L.cw, y = L.cy, t = m.target();
    for (let i = 0; i < 24; i++) {
      const d = wrap((i * PI) / 12 - hd); if (Math.abs(d) > 0.95) continue; const px = cx + (d / 0.95) * cw; c.globalAlpha = 1 - (Math.abs(d) / 0.95) ** 3;
      if (i % 6 === 0) this.text(['N', 'E', 'S', 'W'][i / 6], px, y + 8 * k, 19 * k, { a: 'center', w: 600 });
      else { c.beginPath(); c.moveTo(px, y - k); c.lineTo(px, y + (i % 3 ? 4 : 8) * k); this.line('#fff', 1.5 * k); }
    }
    c.globalAlpha = 1;
    if (t) { const d = wrap(Math.atan2(t.x - P.p.x, -(t.z - P.p.z)) - hd), px = cx + clamp(d / 0.95, -1, 1) * cw; c.beginPath(); c.moveTo(px, y + 14 * k); c.lineTo(px - 6 * k, y + 23 * k); c.lineTo(px + 6 * k, y + 23 * k); c.closePath(); this.line(AMB, 1); c.fillStyle = AMB; c.fill(); }
    if (!s) return;
    // on a phone a title says the same thing larger, and the body camera stamp needs its corner
    if (L.touch && this.ttl) return; const M = L.M, y0 = L.left, w = L.tall ? W - M - L.R - (cam ? Math.max(MIN, (L.touch ? 14 : 15) * k) * 12.6 : 110 * k) : Math.min(330 * k, cx - cw - M - 16); this.text(m.cur.name, M, y0 + 4 * k, 17 * k, { c: SOFT });
    const lines = this.wrap(s.text + (s.n > 1 ? `  ${m.k}\u00a0/\u00a0${s.n}` : s.t === 'rings' ? `  ${m.k}\u00a0/\u00a0${s.path.length}` : ''), w, 26 * k, 600);
    if (L.touch && this.words && this.words.y0 < y0 + (36 + lines.length * 29) * k && this.words.x - this.words.w < M + w) return;
    lines.forEach((q, i) => this.text(q, M, y0 + (32 + i * 29) * k, 26 * k, { w: 600 }));
    const yy = y0 + (28 + lines.length * 29) * k; let x = M;
    if (m.lim > 0) x += this.text(clock(m.lim), x, yy, 18 * k, { c: m.lim < 30 ? '#ff8a74' : '#fff', w: 600 }) + 14 * k;
    if (t) { const dy = Math.round(t.y - P.p.y); this.text(`${Math.round(Math.hypot(t.x - P.p.x, t.y - P.p.y, t.z - P.p.z))} m${Math.abs(dy) > 5 ? `, ${Math.abs(dy)} m ${dy > 0 ? 'up' : 'down'}` : ''}`, x, yy, 18 * k, { c: AMB, w: 600 }); }
  }
  // top right: the clock, or the body camera stamp. Returns where the next line can go
  corner(c, W, k, L, camOnly) {
    if (L.touch) return this.stampCam(c, k, L, camOnly); const G = this.G, x = W - L.M, t = G.day.h, hh = Math.floor(t), mm = (t - hh) * 60, ss = Math.floor((mm % 1) * 60), hm = `${two(hh)}:${two(Math.floor(mm))}`; let y = L.right + 8 * k;
    if (G.pipe.lens.body > 0.4) {
      const px = 15 * k, h = 19 * k; this.rec(c, x, y, px, k); y += h; this.text(`${this.date()}  unit ${G.sex === 'isa' ? '07' : '04'}`, x, y, px, { a: 'right', m: 1 }); y += h; this.cell(c, x, y, px, k);
    } else if (!camOnly) { this.text(hm, x, y, 20 * k, { a: 'right' }); const w = sky(G.wx); if (w) { y += 21 * k; this.text(w, x, y, 16 * k, { a: 'right', c: SOFT }); } }
    if (G.fps && this.showFps && !camOnly) { y += 24 * k; this.text(`${Math.round(G.fps)} fps`, x, y, 15 * k, { a: 'right' }); }
    return y;
  }

  // the stamp the chest camera puts on its footage: a red dot and the clock, date and unit, make, signal and battery
  date() { const h = this.G.day.h; if (this.lastH !== undefined && h < this.lastH - 12) this.days = (this.days || 0) + 1; this.lastH = h; const n = 13 + (this.days || 0); return `2061-${two(3 + Math.floor(n / 31))}-${two((n % 31) + 1)}`; }
  rec(c, x, y, px, k, a = 'right') { const t = this.G.day.h, m = (t % 1) * 60, w = this.text(`REC ${two(Math.floor(t))}:${two(Math.floor(m))}:${two(Math.floor((m % 1) * 60))}`, x, y, px, { a, m: 1, w: 600 }); if (this.G.time % 1.6 < 1.05) { c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(x - (a === 'right' ? w : w / 2) - 9 * k, y - Math.max(px, MIN) * 0.33, 4.4 * k, 0, 7); c.fill(); } }
  cell(c, x, y, px, k) {
    const h = px * 0.62, w = h * 1.9, l = clamp(0.86 - this.G.time / 9000, 0.12, 1), bx = x - w - 2 * k, by = y - h; c.beginPath(); c.rect(bx, by, w, h); this.line('#fff', 1.2 * k); c.fillStyle = '#fff'; c.fillRect(bx + w + k, by + h * 0.3, 1.8 * k, h * 0.4); c.fillStyle = l < 0.2 ? '#ff4a3a' : '#fff'; c.fillRect(bx + 2 * k, by + 2 * k, (w - 4 * k) * l, h - 4 * k);
    const on = this.G.indoor ? 2 : 4, sx = bx - 25 * k; for (let i = 0; i < 4; i++) { const q = h * (0.34 + 0.22 * i); c.globalAlpha = i < on ? 1 : 0.35; c.fillStyle = 'rgba(8,16,24,.5)'; c.fillRect(sx + i * 4.6 * k - 1, y - q - 1, 3 * k + 2, q + 2); c.fillStyle = '#fff'; c.fillRect(sx + i * 4.6 * k, y - q, 3 * k, q); } c.globalAlpha = 1; this.text(DEVICE, sx - 9 * k, y, px, { a: 'right', m: 1 });
  }

  // the same on a phone, where the clock is on a button
  stampCam(c, k, L, camOnly) {
    const G = this.G, t = G.day.h, mm = (t % 1) * 60, o = { a: L.tall ? 'right' : 'center' }, x = L.tall ? L.col[0] : L.cc; let y = L.tall ? L.col[1] : L.cy + 44 * k;
    if (G.pipe.lens.body > 0.4) {
      const px = 14 * k; this.rec(c, x, y, px, k, o.a); y += Math.max(px, MIN) * 1.3; this.text(`${this.date()}  unit ${G.sex === 'isa' ? '07' : '04'}`, x, y, px, { ...o, m: 1 }); y += 24 * k;
    } else if (!camOnly && sky(G.wx)) { this.text(sky(G.wx), x, y, 15 * k, { ...o, c: SOFT }); y += 20 * k; }
    if (G.fps && this.showFps && !camOnly) { this.text(`${Math.round(G.fps)} fps`, x, y, 15 * k, o); y += 24 * k; }
    return L.tall ? y : L.col[1];
  }

  // ---- where to go
  marker(c, W, H, k, L) {
    this.G.ways.forEach((w, i) => this.flag(c, W, H, k, L, w, i + 1));
    const m = this.G.missions, t = m.target(), P = this.G.player.p;
    if (m.st?.t === 'cars') { for (const q of m.marked) { if (m.tagged.has(q)) continue; const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > 190) continue; const p = this.project(q.x, 2.4, q.z); if (p.f) this.dia(c, p.x, p.y, 6 * k, clamp(1.3 - d / 190)); } return; }
    if (t) this.flag(c, W, H, k, L, t);
  }
  // one place to go to. n: the number of a waypoint; only the first of those is shown when it is out of sight
  flag(c, W, H, k, L, t, n) {
    const P = this.G.player.p, p = this.project(t.x, t.y + (t.foe ? 1 : 1.6), t.z); let { x, y } = p; if (!p.f) { x = W - x; y = H; }
    // out of sight: slide it to the edge of a frame that leaves the words and the thumbs alone
    const side = 70 * k, up = 120 * k, down = 110 * k, B = L.box, cy = B ? (B[1] + B[3]) / 2 : (up + H - down) / 2, dx = x - W / 2, dy = y - cy;
    const s = B ? Math.min((dx > 0 ? B[2] - W / 2 : W / 2 - B[0]) / Math.abs(dx || 1), (B[3] - B[1]) / 2 / Math.abs(dy || 1)) : Math.min((W / 2 - side) / Math.abs(dx || 1), (H - down - up) / 2 / Math.abs(dy || 1)), out = !p.f || (B ? s < 1 : x < side || x > W - side || y < 40 * k || y > H - 70 * k);
    if (out && n > 1) return; if (out && (!p.f || s < 1)) { x = W / 2 + dx * s; y = cy + dy * s; }
    // never across a subtitle or a prompt. The distance is in the corner as well
    const q = this.words, busy = (L.touch && this.ttl) || q && Math.abs(x - q.x) < q.w && y > q.y0 - 34 * k && y < q.y1 + 12 * k; n ? this.dot(c, x, y, k, n, busy ? 0.4 : 1) : this.dia(c, x, y, 8 * k, busy ? 0.4 : 1);
    const d = Math.hypot(t.x - P.x, t.y - P.y, t.z - P.z); if (d > 6 && !busy) this.text(Math.round(d) + ' m', x, y + 25 * k, 16 * k, { a: 'center', w: 600 });
  }
  // what people in the street say, kept inside the picture
  drawBarks(c, dt, k) {
    const P = this.G.player.p; this.barks = this.barks.filter((b) => (b.t -= dt) > 0);
    for (const b of this.barks) {
      const q = b.h.pos, p = this.project(q.x, q.y + (b.h.rig ? 2.02 : 0.6), q.z), d = Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z); if (!p.f || d > 60 || p.x < 0 || p.x > this.W) continue;
      const px = Math.max(MIN, clamp(24 - d * 0.35, 15, 21) * k), L = this.wrap(b.text, 260 * k, px), w = Math.max(...L.map((l) => this.x.measureText(l).width)) / 2 + 10, x = clamp(p.x, w, this.W - w), y = Math.max(p.y, (L.length + 0.4) * px * 1.15);
      c.globalAlpha = clamp(b.t * 4) * clamp((b.T - b.t) * 6); L.forEach((l, i) => this.text(l, x, y - (L.length - 1 - i) * px * 1.15, px, { a: 'center' })); c.globalAlpha = 1;
    }
  }

  // ---- words in the middle: subtitles, prompt, titles, short notes
  mid(c, W, H, k, L, dt) {
    const G = this.G, I = G.input, say = (s) => I?.words?.(s) ?? s; if (this.rad && !(L.touch && !L.tall && this.ttl)) { this.rad.t -= dt; if (this.rad.t <= 0) this.air(this.queue.shift() || null); }
    let y = L.touch ? L.base : H - 92 * k; if (L.hurt && L.touch) y = Math.min(y, L.hurt); L.tip = L.touch ? y : L.base; if (L.touch && L.hint) y -= (5 + 21 * L.hint.q.length) * k;
    // a phone on its side has room only between the thumbs
    const mx = L.touch ? L.cx : W / 2, lying = L.touch && !L.tall, wide = (a, b) => (lying ? L.sub : L.touch ? Math.min(a, L.sub) : Math.min(a, W * b));
    const band = (w, y0, y1) => { const b = this.words; this.words = b ? { x: L.cx, w: Math.max(b.w, w), y0: Math.min(b.y0, y0), y1: Math.max(b.y1, y1) } : { x: L.cx, w, y0, y1 }; }; this.words = null;
    if (this.rad && !(lying && this.ttl)) {
      const r = this.rad, px = Math.max(MIN + 1, 21 * k), q = this.wrap(say(r.s), L.sub, px); y -= (q.length - 1) * px * 1.25; c.globalAlpha = clamp(r.t * 3);
      this.text(r.who, L.cx, y - px * 1.35, 17 * k, { a: 'center', w: 600, c: AMB }); q.forEach((l, i) => this.text(l, L.cx, y + i * px * 1.25, px, { a: 'center' })); c.globalAlpha = 1; band(L.sub / 2 + 12, y - px * 2.4, y + q.length * px * 1.25); y -= px * 2.4;
    }
    const pr = G.prompt;
    // quiet: a hint or the button itself says it already
    if (pr && !G.player.dead && !pr.quiet) {
      // 'Hold E to copy' becomes the key itself and 'Hold to copy'
      const s = pr.text.replace(/^(Hold|Press) E to /, '$1 to '), name = pr.key || I?.name?.('use') || 'E', px = Math.max(MIN + 2, 20 * k), py = Math.min(H * 0.64, y - (pr.hold > 0 ? 34 : 22) * k); this.font(px, 600);
      const kw = Math.max(px * 1.5, c.measureText(name).width + px * 0.8), gap = 9 * k; this.font(px); const x = L.cx - (kw + gap + c.measureText(s).width) / 2;
      if (pr.hold > 0) this.bar(L.cx - 90 * k, py + 14 * k, 180 * k, 6 * k, clamp(pr.hold), AMB); this.text(s, x + this.key(name, x, py, px) + gap, py, px); band(L.cx - x + 12, py - px * 1.2, py + 24 * k);
    }
    let ty = H * (L.tall ? 0.3 : 0.34);
    if (this.ttl) {
      const t = this.ttl, px = this.fit(t.a, L.touch ? L.sub : W * 0.9, 58 * k, 600), q = this.wrap(say(t.b || ''), wide(560 * k, 0.8), 22 * k); t.t -= dt; c.globalAlpha = clamp(t.t * 1.5) * clamp((t.T - t.t) * 2.4);
      this.text(t.a, mx, ty, px, { a: 'center', w: 600 }); this.bar(mx - 34 * k, ty + 16 * k, 68 * k, 3 * k, 1, AMB); q.forEach((l, i) => this.text(l, mx, ty + (52 + i * 28) * k, 22 * k, { a: 'center' })); c.globalAlpha = 1;
      ty += (52 + q.length * 28 + 12) * k; if (t.t <= 0) this.ttl = null;
    }
    if (this.tst) {
      if (L.touch && L.tall && G.missions.st && !this.ttl) ty = Math.max(ty, L.left + 146 * k);
      if (L.low && !this.ttl) ty = Math.max(ty, L.low);
      const t = this.tst, q = this.wrap(say(t.s), wide(640 * k, 0.86), 24 * k, 600); t.t -= dt; c.globalAlpha = clamp(t.t * 3) * clamp((t.T - t.t) * 6);
      q.forEach((l, i) => this.text(l, mx, ty + i * 28 * k, 24 * k, { a: 'center', w: 600 })); c.globalAlpha = 1; if (t.t <= 0) this.tst = null;
    }
    if (G.player.dead) { const s = G.deadWhy || 'You fell'; this.text(s, mx, H * 0.48, this.fit(s, L.touch ? L.sub : W * 0.9, 40 * k, 600), { a: 'center', w: 600 }); }
  }

  // ---- in the air: speed and height
  fly(W, H, k, L, under) {
    const G = this.G, P = G.player, v = Math.hypot(P.v.x, P.v.y, P.v.z), alt = G.alt ?? P.p.y; // on a phone it takes the place of the ammo
    const x = L.touch ? L.col[0] : W - L.M, y = L.touch ? under + (L.low ? 22 : 12) * k : H * 0.5;
    this.text(Math.round(v * 3.6) + ' km/h', x, y, 26 * k, { a: 'right', w: 600 }); this.text(`${Math.round(alt)} m ${L.touch ? 'up' : 'above ground'}`, x, y + 25 * k, 18 * k, { a: 'right', c: alt < 45 && P.state === 'suit' ? AMB : '#fff' });
  }

  // the sheet that the round map and the screens in the cars lay under you, drawn once, with the line of the race on it. s: size of a metre
  ground(c, p, s, w) {
    const V = viewOf(p), Q = V.q; if (!V.plan) { const v = (V.plan = document.createElement('canvas')), n = (v.width = v.height = Math.ceil(V.span * Q)), g = v.getContext('2d'), x = this.x; this.x = g; this.plain = 1; this.chart(g, n, n, 1.1, Q, (u) => n / 2 + (u - V.x) * Q, (u) => n / 2 + (u - V.z) * Q, { cur: 1 }, V); this.plain = 0; this.x = x; } const n = V.plan.width;
    c.save(); c.scale(s / Q, s / Q); c.drawImage(V.plan, -n / 2 - (p.x - V.x) * Q, -n / 2 - (p.z - V.z) * Q); c.restore(); this.courses(c, (v) => (v - p.x) * s, (v) => (v - p.z) * s, w);
  }
  // the way of the race that is on: the racing line of the cars, or the legs between the points on foot. all: both courses on wheels, while nothing is on
  courses(c, X, Z, w, all) {
    const G = this.G, D = G.derby, R = G.race, L = D?.on ? [D.kind] : all && !R.on && !G.missions.cur ? Object.keys(TRACKS) : [], go = (P, col, shut, dash) => { c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(X(q.x), Z(q.z)) : c.moveTo(X(q.x), Z(q.z)))); if (shut) c.closePath(); c.setLineDash(dash || []); c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,17,.7)'; c.lineWidth = w * 1.9; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.setLineDash([]); };
    for (const k of L) if (!all || !this.hide.has('r' + k)) go(line(k), LINE[k], true); if (R.on && !R.city && !R.hunt && R.at?.[3]) { const [a, b, e, z] = R.at; for (const m of [b, e]) go([a, m, z], LINE.foot, false, [w * 3, w * 2]); }
  }
  // the screen in the middle of the dashboard (drive.js): the city turns under you, ahead is up
  gps(c, W, H, car) {
    const G = this.G, x = this.x, k = H / 188, s = 0.62 * k, y = H * 0.62, cs = Math.cos(car.a + Math.PI), sn = Math.sin(car.a + Math.PI), to = (o, r) => { const dx = (o.x - car.x) * s, dz = (o.z - car.z) * s, u = dx * cs - dz * sn, v = dx * sn + dz * cs, f = Math.min(1, (W / 2 - 14 * k) / (Math.abs(u) || 1), (v < 0 ? y - 14 * k : H - y - 34 * k) / (Math.abs(v) || 1)); return f < 1 && !r ? null : [W / 2 + u * f, y + v * f]; }; this.x = c; this.plain = 1;
    c.fillStyle = '#0b1a24'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, y); c.rotate(car.a + Math.PI); this.ground(c, car, s, 5 * k); c.restore();
    for (const o of this.rides()) { const q = to(o); if (q) this.mark(c, 'car', q[0], q[1], 0.9 * k); } for (const [o, col] of [...G.race.dots(), ...(G.derby?.dots() || [])]) { const q = to(o); if (q) { c.beginPath(); c.arc(q[0], q[1], 5 * k, 0, 7); c.fillStyle = col; c.fill(); } }
    const t = G.missions.target(), aim = t || G.ways[0]; if (t) this.dia(c, ...to(t, 1), 9 * k, 1); G.ways.forEach((w, i) => { const q = to(w, !i); if (q) this.dot(c, ...q, k, i + 1); });
    c.beginPath(); c.moveTo(W / 2, y - 14 * k); c.lineTo(W / 2 + 10 * k, y + 11 * k); c.lineTo(W / 2, y + 5 * k); c.lineTo(W / 2 - 10 * k, y + 11 * k); c.closePath(); c.fillStyle = '#ffb03a'; c.fill(); c.strokeStyle = '#0b1a24'; c.lineWidth = 2 * k; c.stroke();
    c.fillStyle = 'rgba(8,14,20,.82)'; c.fillRect(0, H - 30 * k, W, 30 * k); this.text(district(car.x, car.z), 12 * k, H - 9 * k, 20 * k, { sh: 0 }); this.text(aim ? `${Math.round(Math.hypot(aim.x - car.x, aim.z - car.z))} m` : 'NESW'[((Math.round((-car.a + Math.PI) / (Math.PI / 2)) % 4) + 4) % 4], W - 12 * k, H - 9 * k, 20 * k, { a: 'right', sh: 0, c: AMB }); this.x = x; this.plain = 0;
  }
  // ---- the round map in the corner: what lies ahead is up. The same sheet as the large map, drawn once
  mini(c, H, k, L, dt) {
    const G = this.G, P = G.player, p = P.p, t = L.touch, R = (t ? 44 : 84) * k, [mx, my] = L.meter, x = (t ? L.M : mx) + R, y = (t ? Math.min(my, G.input.pads.stick.y - G.input.pads.stick.r - 12) : my - 100 * k) - R - (t && L.tall ? 52 * k : 0), Q = 1.6;
    const far = (this.far = damp(this.far || 110, L.car || L.flying ? 190 : 110, 2, dt)), s = R / far, a = P.yaw, cs = Math.cos(a), sn = Math.sin(a), spot = (o, edge) => { const dx = (o.x - p.x) * s, dz = (o.z - p.z) * s, u = dx * cs - dz * sn, v = dx * sn + dz * cs, d = Math.hypot(u, v), m = R - 5 * k; if (d > m && !edge) return null; const f = d > m ? m / d : 1; return [x + u * f, y + v * f]; };
    c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = 'rgba(9,16,23,.8)'; c.fill(); c.clip(); c.globalAlpha = 0.92; c.translate(x, y); c.rotate(a); this.ground(c, p, s, 3.2 * k); c.restore();
    for (const o of this.rides()) { const q = spot(o); if (q) this.mark(c, 'car', q[0], q[1], 0.62 * k); }
    for (const f of G.foes?.list || []) { const q = !f.dead && (f.st === 'fight' || f.gang) && spot(f.h ? f.h.pos : f.p); if (q) { c.beginPath(); c.arc(q[0], q[1], 3.4 * k, 0, 7); c.fillStyle = '#ff5a4a'; c.fill(); } }
    for (const [o, col] of [...G.race.dots(), ...(G.derby?.dots() || [])]) { const q = spot(o); if (q) { c.beginPath(); c.arc(q[0], q[1], 4 * k, 0, 7); c.fillStyle = col; c.fill(); } }
    const m = G.missions, to = m.target(); if (to) this.dia(c, ...spot(to, 1), 6.5 * k, 1); else if (!m.cur) for (const q of m.list) { const at = spot(q.start); if (at) this.dia(c, ...at, 5 * k, 1); }
    G.ways.forEach((w, i) => { const q = spot(w, !i); if (q) this.dot(c, ...q, 0.72 * k, i + 1); });
    c.beginPath(); c.arc(x, y, R, 0, 7); this.line('rgba(255,255,255,.85)', 1.6 * k); const nn = spot({ x: p.x, z: p.z - 1e4 }, 1); c.beginPath(); c.arc(nn[0], nn[1], 8.5 * k, 0, 7); c.fillStyle = INK; c.fill(); this.text('N', nn[0], nn[1] + 4.6 * k, 13 * k, { a: 'center', w: 600, sh: 0 });
    c.beginPath(); c.moveTo(x, y - 9 * k); c.lineTo(x + 6.5 * k, y + 7 * k); c.lineTo(x, y + 3.5 * k); c.lineTo(x - 6.5 * k, y + 7 * k); c.closePath(); c.fillStyle = '#ff5a3c'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke();
    const where = district(p.x, p.z); if (where !== this.where && G.time > (this.whereT || 0)) { if (this.where && P.state !== 'air') { this.toast(where, 2.4); this.whereT = G.time + 6; } this.where = where; }
    if (!t) this.text(where, x + R + 10 * k, y + R - 4 * k, 16 * k, { c: SOFT });
  }
  // ---- the whole city on one sheet, taller roofs whiter. What stands still is drawn once and kept
  drawMap(c, W, H, k) {
    const G = this.G, P = G.player, m = G.missions, q = this.mapAt(W, H, k), V = (q.V = this.near || ALL), s = q.S / V.span, X = (v) => q.cx + (v - V.x) * s, Z = (v) => q.cy + (v - V.z) * s; if (this.at?.V !== V) this.tip = null; this.at = q;
    const id = [V.x, W, H, k, this.d, !!m.cur, G.input?.device, ...this.hide].join();
    if (this.sheet?.id !== id) {
      const v = document.createElement('canvas'); v.width = this.cv.width; v.height = this.cv.height; const g = v.getContext('2d'); g.setTransform(this.d, 0, 0, this.d, 0, 0);
      this.x = g; this.plain = 1; this.chart(g, W, H, k, s, X, Z, m, V); this.legend(g, W, H, k, q, m); this.plain = 0; this.x = c; this.sheet = { id, v };
    }
    c.drawImage(this.sheet.v, 0, 0, W, H); if (V !== FULL) this.courses(c, X, Z, (V === ALL ? 1.6 : 2.6) * k, true); if (!this.hide.has('car')) for (const o of this.rides()) if (Math.abs(o.x - V.x) < V.span / 2 && Math.abs(o.z - V.z) < V.span / 2) this.mark(c, 'car', X(o.x), Z(o.z), V === ALL ? 0.6 * k : k);
    const t = m.target(); if (t) this.dia(c, X(t.x), Z(t.z), 9 * k, 1); G.ways.forEach((w, i) => this.dot(c, X(w.x), Z(w.z), k, i + 1));
    if (!this.touch) { const o = (this.tip ||= { x: X(P.p.x), y: Z(P.p.z) }), r = 13 * k; c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(o.x + a * r * 0.35, o.y + b * r * 0.35); c.lineTo(o.x + a * r, o.y + b * r); } this.line('#fff', 2 * k); }
    c.save(); c.translate(X(P.p.x), Z(P.p.z)); c.rotate(-P.yaw); c.beginPath(); c.moveTo(0, -12 * k); c.lineTo(8 * k, 9 * k); c.lineTo(0, 4 * k); c.lineTo(-8 * k, 9 * k); c.closePath(); c.fillStyle = '#ff5a3c'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); c.restore();
  }
  dot(c, x, y, k, n, a = 1) { c.globalAlpha = a; c.beginPath(); c.arc(x, y, 10 * k, 0, 7); c.fillStyle = WAY; c.fill(); this.line(INK, 1.5 * k); this.text(String(n), x, y + 5 * k, 14 * k, { a: 'center', c: INK, sh: 0, w: 600 }); c.globalAlpha = 1; }
  // the cross on the map goes by (dx, dy), or to where a free mouse is. hit: set or take away a waypoint there
  // closer to where the cross is, or back to everything at one scale
  zoom(on) { const q = this.at, o = this.tip; if (!!this.near === on) return; const s = q && q.S / q.V.span, p = q && o ? { x: (o.x - q.cx) / s + q.V.x, z: (o.y - q.cy) / s + q.V.z } : this.G.player.p; this.near = on ? viewOf(p) : null; this.G.audio?.click(); }
  // a word beside the map was pressed: what it stands for goes, or comes back
  press(x, y) { const r = this.keys?.find((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h); if (!r) return false; if (r.key === 'zoom') this.zoom(!this.near); else { if (r.key === 'all') this.hide.clear(); else if (!this.hide.delete(r.key)) this.hide.add(r.key); this.G.audio?.click(); } return true; }
  aim(dx, dy, hit, free) { const o = this.tip, q = this.at; if (!o || !q) return; if (free) { o.x = free.x; o.y = free.y; } else { o.x += dx; o.y += dy; } const K = this.keys || [], lo = (k, v) => Math.min(v, ...K.map((r) => r[k])), hi = (k, l, v) => Math.max(v, ...K.map((r) => r[k] + r[l])); o.x = clamp(o.x, lo('x', q.cx - q.S / 2), hi('x', 'w', q.cx + q.S / 2)); o.y = clamp(o.y, lo('y', q.cy - q.S / 2), hi('y', 'h', q.cy + q.S / 2)); if (hit && !this.press(o.x, o.y)) this.way(o.x, o.y); }
  way(px, py) {
    if (this.press(px, py)) return; const q = this.at, L = this.G.ways; if (!q || Math.abs(px - q.cx) > q.S / 2 || Math.abs(py - q.cy) > q.S / 2) return; const s = q.S / q.V.span, x = (px - q.cx) / s + q.V.x, z = (py - q.cy) / s + q.V.z, i = L.findIndex((w) => Math.hypot(w.x - x, w.z - z) * s < 14 * this.k);
    if (i >= 0) L.splice(i, 1); else if (L.length < 9) L.push({ x, z, y: this.G.phys.ray({ x, y: 260, z }, { x: 0, y: -1, z: 0 }, 262)?.p.y ?? 0 }); else return; this.G.audio?.click();
  }
  // size and middle of the map, and where its words go. On a phone it keeps off the notch and the two buttons that stay
  mapAt(W, H, k) {
    const S = Math.min(W, H) * 0.86, step = 28 * k, n = 10, foot = (H + S) / 2 + (W < H ? 26 : 5) * k + 8;
    if (!this.touch) { const wide = W > S + 380 * k; return { S, cx: W / 2, cy: H / 2, wide, x: wide ? Math.max(16, (W - S) / 2 - 220 * k) : (W - S) / 2, y: wide ? null : (H + S) / 2 + 74 * k, fx: W / 2, foot }; }
    const { safe: [st, sr, sb, sl], bar, b } = this.G.input.pads;
    if (W < H) { const z = Math.min(W - sl - sr - 24, H - bar.y1 - sb - 48 - (n + 1.2) * step), x = (sl + W - sr) / 2, y = bar.y1 + 14 + Math.max(0, (H - sb - bar.y1 - z - (n + 1.2) * step - 34) / 3); return { S: z, cx: x, cy: y + z / 2, wide: false, x: x - z / 2, y: y + z + 26 * k + 1.6 * step, fx: x, foot: y + z + 26 * k }; }
    const x1 = b.map.x - 14, z = Math.min(H - st - sb - 46, x1 - sl - 14 - 170 * k); return { S: z, cx: x1 - z / 2, cy: st + 12 + z / 2, wide: true, x: Math.max(sl + 14, x1 - z - 240 * k), y: null, fx: x1 - z / 2, foot: st + 12 + z + 20 };
  }
  // Dharavi has a sheet of its own, as it is five times as wide as the city
  full(c, W, H, k, s, X, Z, m, under) {
    const C = this.G.city, way = (L, w, col, dash) => { c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1])))); c.setLineDash(dash || []); c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.setLineDash([]); }; if (!under) { c.fillStyle = 'rgba(9,16,23,.86)'; c.fillRect(0, 0, W, H); } c.lineJoin = 'round';
    c.fillStyle = 'rgba(206,196,176,.20)'; LAND.rows.forEach((r, j) => { for (const [a, b] of r) c.fillRect(X(a), Z(LAND.z0 + j * 10), (b - a) * s, 10 * s); }); c.fillStyle = 'rgb(134,138,138)'; for (const q of C.small) c.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s); c.fillStyle = 'rgb(214,222,228)'; for (const b of C.dh) for (const q of b.secs) c.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s);
    for (const r of [...ROADS].sort((a, b) => a.w - b.w)) way(r.p, Math.max(r.w * 0.8 * s, 1.6), r.w > 15 ? 'rgb(240,206,128)' : 'rgb(236,232,222)'); for (const l of RAILS) { way(l, 5 * s + 1.5, 'rgb(40,46,54)'); way(l, 2 * s + 0.8, '#fff', [7 * s + 2, 7 * s + 2]); }
    if (under) return; if (m.list) { for (const r of ROADS) if (r.w > 10 && r.n !== 'Sion Link Road') { let L = [0], i = 0; for (let j = 1; j < r.p.length; j++) { const l = Math.hypot(r.p[j][0] - r.p[j - 1][0], r.p[j][1] - r.p[j - 1][1]); if (l > L[0]) L = [l, (i = j)]; } const [a, b] = [r.p[i - 1], r.p[i]]; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(t) > Math.PI / 2) t += Math.PI; c.save(); c.translate(X((a[0] + b[0]) / 2), Z((a[1] + b[1]) / 2)); c.rotate(t); this.text(r.n, 0, -5 * k, 11 * k, { a: 'center', c: 'rgb(255,226,160)' }); c.restore(); } for (const [n, x, z] of PLACES) this.text(n.toUpperCase(), X(x), Z(z), 12.5 * k, { a: 'center', w: 600 }); }
  }
  chart(c, W, H, k, s, X, Z, m, V) { if (V === FULL) return this.full(c, W, H, k, s, X, Z, m);
    const C = this.G.city, dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); };
    c.fillStyle = 'rgba(9,16,23,.86)'; c.fillRect(0, 0, W, H);
    const all = V === ALL, big = k, hide = m.list ? this.hide : NONE; if (all) k *= 0.6; this.full(c, W, H, k, s, X, Z, m, true);
    for (const b of C.blocks) { c.fillStyle = b.lz ? 'rgba(120,160,150,.34)' : 'rgba(190,206,220,.13)'; c.fillRect(X(blockOrigin(b.i)), Z(blockOrigin(b.j)), B * s, B * s); }
    this.secs ||= [...C.secs].sort((a, b) => a.y1 - b.y1);
    for (const q of this.secs) { const t = clamp(q.y1 / 190); c.fillStyle = `rgb(${lerp(96, 246, t)},${lerp(116, 250, t)},${lerp(136, 253, t)})`; c.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s); }
    c.fillStyle = 'rgb(122,140,156)'; for (const q of C.houses) c.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s);
    c.strokeStyle = AMB; c.lineWidth = 1.8; c.beginPath(); if (!hide.has('zip')) for (const z of C.zips) { c.moveTo(X(z.a.x), Z(z.a.z)); c.lineTo(X(z.b.x), Z(z.b.z)); } c.stroke();
    if (!hide.has('lift')) for (const l of C.lifts) { dot(X(l.x), Z(l.z), 5 * k); c.fillStyle = '#4fb4e8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); }
    c.strokeStyle = 'rgba(255,90,74,.9)'; c.fillStyle = 'rgba(255,90,74,.2)'; c.lineWidth = 1.8; if (!hide.has('gang')) for (const q of this.G.gangs.areas) { c.beginPath(); c.rect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s); c.fill(); c.stroke(); }
    if (!hide.has('land')) for (const b of C.blocks) if (b.lz) { dot(X(b.lz.x), Z(b.lz.z), 6 * k); this.line('#fff', 1.8); }
    c.fillStyle = 'rgb(122,140,156)'; for (const { b: q } of C.harbour) c.fillRect(X(q.x0), Z(q.z0), (q.x1 - q.x0) * s, (q.z1 - q.z0) * s);
    if (!hide.has('ladder')) for (const l of C.ladders || []) this.mark(c, 'ladder', X(l.x), Z(l.z), k * 0.62); if (!hide.has('pad')) for (const p of C.pads || []) this.mark(c, 'pad', X(p.x), Z(p.z), k);
    if (m.list && !all) for (const [n, x, z] of LABELS) this.text(n.toUpperCase(), X(x), Z(z), 15 * k, { a: 'center', w: 600 });
    if (m.list && all) for (const [n, x, z] of [['The city', 0, -WALL.x0 - 50], ['Dharavi', LAND.x0 * 0.55, 200]]) this.text(n.toUpperCase(), X(x), Z(z), 20 * big, { a: 'center', w: 600 });
    if (!m.cur) { const seen = []; m.list.forEach((q, i) => { if (hide.has('m' + i)) return; let x = X(q.start.x); const y = Z(q.start.z); while (seen.some((o) => Math.hypot(o[0] - x, o[1] - y) < 18)) x += 20; seen.push([x, y]); this.pin(c, x, y, k, String(i + 1)); }); }
  }
  // cars you may take: the parked ones, and taxis wherever they are now
  rides() { const G = this.G, L = (this.cabs ||= []); L.length = 0; for (const q of [G.traffic?.flyers, G.drive?.parked, G.traffic?.cars]) for (const o of q || []) if ((q !== G.traffic?.cars || o.taxi) && o !== G.drive?.car && Number.isFinite(o.x) && !L.includes(o)) L.push(o); return L; }
  mark(c, kind, x, y, k) {
    const r = 4.2 * k, col = { ladder: LADDER, pad: PAD, car: CAR }[kind]; c.beginPath(); if (kind === 'pad') { c.moveTo(x, y - r * 1.5); c.lineTo(x + r * 1.45, y + r); c.lineTo(x - r * 1.45, y + r); c.closePath(); } else if (kind === 'ladder') c.rect(x - r * 0.55, y - r, r * 1.1, r * 2); else c.rect(x - r * 1.15, y - r * 0.7, r * 2.3, r * 1.4);
    c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(11,18,24,.8)'; c.lineWidth = 1; c.stroke();
  }
  pin(c, x, y, k, n) { this.dia(c, x, y, Math.max(11, 12 * k), 1); this.text(n, x, y + Math.max(4.6, 5 * k), 14 * k, { a: 'center', c: INK, sh: 0, w: 600 }); }
  // beside the map when there is room, under it on a tall phone
  legend(c, W, H, k, at, m) {
    // every row: its sign, its words, and what a press on it shows or hides
    const near = at.V !== ALL, rows = at.V === FULL ? [['#ff5a3c', 'You'], ['car', 'Cars to drive', 'car']] : [['#ff5a3c', 'You'], ['#4fb4e8', 'Elevators', 'lift'], [AMB, m.cur ? 'Objective, ziplines' : 'Ziplines', 'zip'], ['#fff', 'Landing pads', 'land'], ['ladder', 'Ladders', 'ladder'], ['pad', 'Launch pads', 'pad'], ['car', 'Cars to drive', 'car'], [LINE.car, 'Car race', 'rcar'], [LINE.bike, 'Bike race', 'rbike'], ['#ff5a4a', 'Gang ground', 'gang']]; rows.push([WAY, this.touch ? 'Waypoint: tap the map' : 'Waypoint: click the map'], [near ? '\u2212' : '+', near ? 'Show everything' : this.touch ? 'Closer' : 'Closer (or the wheel)', 'zoom']); if (this.hide.size) rows.push(['\u00d7', 'Bring everything back', 'all']);
    const names = m.cur || at.V === FULL ? [] : m.list.map((q, i) => [i, q.name, 'm' + i]), step = (at.wide ? 26 : 24) * k, { S, wide } = at, L = [...rows, ...names];
    const n = wide ? L.length : Math.ceil(L.length / 3), x0 = at.x, y0 = at.y ?? at.cy - (n / 2) * step + 14 * k; this.keys = []; if (wide) { c.fillStyle = 'rgba(9,16,23,.8)'; c.fillRect(x0 - 12 * k, y0 - step, 226 * k, n * step + 12 * k); }
    L.forEach((r, i) => {
      const col = Math.floor(i / n), x = x0 + 8 * k + (col * S) / 3, y = y0 + (i - col * n) * step, off = this.hide.has(r[2]), fs = (wide ? 18 : 14) * k; c.globalAlpha = off ? 0.38 : 1; if (r[2]) this.keys.push({ key: r[2], x: x - 12 * k, y: y - step * 0.72, w: wide ? 210 * k : S / 3 - 6, h: step });
      if (typeof r[0] === 'number') this.pin(c, x, y - 5 * k, k * 0.9, String(r[0] + 1)); else if (r[0] === 'ladder' || r[0] === 'pad' || r[0] === 'car') this.mark(c, r[0], x, y - 5 * k, k * 1.15); else if (r[0].length < 2) this.text(r[0], x, y + k, 22 * k, { a: 'center', sh: 0, w: 600 }); else { c.fillStyle = r[0]; c.beginPath(); c.arc(x, y - 5 * k, 5 * k, 0, 7); c.fill(); }
      this.text(r[1], x + 20 * k, y, fs, { sh: 0 }); if (off) { c.fillStyle = '#fff'; c.fillRect(x + 19 * k, y - 6 * k, Math.min(c.measureText(r[1]).width + 2, 190 * k), 1.5 * k); } c.globalAlpha = 1;
    });
    const I = this.G.input, foot = `Press a word to show or hide it. Whiter roofs are taller. ${I?.touch ? 'Tap Map' : `Press ${I?.name?.('map') || 'M'}`} to close.`; this.text(foot, at.fx, at.foot, 16 * k, { a: 'center', c: SOFT, sh: 0 });
  }
}

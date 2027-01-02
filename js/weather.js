// The weather: clouds, fog, rain, storms with lightning, wind, and how wet the city is. It comes and goes by itself, or stays as the settings say.
import * as T from './lib/three.module.min.js';
import { clamp, damp, lerp, smooth } from './util.js';
import { EDGE } from './city.js';
import { U } from './gfx/mats.js';
import { Bolt } from './gfx/bolt.js';
import { SKY } from './gfx/clouds.js';
import { rainMap } from './tex.js';
// what each kind of weather is heading for
const GOAL = { clear: { over: 0, rain: 0, storm: 0, wind: 1.4 }, fog: { over: 0.34, rain: 0, storm: 0, wind: 0.8, fog: 1 }, cloud: { over: 0.82, rain: 0, storm: 0, wind: 3.2 }, rain: { over: 1, rain: 0.62, storm: 0, wind: 4.2 }, drizzle: { over: 0.45, rain: 0.16, storm: 0, wind: 1.6 }, storm: { over: 1, rain: 1, storm: 1, wind: 10.5 }, snow: { over: 0.92, rain: 0, storm: 0, wind: 1.8, snow: 1 } };
const SOUND = 343; // metres per second
const toward = (a, b, step) => (a < b ? Math.min(b, a + step) : Math.max(b, a - step));
const R = (a, b) => a + (b - a) * Math.random();
export class Weather {
  constructor(G) {
    this.G = G; this.kind = 'clear'; this.over = 0; this.rain = 0; this.storm = 0; this.wet = 0; this.snow = 0; this.deep = 0; this.fog = 0; this.flash = 0; this.sun = 1; this.wind = { x: 1.2, z: 0.7 }; this.fall = { x: 0, y: -9, z: 0 };
    this.left = R(110, 200); this.turn = R(0, 6.28); this.t = 0; this.next = 3; this.sounds = []; this.roof = 0; this.inside = 0; this.lens = 0; this.phase = 0;
    // the highest thing above every spot of the city, so rain knows where it stops
    this.map = rainMap(G.city, EDGE + 6, G.world.low ? 768 : 1536); U.uRainH.value = this.map.t; U.uRainA.value.set(this.map.x, this.map.z, 1 / this.map.size, this.map.S);
    this.beams = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 0, c: [0.86, 0.94, 1], i: 0, t: 0, T: 1, r: 1, d: 0, car: null }));
    this.bolt = new Bolt(G.scene); G.day.wx = this;
  }
  // kind: clear, cloud, fog, rain, storm or snow. now = true jumps there at once
  set(kind, now) {
    if (!GOAL[kind]) return; this.kind = kind; this.left = 150; if (!now) return;
    const g = GOAL[kind]; this.over = g.over; this.rain = g.rain; this.storm = g.storm; this.fog = g.fog || 0; this.wet = g.rain ? 1 : 0; this.snow = this.deep = g.snow || 0; this.lens = g.rain; this.windy = g.wind; this.sun = 1 - smooth(0.2, 0.55, this.over); this.next = 3; this.flash = 0; this.sounds.length = 0; this.bolt.none(); this.G.day.lastH = -9; this.G.day.apply();
  }
  // back to coming and going by itself
  auto() { this.left = Math.min(this.left, R(25, 60)); }
  // mostly clear, then clouds, then rain that sometimes grows into a storm. Some mornings start in thick fog
  plan() {
    const k = this.kind, h = this.G.day.h; let n = 'clear';
    if ((k === 'clear' || k === 'cloud') && h > 4 && h < 7.6 && Math.random() < 0.4) n = 'fog'; else if (k === 'fog') n = 'clear'; else if (k === 'clear' || k === 'snow') n = 'cloud'; else if (k === 'cloud') n = this.came ? 'clear' : Math.random() < 0.8 ? 'rain' : 'clear'; else if (k === 'rain') n = !this.came && Math.random() < 0.38 ? 'storm' : 'cloud'; else n = 'rain';
    this.came = (k === 'storm' || (k === 'rain' && n === 'cloud') || (this.came && n !== 'clear')); this.kind = n; this.left = { clear: R(230, 430), cloud: this.came ? R(14, 26) : R(35, 60), rain: this.came ? R(20, 35) : R(70, 130), storm: R(55, 95), fog: R(80, 140) }[n];
  }
  // true where rain reaches: x, y, z is open to the sky
  open(x, y, z) { return y + 0.3 > this.map.at(x, z); }
  update(dt) {
    const G = this.G, want = G.stage?.sky ? this.kind : G.set?.weather || 'auto', P = G.player, p = P.p; this.t += dt;
    if (want !== 'auto' && GOAL[want]) this.kind = want; else if (want !== this.was && this.was) this.left = Math.min(this.left, 30); else if ((this.left -= dt) <= 0) this.plan(); this.was = want;
    const g = GOAL[this.kind];
    this.over = toward(this.over, g.over, dt / 20); this.rain = toward(this.rain, this.over > 0.78 ? g.rain : 0, dt / (g.rain ? 11 : 13)); this.storm = toward(this.storm, this.rain > 0.5 ? g.storm : 0, dt / 9); this.fog = toward(this.fog, g.fog || 0, dt / 24);
    // the ground is soaked after about half a minute of rain and dries in a minute and a half, faster in the sun
    this.wet = this.rain > 0.05 ? toward(this.wet, 1, (dt * this.rain) / 18) : toward(this.wet, 0, dt / (115 - 35 * (1 - this.over)));
    // snow covers everything in a minute, once the ground is no longer wet, and melts slowly, or fast under rain
    this.snow = toward(this.snow, this.over > 0.7 ? g.snow || 0 : 0, dt / 9); if (this.snow > 0.05 || this.deep) this.wet = this.rain > 0.05 ? 0 : toward(this.wet, 0, dt / 8); this.deep = this.snow > 0.05 && !this.wet ? toward(this.deep, 1, (dt * this.snow) / 55) : toward(this.deep, 0, dt / (this.rain > 0.05 ? 12 : 80));
    this.sun = 1 - smooth(0.2, 0.55, this.over);
    // wind turns slowly and comes in gusts, stronger ones in a storm
    this.windy = damp(this.windy ?? g.wind, g.wind, 0.25, dt); this.turn += Math.sin(this.t * 0.05) * 0.03 * dt; const gust = 1 + (0.16 + 0.38 * this.storm) * (Math.sin(this.t * 0.61) * Math.sin(this.t * 0.23 + 1) + 0.5 * Math.sin(this.t * 1.7 + 2) * this.storm), w = this.windy * gust;
    this.wind.x = Math.cos(this.turn) * w; this.wind.z = Math.sin(this.turn) * w; this.fall.x = this.wind.x * 0.75; this.fall.z = this.wind.z * 0.75; this.fall.y = -8.2 - 2.6 * this.storm;
    this.phase += dt * (1.4 + w * 0.28); U.uWind.value.set(this.wind.x / (w + 0.01), this.wind.z / (w + 0.01), this.phase, clamp((w - 2.2) / 11));
    this.lightning(dt); this.headlights();
    // sheltered: 1 inside a building, half under a bridge or a slab
    const roof = !this.open(p.x, p.y + 1.9, p.z), into = roof ? (G.indoor ? 1 : 0.45) : 0; this.roof = roof; this.inside = damp(this.inside, into, 5, dt); this.lens = toward(this.lens, roof ? 0 : this.rain, dt / (roof || !this.rain ? 14 : 4));
    G.audio?.rain?.(this.rain, this.inside);
    U.uFog.value *= (1 + 0.55 * (G.power?.gloom || 0) + this.over * 0.35 + this.rain * 1.1 + this.snow * 0.9 + this.storm * 1.0) * (1 - 0.78 * Math.min(1, this.flash * 1.6)); // a stroke shows the whole city, not a white wall of mist
    const L = G.pipe?.lens; if (L) { L.drops = this.lens; L.inside = this.inside; L.aim = G.arms?.cur ? G.arms.ads || 0 : 0; L.dry = P.state === 'drive' || G.lift?.ride ? 1.7 : 0; L.slow = G.slow ?? 1; if (G.aimPoint) L.focus = G.aimPoint.distanceTo(G.view.position); }
  }
  // after dark, in fog and in storms the nearest cars light the road ahead of them. The one you drive has its own lights in drive.js
  headlights() {
    const G = this.G, n = clamp(Math.max(G.day.night * 1.5, this.storm * 0.7, this.fog * 0.8, this.rain * 0.4)), u = U.uHL.value, B = this.beams, c = G.view.position, mine = G.drive?.car; let k = 0; for (const b of B) { b.car = null; b.d = 60; }
    if (n > 0.05 && G.traffic && !G.world.low) for (const q of G.traffic.cars) { const d = Math.hypot(q.x + Math.sin(q.a) * 5 - c.x, c.y, q.z + Math.cos(q.a) * 5 - c.z); if (q === mine || d >= B[3].d) continue; const b = B[3]; b.car = q; b.d = d; let i = 3; while (i > 0 && B[i - 1].d > d) { B[i] = B[i - 1]; i--; } B[i] = b; }
    if (mine && n > 0.05 && !G.world.low) { const b = B.pop(); b.car = mine; b.d = 0; B.unshift(b); }
    for (let i = 0; i < 4; i++) { const b = B[i], q = b.car; if (!q) { b.t = 0; continue; } const s = Math.sin(q.a), z = Math.cos(q.a), l = q.hl || 2.2, w = n * smooth(60, 42, b.d) * (q.bike ? 0.6 : 1); u[k * 2].set(q.x + s * l, (q.y || 0) + 0.72, q.z + z * l, w); u[k++ * 2 + 1].set(s * 0.996, -0.085, z * 0.996, 0); if (q === mine || i > 2) { b.t = 0; continue; } const f = l + 5.2; b.x = q.x + s * f; b.y = 1.7; b.z = q.z + z * f; b.i = w * 15; b.r = 12; b.t = b.T = 1; if (!G.lights.includes(b)) G.lights.push(b); }
    U.uHLn.value = k;
  }
  lightning(dt) {
    if ((this.storm > 0.5 || this.rain > 0.35) && (this.next -= dt) <= 0) this.strike(); // in plain rain too, only less often
    const B = this.bolt; B.update(dt); this.flash = B.light; const F = U.uFl.value, n = this.G.day.night, g = B.glow * lerp(1.1, 0.42, n); F[0].set(B.top.x, B.top.y, B.top.z, g); F[1].set(B.cloud ? B.tip.x : B.at.x, B.top.y, B.cloud ? B.tip.z : B.at.z, g * (B.cloud ? 0.8 : 0.35));
    for (const s of this.sounds) if ((s.t -= dt) <= 0) this.G.audio?.thunder?.(s.d); if (this.sounds.length) this.sounds = this.sounds.filter((s) => s.t > 0);
  }
  // the highest things of the city, which lightning likes best
  tall() { return (this.tops ||= [...this.G.city.masts.map((m) => [m.x, m.y + m.h, m.z]), ...this.G.city.cranes.map((c) => [c.x, (c.h ?? c.y ?? 62) + 2, c.z])].map(([x, y, z]) => [x, Math.max(y, this.map.at(x, z)), z])); }
  // One stroke of lightning: into a mast or a crane, into the ground, from cloud to cloud, or only a glow deep in the clouds. The thunder follows at the speed of sound.
  // d: how far away, a: in which direction; left out, both are chosen. It never comes down near the player
  strike(d, a, kind) {
    const G = this.G, c = G.view.position, p = G.player.p, e = G.view.matrixWorld.elements, face = Math.atan2(-e[10], -e[8]), base = G.pipe?.clouds?.base || 520, calm = (G.set?.motion ?? 1) < 0.5, free = d === undefined; let to = null, k = kind || (free ? (Math.random() < 0.5 ? 'ground' : Math.random() < 0.5 ? 'cloud' : 'sheet') : 'ground');
    if (free && k === 'ground' && Math.random() < 0.7) { let sum = 0, best = []; for (const q of this.tall()) { const x = q[0] - c.x, z = q[2] - c.z, l = Math.hypot(x, z); if (Math.hypot(q[0] - p.x, q[2] - p.z) < 70 || l < 70 || (x * Math.cos(face) + z * Math.sin(face)) / l < 0.5) continue; sum += q[1] * q[1]; best.push([sum, q]); } const r = Math.random() * sum; to = best.find((q) => r <= q[0])?.[1]; }
    const mast = !!to; if (!to) { a ??= Math.random() < 0.72 ? face + R(-0.75, 0.75) : R(0, 6.28); d ??= k === 'cloud' ? R(500, 1300) : Math.random() < 0.65 ? R(650, 1500) : R(1500, 3000); const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; to = [x, k === 'cloud' ? base - R(15, 45) : Math.max(0, this.map.at(x, z)), z]; }
    d = Math.hypot(to[0] - c.x, to[2] - c.z); const o = { to, base, eye: c, calm, far: (1 - smooth(900, 3600, d) * 0.45) * (k === 'ground' ? 1 : k === 'cloud' ? 0.8 : 0.55) }; if (k === 'sheet') this.bolt.sheet(o); else { if (k === 'cloud') { o.cloud = true; const b = face + (Math.random() < 0.5 ? 1 : -1) * R(0.9, 1.7), l = R(500, 1100); o.from = [to[0] + Math.cos(b) * l, base - R(10, 40), to[2] + Math.sin(b) * l]; } else o.onHit = (q) => this.sparks(q, d, mast); this.bolt.strike(o); }
    if (this.storm > 0.5 && k === 'ground') G.power?.struck(); this.sounds.push({ t: d / SOUND + this.bolt.lead, d: k === 'ground' ? d : d + 600 }); this.next = this.storm > 0.5 ? R(4.5, 13) : R(9, 22);
  }
  // where it comes down: a ball of light, sparks that fall, a wisp of smoke
  sparks(q, d, mast) {
    const G = this.G; if (d > 1100 || !G.fx?.add) return; const s = clamp(d / 260, 0.5, 2.4); G.light?.(q, [0.72, 0.8, 1.2], 900, 0.16, 75); G.fx.add({ x: q.x, y: q.y, z: q.z, vx: 0, vy: 0, vz: 0, s0: 5 * s, s1: 9 * s, r: 0, t: 0, T: 0.13, c: [0.75, 0.82, 1.2], a: 1, ty: 1, drag: 0 });
    for (let i = 0, n = mast ? 46 : 22; i < n; i++) { const a = R(0, 6.28), v = R(3, 17); G.fx.add({ x: q.x, y: q.y + 0.2, z: q.z, vx: Math.cos(a) * v, vy: R(-2, 13), vz: Math.sin(a) * v, s0: 0.07 * s, s1: 0.02, r: 0, t: 0, T: R(0.5, 1.5), c: i % 3 ? [1, 0.66, 0.3] : [0.9, 0.95, 1.2], a: 1, ty: 2, g: 9, drag: 0.5 }); }
    for (let i = 0; i < 5; i++) G.fx.add({ x: q.x + R(-1, 1), y: q.y, z: q.z + R(-1, 1), vx: this.wind.x * 0.4, vy: R(1, 2.5), vz: this.wind.z * 0.4, s0: 1, s1: 6, r: R(0, 6), t: 0, T: R(1.2, 2.2), c: [0.5, 0.52, 0.56], a: 0.22, ty: 0, drag: 0.6 });
  }
  // called at the end of Day.apply: what clouds and lightning do to the light. With a clear sky nothing is touched
  light(day) {
    const o = this.over, s = this.storm, f = this.flash, n = day.night; SKY.over = o; SKY.rain = this.rain; SKY.storm = s; SKY.fog = this.fog; SKY.snow = this.snow; SKY.k = f * lerp(2.0, 0.50, n); U.uWx.value.set(this.wet - this.deep, this.rain, o, f * lerp(1, 0.42, n)); U.uCloud.value = 0.45 + 0.85 * o; U.uSpec.value = 1 - smooth(0, 0.6, o); day.sunlit *= this.sun; day.dark ||= (o > 0.9 && day.sun.y < 0.22 + 0.7 * s) || (this.fog > 0.6 && day.sun.y < 0.3); if (!o && !f) return;
    const S = U.uSunC.value, Z = U.uAmbZ.value, H = U.uAmbH.value, B = U.uAmbB.value, sl = S.x * 0.25 + S.y * 0.6 + S.z * 0.15, cool = Math.max(n, 0.7 * (day.tw || 0)), dim = lerp(1, lerp(0.66, lerp(0.40, 0.74, cool), s), o); // after dark the clouds keep the light blue, against the warm lamps below
    // the sun goes first, then a weak light from straight above takes its place, so cars and people still stand on the ground
    const up = smooth(0.6, 1, o) * sl * lerp(0.075, 0.045, s); S.multiplyScalar(U.uSpec.value); if (o > 0.6) { S.set(up * 0.96, up, up * 1.05); const k = U.uSun.value; k.set(k.x * 0.22, 1, k.z * 0.22).normalize(); }
    const grey = (c, m, add) => { const l = (c.x * 0.25 + c.y * 0.6 + c.z * 0.15) * m + add; c.set(lerp(c.x * m + add, l * lerp(0.95, 0.74, cool), o * 0.85), lerp(c.y * m + add, l, o * 0.85), lerp(c.z * m + add, l * lerp(1.07, 1.5, cool), o * 0.85)); };
    const through = sl * 0.045 * o * lerp(1, 0.55, s); grey(Z, dim, through); grey(H, dim, through); grey(B, lerp(1, 0.22, o), 0.18 * through + (Z.y + H.y) * 0.05 * o);
    if (f) { let amb = 1; const q = this.bolt.at, c = this.G.view.position, x = q.x - c.x, z = q.z - c.z, l = Math.hypot(x, z) || 1; 
      // the stroke itself is the strongest light now: it throws hard shadows, away from where it came down
      if (!day.sunlit) { const e = f * lerp(6.5, 3.0, n); amb = 0.55; U.uCloud.value *= 1 - Math.min(1, f * 2); U.uSun.value.set(x / l, clamp((q.y - c.y) / l, 0.62, 1.6), z / l).normalize(); S.set(S.x * 0.3 + e * 0.80, S.y * 0.3 + e * 0.90, S.z * 0.3 + e * 1.15); U.uSpec.value = Math.max(U.uSpec.value, Math.min(1, f * 1.5)); }
      const k = SKY.k * amb; // most of it comes from the side of the stroke, or there would be no shadows to see
      Z.x += k * 0.72; Z.y += k * 0.85; Z.z += k * 1.12; H.x += k * 0.8; H.y += k * 0.92; H.z += k * 1.15; B.x += k * 0.12; B.y += k * 0.14; B.z += k * 0.17; }
  }
}
void T;

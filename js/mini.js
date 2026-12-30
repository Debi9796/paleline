// The small picture in the Dev studio: a stage far outside the city where the chosen thing is done over and over, with the numbers as they are now. It is drawn by the game's own renderer, after the big picture
import * as T from './lib/three.module.min.js';
import { Runner } from './race.js';
import { Human } from './rig.js';
import { wear } from './wardrobe.js';
import { Player, K } from './player.js';
import { GUNS, gunMesh } from './guns.js';
import { FIST } from './melee.js';
import { FOE } from './foes.js';
import { STREET, TYPES } from './traffic.js';
import { MB } from './gfx/mb.js';
import { U, world as WM, worldI } from './gfx/mats.js';
import { B } from './gfx/base.js';
import { PACK } from './gfx/glsl.js';
import { damp, PI } from './util.js';
const V = T.Vector3, AT = new V(3000, 0, 3000), GREY = [0.46, 0.49, 0.52], DARK = [0.10, 0.12, 0.14], AMBER = [1, 0.43, 0.04], _v = new V(), _m = new T.Matrix4();
// always the same daylight, whatever the hour in the city
const LIGHT = { uSun: new V(0.55, 0.74, 0.38), uSunC: new V(9.5, 9, 8.3), uAmbZ: new V(1.3, 1.6, 2), uAmbH: new V(1.7, 1.9, 2.1), uAmbB: new V(1.4, 1.35, 1.3), uWx: new T.Vector4(0, 0, 0, 0), uNight: 0, uFog: 0, uLamp: 0, uLampT: 0, uPLn: 0, uHLn: 0, uRooms: 0, uBody: 0, uSpec: 1 }, EV = 0.3;
const wall = (x0, y0, z0, x1, y1, z1, k = 'wall', ref = {}) => ({ x0, y0, z0, x1, y1, z1, k, ref });
const n1 = (v) => v.toFixed(1), n2 = (v) => v.toFixed(2);
const DO = { ground: 'on foot', air: 'in the air', slide: 'sliding', wall: 'wall run', roll: 'rolling', ladder: 'on the ladder', mantle: 'pulling up', vault: 'over the edge', suit: 'wingsuit', chute: 'parachute', hook: 'on the hook' };
// a strip of ground with a line for every `by` metres, a brighter one for every fifth
const ground = (g, z0, z1, by, w = 5) => { g.mat(GREY, 0.8).box(-w, -0.3, z0, w, 0, z1); for (let z = Math.ceil(z0 / by); z * by <= z1; z++) g.mat(z % 5 ? DARK : AMBER, 0.8).box(-w, 0, z * by - by * 0.02, w, 0.006 * by, z * by + by * 0.02); };

// a whole person doing what the player's body does. True while the state has a film of its own
export function mime(h, P, dt) {
  const clip = { slide: 'slide', wall: 'wallrun', roll: 'roll', ladder: 'hands', mantle: 'jumpair', vault: 'jumpair' }[P.state]; if (!clip) { if (h.over && !h.over.mask && /slide|wallrun|roll/.test(h.over.clip)) h.stop(); return false; }
  if (h.over?.clip !== clip) h.play(clip, { loop: clip !== 'roll', in: 0.1, speed: clip === 'roll' ? 2 : clip === 'hands' ? 1.4 : 1 }); h.yaw = P.yaw + PI; h.pitch = damp(h.pitch || 0, 0, 9, dt); h.animate(dt, { speed: 0, face: h.yaw, dir: h.yaw }); return true;
}
// ---- what is shown. Each show has start() and step(dt); done says that it may begin again
// you, moved by the same code as in the game, on a stage of its own. act(t, P, s) presses the keys, s is a notebook for one round
class Move {
  constructor(M, o) {
    this.M = M; this.o = o; const L = (this.boxes = [wall(-60, -2, -900, 60, 0, 60, 'floor'), ...(o.boxes || [])]), ph = Object.create(M.G.phys); ph.dyn = []; ph.gather = (x0, y0, z0, x1, y1, z1) => { const a = L.filter((q) => q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0 && q.z0 < z1 && q.z1 > z0); return { a, n: a.length }; };
    this.P = new Player({ phys: ph, city: { zips: [], laddersNear: (x, z, f) => { for (const l of o.ladders || []) { const r = f(l); if (r) return r; } return null; } } }); this.R = M.runner();
    M.build((g) => { if (o.far) ground(g, -900, 60, 10, 60); else ground(g, -190, 12, 1); for (const b of o.boxes || []) g.mat(b.k === 'pad' ? AMBER : [0.62, 0.64, 0.66], 0.7).box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1); for (const l of o.ladders || []) { g.mat(AMBER, 0.5); for (const s of [-0.23, 0.23]) g.box(l.x + s - 0.02, l.y0, l.z - 0.02, l.x + s + 0.02, l.y1 + 0.9, l.z + 0.02); for (let y = l.y0 + 0.3; y < l.y1; y += 0.32) g.box(l.x - 0.23, y - 0.015, l.z - 0.015, l.x + 0.23, y + 0.015, l.z + 0.015); } o.more?.(g); });
  }
  start() { const P = this.P, [x, y, z] = this.o.at || [0, 0.01, 0]; P.place(x, y, z, 0); P.god = true; P.hopT = P.chuteCd = -9; P.set(y > 1 ? 'air' : 'ground'); this.t = 0; this.s = {}; this.top = y; this.R.h.stop(); }
  step(dt) {
    this.t += dt; const P = this.P, R = this.R, s = P.state, h = R.h; P.update(dt, { mx: 0, my: 0, ...this.o.act(this.t, P, this.s) }); if (s !== P.state) this.s.at = this.t; R.pos.copy(P.p).add(AT); R.v.copy(P.v); R.yaw = P.yaw; this.top = Math.max(this.top, P.p.y);
    R.st = P.state === 'suit' || P.state === 'chute' ? P.state : P.state === 'air' && P.t > 0.06 ? 'up' : 'run'; if (mime(h, P, dt)) R.chute.visible = R.wing.visible = false; else R.pose(dt);
    this.done = this.o.end(this.t, P, this.s); this.M.say(this.o.say ? this.o.say(P, this) : `${n2(P.speed)} m/s, ${P.lunge ? 'diving' : DO[P.state] || ''}`);
    const c = this.o.cam?.(P, this) || [3.8, 1.5, 1.7, 1]; this.M.look(P.p.x + c[0], P.p.y + c[1], P.p.z + c[2], P.p.x, P.p.y + c[3], P.p.z - 0.4);
  }
}
const go = (t) => (t > 0.4 ? 1 : 0), once = (s, k, on) => on && !s[k] && (s[k] = true);
// the ledge, the platform and the ladder up a wall
const RUNGS = { x: 0, z: -21.78, nx: 0, nz: 1, out: 0.22, y0: 2.1, y1: 7.5, w: 0.23 };
const MOVES = {
  run: { act: (t, P, s) => ({ my: go(t), aim: t > 5 && t < 7, dive: once(s, 'dive', t > 8.6) }), end: (t) => t > 11, say: (P, m) => `${n2(P.speed)} m/s, ${P.lunge ? 'diving' : m.t > 5 && m.t < 7 ? 'as when aiming' : m.t < 0.4 ? 'standing' : 'sprinting'}` },
  jump: { act: (t, P, s) => ({ my: go(t), jump: once(s, 'a', t > 2.4) || once(s, 'b', t > 4.4) || once(s, 'c', t > 6.6), jumpHeld: true, down: once(s, 'd', t > 6.2), downHeld: t > 6.2 && t < 6.6 }), end: (t, P) => t > 9 && P.state === 'ground', say: (P, m) => `${n2(P.speed)} m/s, height ${n2(P.p.y)} m, highest ${n2(m.top)} m${P.hopT > 0 ? ', bunny hop' : ''}` },
  slide: { act: (t, P, s) => { if (P.state === 'slide') s.on ??= P.p.z; else if (s.on !== undefined) s.off ??= t; return { my: s.off ? 0 : go(t), down: once(s, 'a', t > 2.6), downHeld: t > 2.6 && !s.off }; }, end: (t, P, s) => t > (s.off || 12) + 1, say: (P, m) => { if (P.state === 'slide') m.s.len = m.s.on - P.p.z; return `${n2(P.speed)} m/s${m.s.len ? `, slid ${n1(m.s.len)} m` : ''}`; } },
  wall: { boxes: [wall(-3, 0, -190, -0.75, 9, 0)], at: [-0.35, 0.01, 0], act: (t, P, s) => ({ my: s.away ? 0 : go(t), mx: s.away ? 0 : t > 2 ? -0.4 : 0, jump: once(s, 'a', t > 2.4) || once(s, 'away', P.state === 'wall' && P.t > Math.max(0.2, K.wallT - 0.1)), jumpHeld: true }), end: (t, P, s) => t > 3 && P.state === 'ground' && t > (s.at || 0) + 1, say: (P) => (P.state === 'wall' ? `${n2(P.speed)} m/s, on the wall for ${n1(P.t)} s` : `${n2(P.speed)} m/s, ${DO[P.state]}`), cam: () => [4.6, 1.9, 2.6, 1] },
  climb: { boxes: [wall(-2, 0, -9, 2, 1, -8.4), wall(-3, 0, -40, 3, 2.1, -15), wall(-3, 2.1, -40, 3, 7.5, -22)], ladders: [RUNGS],
    act: (t, P, s) => { if (P.p.y > 7.4) s.up ??= t; if (s.up && t > s.up + 0.8 && !s.down) { s.down = t; P.climbDown(RUNGS); } return s.up ? { my: s.down ? -1 : 0, downHeld: !!s.down && P.p.y < 5 } : { my: go(t), jump: once(s, 'a', P.p.z < -13.9), jumpHeld: P.p.z < -13 }; }, end: (t, P, s) => t > 25 || (s.down && P.state === 'ground' && t > (s.at || 0) + 1), say: (P) => (P.state === 'ladder' ? `${n2(Math.abs(P.v.y))} m/s, ${P.v.y > 0 ? 'up' : 'down'} the ladder` : `${n2(P.speed)} m/s, ${DO[P.state]}`), cam: () => [4.4, 1.7, 2.4, 1] },
  glide: { far: true, at: [0, 210, 20], more: (g) => { for (let z = -880; z < 60; z += 40) for (const x of [-22, 16]) g.mat(z % 80 ? GREY : AMBER, 0.7).box(x - 1.5, 0, z - 1.5, x + 1.5, 60 + ((z * 7) % 90 + 90) % 90, z + 1.5); }, act: (t, P, s) => { P.yaw = Math.sin(t * 0.7) * 0.22; return { my: t > 12 ? 1 : 0, glide: once(s, 'a', t > 0.6), chute: once(s, 'b', t > 8) }; }, end: (t, P) => t > 17 || P.state === 'ground' || P.p.y < 3, say: (P, m) => `${n1(Math.hypot(P.v.x, P.v.y, P.v.z))} m/s, falling ${n1(-P.v.y)} m/s, ${P.state === 'chute' && m.t > 12 ? 'leaning forward' : DO[P.state]}`, cam: (P) => (P.state === 'chute' ? [7, 5, 7, 2.6] : [2.8, 2.7, 3, 0.8]) },
  hook: { boxes: [wall(-4, 0, -40, 4, 20, -24)], act: (t, P, s) => { if (once(s, 'a', t > 0.8)) P.pullTo({ x: 0, y: 18.6, z: -24 }); return { my: s.a && P.state !== 'hook' && P.p.y > 20 ? 0.3 : 0 }; }, end: (t, P, s) => s.a && P.state === 'ground' && t > (s.at || 0) + 0.8, say: (P, m) => `${n1(Math.hypot(P.v.x, P.v.y, P.v.z))} m/s, height ${n1(P.p.y)} m, highest ${n1(m.top)} m, reaches ${Math.round(K.hookR)} m`, cam: () => [9, 3, 7, 1.5] },
  pad: { boxes: [], at: [0, 0.01, 0], act: (t, P, s) => { if (P.state === 'air') s.up = true; return { my: s.up ? 0 : go(t), jumpHeld: s.full }; }, end: (t, P, s) => s.up && P.state !== 'air' && t > (s.at || 0) + 0.8, say: (P, m) => `height ${n1(P.p.y)} m, highest ${n1(m.top)} m, ${m.s.full ? 'Jump held' : 'only a step'}`, cam: (P) => { const k = Math.min(5, P.p.y * 0.35); return [6 + k, 2, 5 + k, 1]; } },
};
// two people and their fists
class Fists {
  constructor(M) { this.M = M; this.a = M.human(0); this.b = M.human(1); M.build((g) => ground(g, -6, 6, 1, 6)); }
  start() { const { a, b } = this; this.t = 0; this.k = 1; this.slow = 0; this.i = 0; this.stun = 0; this.word = ''; this.push = 0; this.x = 0; for (const h of [a, b]) { h.over = null; h.tilt = 0; } const T0 = 0.8, c = Math.max(FIST.cool, 0.1); this.plan = []; for (let i = 0; i < 3; i++) this.plan.push([T0 + i * c, () => a.play('punch', { upper: true, speed: Math.max(1.6, 0.6 / c), in: 0.06, from: 0.12 })], [T0 + i * c + 0.16, () => { b.play('hithead', { upper: true, in: 0.04 }); this.word = `Punch ${i + 1}: ${i === 2 ? FIST.third : FIST.punch} damage`; }]);
    const t1 = T0 + c * 2 + 1.6, t2 = t1 + 0.42 + FIST.stun + FIST.wait + 0.6, swing = () => { b.play('punch', { upper: true, in: 0.1, speed: 1.15 }); }; this.plan.push([t1, () => { swing(); this.word = `Their fist: ${FIST.hit} damage`; }], [t1 + 0.42 - Math.min(0.4, FIST.parry), () => { this.word = `Guard up, up to ${n2(FIST.parry)} s before the fist`; a.play('punch', { upper: true, in: 0.08, to: 0.25, hold: true, speed: 1 }); }], [t1 + 0.42, () => { this.word = `Parry: they stand open for ${n1(FIST.stun)} s`; b.play('hithead', { upper: true }); this.stun = FIST.stun; this.slow = FIST.slowT; a.stop(); }], [t2, () => { swing(); this.word = ''; }], [t2 + 0.3, () => { this.push = 0.24; this.word = `Step aside: safe for ${n2(FIST.evade)} s`; }], [t2 + 2, () => {}]); this.plan.sort((p, q) => p[0] - q[0]); this.done = false; }
  step(d) {
    this.slow -= d; this.k = damp(this.k, this.slow > 0.4 ? FIST.slow : 1, this.slow > 0.4 ? 16 : 5, d); const dt = d * this.k, { a, b } = this; this.t += dt; while (this.i < this.plan.length && this.t >= this.plan[this.i][0]) this.plan[this.i++][1](); this.stun -= dt; if ((this.push -= dt) > 0) this.x += FIST.step * dt; b.tilt = this.stun > 0 ? Math.sin(this.stun * 9) * 0.07 : 0;
    a.pos.set(this.x, 0, 0.62).add(AT); b.pos.set(0, 0, -0.62).add(AT); const f = PI + Math.atan2(this.x, 1.24) * -1; a.animate(dt, { speed: 0, face: f, dir: f, look: _v.copy(b.pos).setY(1.6) }); b.animate(dt, { speed: 0, face: -Math.atan2(-this.x, 1.24), dir: 0, look: new V().copy(a.pos).setY(1.6) }); this.done = this.i >= this.plan.length; this.M.say(this.word + (this.k < 0.95 ? `, time at ${n2(this.k)}x` : '')); this.M.look(3.1, 1.55, 0.9, 0.2, 1.05, 0);
  }
}
// somebody who shoots at a board, 12 metres away, and loads again
const REACH = 12, LAST = 40;
class Gun {
  constructor(M, k) {
    this.M = M; this.k = k; const g = (this.g = GUNS[k]), h = (this.h = M.human(0)); M.arm(h, k); this.big = !!g.boom;
    M.build((q) => { ground(q, -40, 4, 1); if (!this.big) { q.mat([0.86, 0.87, 0.88], 0.8).box(-1.1, 0, -REACH - 0.1, 1.1, 2.6, -REACH); for (const r of [0.25, 0.5, 0.75, 1]) for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * PI; q.mat(r === 0.25 ? AMBER : DARK, 0.8).box(Math.cos(a) * r - 0.012, 1.4 + Math.sin(a) * r - 0.012, -REACH, Math.cos(a) * r + 0.012, 1.4 + Math.sin(a) * r + 0.012, -REACH + 0.012); } } else q.mat([0.86, 0.87, 0.88], 0.8).box(-1.5, 0, -22.4, 1.5, 3, -22); });
    this.dots = M.many((q) => q.mat([0.02, 0.02, 0.02], 0.9).box(-0.022, -0.022, 0, 0.022, 0.022, 0.03), 160); this.flash = M.thing((q) => q.mat([1, 0.7, 0.3], 0.5, 0, 8, 'glow').tube([0, 0, 0], [0, 0, 0.16], 0.03, 0.002, 8)); this.shot = M.thing((q) => q.mat(AMBER, 0.4, 0, 6, 'glow').tube([0, 0, -0.2], [0, 0, 0.2], 0.05, 0.05, 10)); this.ring = M.thing((q) => { for (let i = 0; i < 90; i++) { const a = (i / 90) * 2 * PI; q.mat(AMBER, 0.5, 0, 3, 'glow').box(Math.cos(a) - 0.012, 0.02, Math.sin(a) - 0.012, Math.cos(a) + 0.012, 0.05, Math.sin(a) + 0.012); } });
  }
  start() { this.t = 0; this.cd = 0.9; this.n = Math.min(this.g.mag, 12); this.all = this.n; this.x = this.v = 0; this.rel = 0; this.dots.count = 0; this.fl = 0; this.fly = null; this.boomT = 0; this.done = false; this.h.over = null; this.end = 0; this.aim = new V(); }
  fire() {
    const g = this.g, h = this.h; h.kick = Math.min(6, g.kick); this.v += g.push; this.fl = 0.045; this.n--; if (this.big) { this.fly = 0; return; }
    for (let i = 0; i < (g.pel || 1); i++) { const a = Math.random() * 2 * PI, r = Math.sqrt(Math.random()) * Math.tan(Math.min(1.2, g.spread)) * REACH, x = Math.cos(a) * r, y = 1.4 + Math.sin(a) * r; if (Math.abs(x) < 1.08 && y > 0.02 && y < 2.58) this.dots.setMatrixAt(this.dots.count++, _m.makeTranslation(AT.x + x, AT.y + y, AT.z - REACH)); } this.dots.instanceMatrix.needsUpdate = true;
  }
  step(dt) {
    const g = this.g, h = this.h; this.t += dt; this.cd -= dt; this.fl -= dt; if (this.n > 0 && this.cd <= 0) { this.fire(); this.cd = Math.max(this.cd + g.rate, 0); } else if (this.n <= 0 && !this.rel && this.cd <= 0 && this.fly === null) { this.rel = 0.001; h.play('reload', { upper: true, speed: 2.5 / Math.max(0.1, g.reload * g.slow), in: 0.12 }); }
    if (this.rel) { this.rel += dt; if (this.rel > g.reload * g.slow + 1.1) this.done = true; } this.v *= Math.exp(-9 * dt); this.x = damp(this.x + this.v * dt, 0, 0.8, dt); if (this.fly !== null) { this.fly += g.boom.v * dt; if (this.fly > 21) { this.fly = null; this.boomT = 1.6; } } this.boomT -= dt;
    const loads = this.rel && this.rel < g.reload * g.slow; h.pos.set(0, 0, this.x).add(AT); this.aim.set(0, 1.4 + Math.min(6, h.kick) * 0.12, -REACH).add(AT); h.animate(dt, { speed: 0, face: PI, dir: PI, look: this.aim, aim: loads ? null : this.aim }); const m = this.flash; m.visible = this.fl > 0; if (m.visible) { m.matrixWorld.multiplyMatrices(h.gun.matrixWorld, _m.makeTranslation(...g.muz)); m.matrix.copy(m.matrixWorld); }
    this.shot.visible = this.fly !== null; this.M.put(this.shot, 0, 1.45, -0.8 - (this.fly || 0)); this.ring.visible = this.boomT > 0; if (this.ring.visible) this.M.put(this.ring, 0, 0, -22, g.boom.r);
    this.M.say(loads ? `Reloading, ${n2(g.reload * g.slow)} s` : this.boomT > 0 ? `${g.boom.dmg} damage in the middle, reaches ${n1(g.boom.r)} m` : this.big ? `Rocket, ${g.boom.v} m/s` : `${g.pel ? g.pel + ' x ' : ''}${g.dmg} damage, ${n1(1 / g.rate)} shots a second`); if (this.big) this.M.look(9, 5, 5, 0, 1, -11); else this.M.look(1.35, 1.85, 1.5, 0.1, 1.38, -2.2);
  }
}
// one of a gang: walks, runs for cover, and fires at you
class Gang {
  constructor(M) { this.M = M; this.h = M.human(1); M.arm(this.h, 'smg'); M.build((g) => ground(g, -60, 60, 1)); this.b = M.many((g) => g.mat([1, 0.45, 0.12], 0.4, 0, 8, 'glow').box(-0.02, -0.02, -0.25, 0.02, 0.02, 0.25), LAST); }
  start() { this.t = 0; this.z = 8; this.shots = []; this.n = Math.round(FOE.burst) + 1; this.cd = 0.5; this.rounds = 0; this.done = false; }
  step(dt) {
    this.t += dt; const t = this.t, v = t < 2.5 ? FOE.walk : t < 5 ? FOE.dash : 0; this.z -= v * dt; const h = this.h, at = new V(0, 1.4, this.z - 20).add(AT); h.pos.set(0, 0, this.z).add(AT); let word = v ? `${n2(v)} m/s, ${t < 2.5 ? 'walking' : 'running to cover'}` : `Waits ${n1(FOE.wait)} s between bursts`;
    if (!v) { this.cd -= dt; if (this.cd <= 0) { h.kick = 0.6; this.shots.push(0.5); if (--this.n > 0) this.cd = 0.13; else { this.n = Math.round(FOE.burst) + 1; this.cd = FOE.wait; if (++this.rounds > 1) this.done = true; } } if (this.shots.length) word = `Bullets ${FOE.bullet} m/s, damage ${n2(FOE.dmg)}x, health ${FOE.hp}`; }
    this.shots = this.shots.map((s) => s + FOE.bullet * dt).filter((s) => s < 45); this.b.count = 0; for (const s of this.shots.slice(-LAST)) this.b.setMatrixAt(this.b.count++, _m.makeTranslation(AT.x, 1.42, AT.z + this.z - 0.4 - s)); this.b.instanceMatrix.needsUpdate = true; h.animate(dt, { speed: v, face: PI, dir: PI, look: at, aim: v ? null : at }); this.M.say(word); this.M.look(3.4, 1.7, this.z + (v ? 1.6 : 3), 0, 1.1, this.z - (v ? 0 : 1.6));
  }
}
// a car on a wide floor, driven by the same code as in the game
const CARS = ['coupe', 'pod', 'taxi', 'rally'];
class Cars {
  constructor(M) { this.M = M; this.m = M.car(1); this.ty = this.m.ty; M.build((g) => { g.mat(GREY, 0.8).box(-420, -0.3, -420, 420, 0, 420); for (let i = -40; i <= 40; i++) { g.mat(i % 5 ? DARK : AMBER, 0.8).box(-400, 0, i * 10 - 0.08, 400, 0.02, i * 10 + 0.08).box(i * 10 - 0.08, 0, -400, i * 10 + 0.08, 0.02, 400); } }); }
  // high above the city, where nothing is in the way
  start() { const t = TYPES[this.ty]; this.t = 0; this.done = false; this.c = { ty: this.ty, t, hl: t.l / 2, x: 0, y: 5000, z: 0, a: 0, vx: 0, vz: 0, v: 0, w: 0, st: 0, spin: 0, boxes: [] }; this.x = this.z = 0; }
  step(dt) {
    this.t += dt; const t = this.t, c = this.c, I = { th: t < 6 ? 1 : t < 9.5 ? 0.35 : 0, br: t > 9.5 ? 1 : 0, steer: t > 6 && t < 9.5 ? 1 : 0, hand: 0 }; this.M.G.drive.move(c, dt, I); this.done = t > 11 && Math.hypot(c.vx, c.vz) < 0.2 && t > 11.5; if (t > 25) this.done = true; const s = Math.sin(c.a), k = Math.cos(c.a); this.M.drive(this.m, [c]);
    this.M.say(`${Math.round(Math.hypot(c.vx, c.vz) * 3.6)} km/h, ${t < 6 ? 'full throttle' : t < 9.5 ? 'turning' : 'braking'}`); this.M.look(c.x + 8, 4.4, c.z - 7, c.x + s, 0.6, c.z + k);
  }
}
// a piece of a street
class Street {
  constructor(M) { this.M = M; this.n = 6; this.m = M.car(this.n); this.L = []; for (const i of [1, 2, 1]) { try { this.L.push(M.human(i)); } catch { break; } } M.build((g) => { g.mat([0.2, 0.21, 0.22], 0.9).box(-5, -0.3, -80, 5, 0, 80); g.mat(GREY, 0.8).box(5, -0.3, -80, 10, 0.15, 80); for (let z = -80; z < 80; z += 6) g.mat([0.85, 0.86, 0.86], 0.8).box(-0.08, 0, z, 0.08, 0.01, z + 3); }); }
  start() { this.z = 0; this.p = 0; this.done = false; }
  step(dt) {
    this.z = (this.z + 10 * STREET.pace * dt) % 66; this.p = (this.p + 1.4 * dt) % 16; const L = []; for (let i = 0; i < Math.round(this.n * STREET.cars); i++) { const d = i % 2 ? 1 : -1; L.push({ x: -d * 2.5, y: 0, z: ((((i * 11 + this.z) % 66) + 66) % 66 - 33) * d, a: d > 0 ? 0 : PI, spin: this.z * 3 * d, steer: 0, t: TYPES[this.m.ty] }); } this.M.drive(this.m, L);
    this.L.forEach((h, i) => { h.show(i < Math.ceil(this.L.length * STREET.people - 0.01)); h.pos.set(6.4 + i * 0.9, 0.15, ((this.p + i * 5) % 16) - 8).add(AT); h.animate(dt, { speed: 1.4, face: 0, dir: 0 }); }); this.M.say(`${Math.round(STREET.cars * 100)} % of the cars at ${n2(STREET.pace)}x, ${Math.round(STREET.people * 100)} % of the people`); this.M.look(13, 5.4, 11, 0.5, 0.6, -2);
  }
}
const SHOW = { fist: (M) => new Fists(M), foe: (M) => new Gang(M), car: (M) => new Cars(M), street: (M) => new Street(M) };

export class Mini {
  constructor(G, el, say) { this.G = G; this.el = el; this.out = say; this.play = true; this.rate = 1; this.cam = new T.PerspectiveCamera(40, 16 / 9, 0.1, 2200); this.eye = new V(); this.to = new V(); }
  // the group is known by the first part of its values' names: 'run', 'pistol', 'foe'
  show(k) {
    this.clear(); this.k = k; this.scene = new T.Scene(); this.fake = { scene: this.scene, world: { casters: [] }, cast: this.G.cast, peds: this.G.peds, player: { p: AT } }; this.meshes = []; this.people = [];
    try { const o = MOVES[k]; if (o) { if (k === 'pad') { const p = this.G.city.pads[0] || { hop: 26, max: 60 }, q = wall(-1.1, 0, -7.1, 1.1, 0.16, -4.9, 'pad'); q.ref = { hop: p.hop, max: p.max }; o.boxes = [q]; o.more = (g) => { for (let y = 5; y <= 400; y += 5) g.mat(y % 25 ? DARK : AMBER, 0.6).box(-3.2, y - 0.06, -6.1, y % 25 ? -2.2 : -1.4, y + 0.06, -5.9); g.mat(GREY, 0.6).box(-3.3, 0, -6.1, -3.1, 400, -5.9); }; } this.now = new Move(this, o); } else this.now = GUNS[k] ? new Gun(this, k) : SHOW[k]?.(this); } catch (e) { this.clear(); console.warn('studio: ' + e.message); this.say('No picture: too many people are in the city'); return; }
    this.again();
  }
  again() { const n = this.now; if (!n) return; const full = !n.s?.full; n.start(); n.done = false; if (n.s && this.k === 'pad') n.s.full = full; this.jump = true; }
  // ---- what the shows are made of
  build(f) { const g = new MB(4000); f(g); return this.add(new T.Mesh(g.geo(), WM), true); }
  add(m, own) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.position.copy(AT); m.updateMatrix(); m.updateMatrixWorld(true); this.scene.add(m); this.meshes.push([m, own]); return m; }
  thing(f) { const m = this.build(f); m.visible = false; return m; }
  many(f, n) { const g = new MB(200); f(g); const m = this.add(new T.InstancedMesh(g.geo(), worldI, n), true); m.matrixWorld.identity(); m.matrix.identity(); m.count = 0; return m; }
  put(m, x, y, z, s = 1) { m.position.set(x, y, z).add(AT); m.scale.setScalar(s); m.updateMatrix(); m.updateMatrixWorld(true); }
  // 0 is the runner you chose, the others come from the street
  human(i) { const G = this.G, L = G.peds.list, src = i ? L[(i * 5) % L.length].h : G.cast[G.sex], h = new Human(this.fake, src.rig.av, src.female); this.people.push(h); if (!i) wear(h.rig, G.set.wear).catch(() => {}); h.show(true); return h; }
  runner() { const G = this.G, R = new Runner({ G: this.fake }, 'dev', '', 1, { sex: G.sex, id: G.set.wear }); this.people.push(R.h); return R; }
  arm(h, k) { h.gun = gunMesh(k); this.scene.add(h.gun); }
  car(n) { const ms = this.G.traffic.meshes, key = CARS.map((c) => Object.keys(ms).find((k) => k.slice(0, -1) === c)).find(Boolean), W = this.G.traffic.wheels[1], mk = (g, q) => { const m = this.add(new T.InstancedMesh(g, worldI, q)); m.matrixWorld.identity(); m.matrix.identity(); return m; }; return { ty: key.slice(0, -1), body: mk(ms[key][1].geometry, n), wheels: mk(W.geometry, n * 4) }; }
  drive(o, L) { const T0 = this.G.traffic; o.body.count = o.wheels.count = 0; for (const c of L) { const t = c.t, s = Math.sin(c.a), k = Math.cos(c.a), x0 = AT.x + c.x, z0 = AT.z + c.z; o.body.setMatrixAt(o.body.count++, _m.makeRotationY(c.a).setPosition(x0, 0, z0)); t.wz.forEach((u, i) => { for (const e of [1, -1]) T0.wheel(o.wheels.instanceMatrix.array, o.wheels.count++, x0 + k * e * (t.tr / 2 + 0.004) + s * u, t.wr, z0 - s * e * (t.tr / 2 + 0.004) + k * u, c.a + (i ? c.steer : 0) + (e > 0 ? 0 : PI), c.spin * e, t.wr); }); } o.body.instanceMatrix.needsUpdate = o.wheels.instanceMatrix.needsUpdate = true; }
  say(s) { if (s !== this.said) this.out((this.said = s)); }
  look(x, y, z, tx, ty, tz) { this.eye.set(x, y, z).add(AT); this.to.set(tx, ty, tz).add(AT); }
  clear() { if (this.now?.R) { const R = this.now.R; for (const m of [R.chute, R.wing]) this.scene.remove(m); } for (const h of this.people || []) h.dispose(); for (const [m, own] of this.meshes || []) { if (own) m.geometry.dispose(); m.dispose?.(); } this.people = []; this.meshes = []; this.now = null; this.scene = null; }
  end() { this.clear(); this.rt?.dispose(); this.tone?.dispose(); this.rt = this.tone = null; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / 0.034)); for (let i = 0; i < n && this.now; i++) { if (this.now.done) this.again(); this.now.step(dt / n); } }
  // ---- the picture, in the part of the screen that belongs to el. Everything of the big picture is put back afterwards
  draw(dt) {
    const G = this.G, p = G.pipe, r = p.r, c = this.cam; if (!this.now) return; if (this.play) this.step(Math.min(dt, 0.05) * this.rate); else if (this.jump) this.step(0.001);
    const b = this.el.getBoundingClientRect(), k = G.pw / G.W, w = Math.round(b.width * k), h = Math.round(b.height * k); if (w < 8 || h < 8 || b.bottom < 0 || b.top > G.H) return; const e = 1 - Math.exp(-9 * dt); if (this.jump) { c.position.copy(this.eye); (this.at ||= new V()).copy(this.to); this.jump = false; } else { c.position.lerp(this.eye, this.play ? e : 1); this.at.lerp(this.to, this.play ? e : 1); }
    c.aspect = w / h; c.lookAt(this.at); c.updateProjectionMatrix(); c.updateMatrixWorld(true); const was = {}, sun = B.uSunK.value, ue = B.uE.value, cam = U.uCam.value, old = cam.clone(), base = !!p.base; for (const n in LIGHT) { const v = U[n].value; if (v?.isVector3 || v?.isVector4) { was[n] = v.clone(); v.copy(LIGHT[n]); } else { was[n] = v; U[n].value = LIGHT[n]; } } U.uSun.value.normalize(); cam.copy(c.position); B.uE.value = EV; B.uSunK.value = 1;
    try {
      const x = Math.round(b.left * k), y = Math.round((G.H - b.bottom) * k); if (base) { r.setRenderTarget(null); this.window(x, y, w, h); r.setClearColor(0x8fa3b4, 1); r.clear(true, true, false); r.render(this.scene, c); } else {
        const S = Math.min(1.5, 900 / w), ldr = !!p.phone?.fmt.ldr, W = Math.round(w * S), H = Math.round(h * S); if (!this.rt || this.rt.width !== W || this.rt.height !== H || this.ldr !== ldr) { this.rt?.dispose(); this.tone?.dispose(); this.ldr = ldr; this.rt = new T.WebGLRenderTarget(W, H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, ...(p.phone ? p.phone.fmt.light : { type: T.HalfFloatType, format: T.RGBAFormat }) });
          this.tone = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${ldr ? '#define LDR\n' : ''}precision highp float;in vec2 vUv;layout(location=0) out vec4 o0;uniform sampler2D tC;uniform float uK;${p.phone ? PACK : '\n#define dec(c) (c)'}\nvoid main(){vec3 x=dec(texture(tC,vUv).rgb)*uK;x=mix(x,vec3(.27,.36,.45),step(dot(x,vec3(1.)),1e-6));x=clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);o0=vec4(pow(x,vec3(.4545)),1.);}`, uniforms: { tC: { value: this.rt.texture }, uK: { value: EV * 0.7 } }, depthTest: false, depthWrite: false }); }
        U.uPass.value = 1; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(true, true, false); r.render(this.scene, c); U.uPass.value = 0; r.setRenderTarget(null); this.window(x, y, w, h); p.go(this.tone, null);
      }
    } finally { U.uPass.value = 0; for (const n in was) { const v = U[n].value; if (v?.isVector3 || v?.isVector4) v.copy(was[n]); else U[n].value = was[n]; } cam.copy(old); B.uE.value = ue; B.uSunK.value = sun; r.setScissorTest(false); r.setViewport(0, 0, G.pw, G.ph); r.setRenderTarget(null); }
  }
  window(x, y, w, h) { const r = this.G.pipe.r; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); }
}
